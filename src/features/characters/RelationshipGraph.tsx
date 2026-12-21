import React, { useMemo, useRef, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity, Alert } from 'react-native';
import Svg, { Circle, Line, Text as SvgText, G, Rect } from 'react-native-svg';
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

  // Local positions (cho phép kéo)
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
    const getPos = (c: Character, index: number, total: number, cx: number, cy: number, radius: number) => {
      // Ưu tiên vị trí đã lưu trong DB hoặc local
      if (localPositions[c.id]) {
        return localPositions[c.id];
      }
      if (c.graph_x != null && c.graph_y != null) {
        return { x: c.graph_x, y: c.graph_y };
      }
      // Auto-layout vòng tròn
      const angle = (2 * Math.PI * index) / Math.max(total, 1) - Math.PI / 2;
      return {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      };
    };

    const cx = GRAPH_SIZE / 2;
    const cy = GRAPH_SIZE / 2;

    if (mode === 'single' && centerCharacterId) {
      const center = characters.find((c) => c.id === centerCharacterId);
      if (!center) return { nodes: [] as NodeData[], edges: [] };

      const relatedIds = new Set<string>();
      const rels: { from: string; to: string; label: string }[] = [];

      relationships.forEach((r) => {
        if (r.from_character_id === centerCharacterId) {
          relatedIds.add(r.to_character_id);
          const t = typeMap.get(r.relationship_type_id);
          rels.push({ from: r.from_character_id, to: r.to_character_id, label: t?.label || '?' });
        } else if (r.to_character_id === centerCharacterId) {
          relatedIds.add(r.from_character_id);
          const t = typeMap.get(r.relationship_type_id);
          rels.push({
            from: r.from_character_id,
            to: r.to_character_id,
            label: t?.inverse_label || t?.label || '?',
          });
        }
      });

      const related = characters.filter((c) => relatedIds.has(c.id));
      const radius = Math.min(GRAPH_SIZE * 0.32, 130);

      const nodes: NodeData[] = [
        {
          id: center.id,
          name: center.name,
          ...getPos(center, 0, 1, cx, cy, 0),
          isCenter: true,
          gender: center.gender,
          avatarUri: center.avatar_uri,
        },
      ];

      // Force center ở giữa nếu chưa có tọa độ
      if (center.graph_x == null && !localPositions[center.id]) {
        nodes[0].x = cx;
        nodes[0].y = cy;
      }

      related.forEach((c, i) => {
        nodes.push({
          id: c.id,
          name: c.name,
          ...getPos(c, i, related.length, cx, cy, radius),
          gender: c.gender,
          avatarUri: c.avatar_uri,
        });
      });

      return { nodes, edges: rels };
    }

    // mode all
    const n = characters.length;
    if (n === 0) return { nodes: [] as NodeData[], edges: [] };
    const radius = Math.min(GRAPH_SIZE * 0.36, 150);

    const nodes: NodeData[] = characters.map((c, i) => ({
      id: c.id,
      name: c.name,
      ...getPos(c, i, n, cx, cy, radius),
      gender: c.gender,
      avatarUri: c.avatar_uri,
    }));

    const edges = relationships.map((r) => {
      const t = typeMap.get(r.relationship_type_id);
      return {
        from: r.from_character_id,
        to: r.to_character_id,
        label: t?.label || '?',
      };
    });

    return { nodes, edges };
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

  const resetLayout = () => {
    setLocalPositions({});
    // Xóa tọa độ trong DB để lần sau auto-layout lại
    characters.forEach((c) => {
      updateCharacterGraphPosition(c.id, null as any, null as any).catch(() => {});
    });
    translateX.value = 0;
    translateY.value = 0;
    scale.value = 1;
    savedX.value = 0;
    savedY.value = 0;
    savedScale.value = 1;
  };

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
    } catch (e) {
      Alert.alert('Lỗi', 'Không thể xuất ảnh sơ đồ');
    }
  };

  // Node có thể kéo
  const DraggableNode = ({ node }: { node: NodeData }) => {
    const nx = useSharedValue(node.x);
    const ny = useSharedValue(node.y);
    const startX = useSharedValue(node.x);
    const startY = useSharedValue(node.y);

    // Đồng bộ khi node thay đổi từ bên ngoài
    React.useEffect(() => {
      nx.value = node.x;
      ny.value = node.y;
    }, [node.x, node.y]);

    const drag = Gesture.Pan()
      .onStart(() => {
        startX.value = nx.value;
        startY.value = ny.value;
      })
      .onUpdate((e) => {
        nx.value = startX.value + e.translationX / scale.value;
        ny.value = startY.value + e.translationY / scale.value;
      })
      .onEnd(() => {
        runOnJS(savePosition)(node.id, nx.value, ny.value);
      });

    const nodeStyle = useAnimatedStyle(() => ({
      position: 'absolute',
      left: nx.value - NODE_R,
      top: ny.value - NODE_R,
      width: NODE_R * 2,
      height: NODE_R * 2,
    }));

    // Ước lượng chiều rộng nhãn
    const labelWidth = Math.min(Math.max(node.name.length * 7, 40), 110);

    return (
      <GestureDetector gesture={drag}>
        <Animated.View style={nodeStyle}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onNodePress?.(node.id)}
            style={styles.nodeTouch}
          >
            <View
              style={[
                styles.nodeCircle,
                node.isCenter && styles.nodeCenter,
              ]}
            >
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
        <Text style={styles.hint}>Kéo node • Chụm zoom • Kéo nền</Text>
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
            {/* Edges bằng SVG */}
            <Svg width={GRAPH_SIZE} height={GRAPH_SIZE} style={StyleSheet.absoluteFill}>
              {edges.map((e, idx) => {
                const from = nodeMap.get(e.from);
                const to = nodeMap.get(e.to);
                if (!from || !to) return null;
                // Dùng localPositions nếu có
                const fx = localPositions[from.id]?.x ?? from.x;
                const fy = localPositions[from.id]?.y ?? from.y;
                const tx = localPositions[to.id]?.x ?? to.x;
                const ty = localPositions[to.id]?.y ?? to.y;
                const midX = (fx + tx) / 2;
                const midY = (fy + ty) / 2;
                return (
                  <G key={`e-${idx}`}>
                    <Line
                      x1={fx}
                      y1={fy}
                      x2={tx}
                      y2={ty}
                      stroke="#475569"
                      strokeWidth={1.5}
                    />
                    <SvgText
                      x={midX}
                      y={midY - 6}
                      fill="#94a3b8"
                      fontSize={10}
                      textAnchor="middle"
                    >
                      {e.label}
                    </SvgText>
                  </G>
                );
              })}
            </Svg>

            {/* Nodes kéo thả */}
            {nodes.map((n) => (
              <DraggableNode key={n.id} node={n} />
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
  hint: { color: '#64748b', fontSize: 12 },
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
    backgroundColor: 'rgba(15,23,42,0.85)',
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