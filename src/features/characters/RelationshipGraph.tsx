import React, { useMemo, useRef, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity, Alert } from 'react-native';
import Svg, { Path, Text as SvgText, G, Defs, Marker, Polygon } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
} from 'react-native-reanimated';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import {
  Character,
  CharacterRelationship,
  RelationshipType,
} from '../../shared/types/character';
import { updateCharacterGraphPosition } from './characterService';
import CharacterAvatar from '../../shared/components/CharacterAvatar';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRAPH_SIZE = SCREEN_WIDTH - 32;
const NODE_R = 28;

interface Props {
  mode: 'single' | 'all';
  centerCharacterId?: string;
  characters: Character[];
  relationships: CharacterRelationship[];
  relationshipTypes: RelationshipType[];
  onNodePress?: (characterId: string) => void;
  onPositionsChanged?: () => void;
}

interface NodeData {
  id: string;
  name: string;
  x: number;
  y: number;
  isCenter?: boolean;
  gender?: string;
  avatarUri?: string | null;
}

type EdgeKind = 'directed' | 'inverse' | 'mutual';

interface RenderEdge {
  key: string;
  from: string;
  to: string;
  label: string;
  kind: EdgeKind;
  curveOffset: number;
}

interface DraggableNodeProps {
  node: NodeData;
  scale: ReturnType<typeof useSharedValue<number>>;
  onNodePress?: (characterId: string) => void;
  onDragEnd: (id: string, x: number, y: number) => void;
}

const DraggableNode = React.memo(function DraggableNode({
  node,
  scale,
  onNodePress,
  onDragEnd,
}: DraggableNodeProps) {
  const nx = useSharedValue(node.x);
  const ny = useSharedValue(node.y);
  const startX = useSharedValue(node.x);
  const startY = useSharedValue(node.y);

  React.useEffect(() => {
    nx.value = node.x;
    ny.value = node.y;
  }, [node.x, node.y, nx, ny]);

  const drag = Gesture.Pan()
    .onStart(() => {
      startX.value = nx.value;
      startY.value = ny.value;
    })
    .onUpdate((e) => {
      const s = Math.max(0.35, scale.value);
      nx.value = startX.value + e.translationX / s;
      ny.value = startY.value + e.translationY / s;
    })
    .onEnd(() => {
      runOnJS(onDragEnd)(node.id, nx.value, ny.value);
    });

  const nodeStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    left: nx.value - NODE_R,
    top: ny.value - NODE_R,
    width: NODE_R * 2,
    height: NODE_R * 2,
  }));

  const labelWidth = Math.min(Math.max(node.name.length * 7, 48), 116);

  return (
    <GestureDetector gesture={drag}>
      <Animated.View style={nodeStyle}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => onNodePress?.(node.id)}
          style={styles.nodeTouch}
        >
          <View style={[styles.nodeCircle, node.isCenter && styles.nodeCenter]}>
            <CharacterAvatar
              name={node.name}
              gender={node.gender as any}
              avatarUri={node.avatarUri}
              size={NODE_R * 1.6}
            />
          </View>
          <View style={[styles.labelBox, { width: labelWidth }]}>
            <Text style={styles.nodeLabel} numberOfLines={2}>
              {node.name}
            </Text>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </GestureDetector>
  );
});

function buildCurvePath(
  fx: number,
  fy: number,
  tx: number,
  ty: number,
  curveOffset: number
) {
  const dx = tx - fx;
  const dy = ty - fy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  const pad = NODE_R + 4;
  const sx = fx + ux * Math.min(pad, len * 0.35);
  const sy = fy + uy * Math.min(pad, len * 0.35);
  const ex = tx - ux * Math.min(pad, len * 0.35);
  const ey = ty - uy * Math.min(pad, len * 0.35);

  const nx = -uy;
  const ny = ux;
  const mx = (sx + ex) / 2 + nx * curveOffset;
  const my = (sy + ey) / 2 + ny * curveOffset;

  const lx = 0.25 * sx + 0.5 * mx + 0.25 * ex;
  const ly = 0.25 * sy + 0.5 * my + 0.25 * ey;

  return {
    d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    lx,
    ly,
  };
}

export default function RelationshipGraph({
  mode,
  centerCharacterId,
  characters,
  relationships,
  relationshipTypes,
  onNodePress,
  onPositionsChanged,
}: Props) {
  const viewShotRef = useRef<React.ComponentRef<typeof ViewShot>>(null);
  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedScale = useSharedValue(1);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const [localPositions, setLocalPositions] = useState<Record<string, { x: number; y: number }>>({});

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.max(0.35, Math.min(3.5, savedScale.value * e.scale));
    })
    .onEnd(() => {
      savedScale.value = scale.value;
    });

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      translateX.value = savedX.value + e.translationX;
      translateY.value = savedY.value + e.translationY;
    })
    .onEnd(() => {
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    });

  const canvasGesture = Gesture.Simultaneous(pinch, pan);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const typeMap = useMemo(
    () => new Map(relationshipTypes.map((t) => [t.id, t])),
    [relationshipTypes]
  );

  const { nodes, edges } = useMemo(() => {
    const getPos = (
      c: Character,
      index: number,
      total: number,
      cx: number,
      cy: number,
      radius: number
    ) => {
      if (localPositions[c.id]) return localPositions[c.id];
      if (c.graph_x != null && c.graph_y != null) {
        return { x: c.graph_x, y: c.graph_y };
      }
      const angle = (2 * Math.PI * index) / Math.max(total, 1) - Math.PI / 2;
      return {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      };
    };

    const cx = GRAPH_SIZE / 2;
    const cy = GRAPH_SIZE / 2;

    let visibleCharacters = characters;
    let rawEdges = relationships;

    if (mode === 'single' && centerCharacterId) {
      const center = characters.find((c) => c.id === centerCharacterId);
      if (!center) return { nodes: [] as NodeData[], edges: [] as RenderEdge[] };

      const relatedIds = new Set<string>([center.id]);
      rawEdges = relationships.filter((r) => {
        if (r.from_character_id === centerCharacterId) {
          relatedIds.add(r.to_character_id);
          return true;
        }
        if (r.to_character_id === centerCharacterId) {
          relatedIds.add(r.from_character_id);
          return true;
        }
        return false;
      });
      visibleCharacters = characters.filter((c) => relatedIds.has(c.id));
    }

    if (visibleCharacters.length === 0) {
      return { nodes: [] as NodeData[], edges: [] as RenderEdge[] };
    }

    const radius =
      mode === 'single'
        ? Math.min(GRAPH_SIZE * 0.32, 130)
        : Math.min(GRAPH_SIZE * 0.36, 150);

    const builtNodes: NodeData[] = visibleCharacters.map((c, i) => {
      if (mode === 'single' && c.id === centerCharacterId) {
        const pos =
          localPositions[c.id] ??
          (c.graph_x != null && c.graph_y != null
            ? { x: c.graph_x, y: c.graph_y }
            : { x: cx, y: cy });
        return {
          id: c.id,
          name: c.name,
          ...pos,
          isCenter: true,
          gender: c.gender,
          avatarUri: c.avatar_uri,
        };
      }
      return {
        id: c.id,
        name: c.name,
        ...getPos(c, i, visibleCharacters.length, cx, cy, radius),
        gender: c.gender,
        avatarUri: c.avatar_uri,
      };
    });

    const pairMap = new Map<string, CharacterRelationship[]>();
    rawEdges.forEach((r) => {
      const pairKey = [r.from_character_id, r.to_character_id].sort().join('::');
      const arr = pairMap.get(pairKey) ?? [];
      arr.push(r);
      pairMap.set(pairKey, arr);
    });

    const renderedEdges: RenderEdge[] = [];
    pairMap.forEach((group, pairKey) => {
      const forward = group.filter(
        (r) => r.from_character_id < r.to_character_id
      );
      const backward = group.filter(
        (r) => r.from_character_id > r.to_character_id
      );

      const first = group[0];
      const firstType = typeMap.get(first.relationship_type_id);
      const inverseLabel = firstType?.inverse_label?.trim();

      const isMutualPair =
        group.length === 1 &&
        (Boolean(first.is_bidirectional) ||
          (!inverseLabel &&
            /bạn|đồng nghiệp|đạo lữ|song phương/i.test(firstType?.label || '')));

      if (isMutualPair) {
        renderedEdges.push({
          key: `${pairKey}-mutual`,
          from: first.from_character_id,
          to: first.to_character_id,
          label: firstType?.label || '?',
          kind: 'mutual',
          curveOffset: 0,
        });
        return;
      }

      // Quan hệ có cặp nhãn đối ứng (vd: Cấp trên ↔ Cấp dưới) lưu 1 record A -> B:
      // vẽ thêm 1 đường cong ngược B -> A để thể hiện cả 2 chiều trên sơ đồ.
      if (group.length === 1 && inverseLabel) {
        const offset = 28;
        renderedEdges.push({
          key: `${first.id || pairKey}-fwd`,
          from: first.from_character_id,
          to: first.to_character_id,
          label: firstType?.label || '?',
          kind: 'directed',
          curveOffset: offset,
        });
        renderedEdges.push({
          key: `${first.id || pairKey}-rev`,
          from: first.to_character_id,
          to: first.from_character_id,
          label: inverseLabel,
          kind: 'inverse',
          curveOffset: offset,
        });
        return;
      }

      const hasBothDirections = forward.length > 0 && backward.length > 0;
      const offset = hasBothDirections ? 28 : 0;

      group.forEach((r, idx) => {
        const t = typeMap.get(r.relationship_type_id);
        const label = t?.label || '?';
        renderedEdges.push({
          key: r.id || `${pairKey}-${idx}`,
          from: r.from_character_id,
          to: r.to_character_id,
          label,
          kind: 'directed',
          curveOffset: hasBothDirections
            ? r.from_character_id < r.to_character_id
              ? offset
              : -offset
            : 0,
        });
      });
    });

    return { nodes: builtNodes, edges: renderedEdges };
  }, [mode, centerCharacterId, characters, relationships, typeMap, localPositions]);

  const nodeMap = useMemo(() => {
    const m = new Map<string, NodeData>();
    nodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [nodes]);

  const savePosition = useCallback(
    async (id: string, x: number, y: number) => {
      setLocalPositions((prev) => ({ ...prev, [id]: { x, y } }));
      try {
        await updateCharacterGraphPosition(id, x, y);
        onPositionsChanged?.();
      } catch (e) {
        console.warn('Save graph position failed', e);
      }
    },
    [onPositionsChanged]
  );

  const resetLayout = useCallback(async () => {
    setLocalPositions({});
    translateX.value = 0;
    translateY.value = 0;
    scale.value = 1;
    savedX.value = 0;
    savedY.value = 0;
    savedScale.value = 1;
    await Promise.allSettled(
      characters.map((c) => updateCharacterGraphPosition(c.id, null as any, null as any))
    );
    onPositionsChanged?.();
  }, [characters, onPositionsChanged, savedScale, savedX, savedY, scale, translateX, translateY]);

  const exportImage = async () => {
    try {
      if (!viewShotRef.current?.capture) return;
      const uri = await viewShotRef.current.capture();
      if (uri && (await Sharing.isAvailableAsync())) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: 'Xuất sơ đồ quan hệ',
        });
      }
    } catch {
      Alert.alert('Lỗi', 'Không thể xuất ảnh sơ đồ');
    }
  };

  if (nodes.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>Chưa có dữ liệu để vẽ sơ đồ</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <Text style={styles.hint}>Di chuyển các Node để điều chỉnh vị trí</Text>
        <View style={styles.toolBtns}>
          <TouchableOpacity style={styles.toolBtn} onPress={resetLayout}>
            <Text style={styles.toolBtnText}>Reset</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.toolBtn} onPress={exportImage}>
            <Text style={styles.toolBtnText}>Xuất ảnh</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ViewShot
        ref={viewShotRef}
        options={{ format: 'png', quality: 1 }}
        style={{ width: GRAPH_SIZE, height: GRAPH_SIZE }}
      >
        <GestureDetector gesture={canvasGesture}>
          <Animated.View style={[{ width: GRAPH_SIZE, height: GRAPH_SIZE }, animatedStyle]}>
            <Svg width={GRAPH_SIZE} height={GRAPH_SIZE} style={StyleSheet.absoluteFill}>
              <Defs>
                <Marker
                  id="arrowDirected"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="3"
                  orient="auto"
                >
                  <Polygon points="0 0, 7 3, 0 6" fill="#60a5fa" />
                </Marker>
                <Marker
                  id="arrowInverse"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="3"
                  orient="auto"
                >
                  <Polygon points="0 0, 7 3, 0 6" fill="#a78bfa" />
                </Marker>
                <Marker
                  id="arrowMutualEnd"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="3"
                  orient="auto"
                >
                  <Polygon points="0 0, 7 3, 0 6" fill="#34d399" />
                </Marker>
                <Marker
                  id="arrowMutualStart"
                  markerWidth="8"
                  markerHeight="8"
                  refX="1"
                  refY="3"
                  orient="auto"
                >
                  <Polygon points="7 0, 0 3, 7 6" fill="#34d399" />
                </Marker>
              </Defs>

              {edges.map((e) => {
                const from = nodeMap.get(e.from);
                const to = nodeMap.get(e.to);
                if (!from || !to) return null;

                const { d, lx, ly } = buildCurvePath(
                  from.x,
                  from.y,
                  to.x,
                  to.y,
                  e.curveOffset
                );

                const strokeColor =
                  e.kind === 'mutual'
                    ? '#34d399'
                    : e.kind === 'inverse'
                      ? '#a78bfa'
                      : '#60a5fa';
                const markerEnd =
                  e.kind === 'mutual'
                    ? 'url(#arrowMutualEnd)'
                    : e.kind === 'inverse'
                      ? 'url(#arrowInverse)'
                      : 'url(#arrowDirected)';
                const labelText = e.kind === 'mutual' ? `↔ ${e.label}` : `${e.label} →`;

                return (
                  <G key={e.key}>
                    <Path
                      d={d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={1.6}
                      markerEnd={markerEnd}
                      markerStart={e.kind === 'mutual' ? 'url(#arrowMutualStart)' : undefined}
                    />
                    <SvgText
                      x={lx}
                      y={ly - 5}
                      fill="#e2e8f0"
                      fontSize={10}
                      fontWeight="600"
                      textAnchor="middle"
                    >
                      {labelText}
                    </SvgText>
                  </G>
                );
              })}
            </Svg>

            {nodes.map((n) => (
              <DraggableNode
                key={n.id}
                node={n}
                scale={scale}
                onNodePress={onNodePress}
                onDragEnd={savePosition}
              />
            ))}
          </Animated.View>
        </GestureDetector>
      </ViewShot>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 8 },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  hint: { color: '#94a3b8', fontSize: 11 },
  toolBtns: { flexDirection: 'row', gap: 8 },
  toolBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  toolBtnText: { color: '#e2e8f0', fontSize: 12, fontWeight: '600' },
  empty: { padding: 40, alignItems: 'center' },
  emptyText: { color: '#64748b', fontSize: 14 },
  nodeTouch: { alignItems: 'center' },
  nodeCircle: {
    width: NODE_R * 2,
    height: NODE_R * 2,
    borderRadius: NODE_R,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderWidth: 2,
    borderColor: '#475569',
    overflow: 'hidden',
  },
  nodeCenter: {
    borderColor: '#3b82f6',
    borderWidth: 3,
  },
  labelBox: {
    marginTop: 4,
    backgroundColor: 'rgba(15,23,42,0.88)',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  nodeLabel: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
});