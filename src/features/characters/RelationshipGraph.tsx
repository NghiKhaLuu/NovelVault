import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Svg, { Circle, Line, Text as SvgText, G } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { Character, CharacterRelationship, RelationshipType } from '../../shared/types/character';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRAPH_SIZE = SCREEN_WIDTH - 32;

interface Props {
  mode: 'single' | 'all';
  centerCharacterId?: string; // bắt buộc khi mode = 'single'
  characters: Character[];
  relationships: CharacterRelationship[];
  relationshipTypes: RelationshipType[];
}

interface Node {
  id: string;
  name: string;
  x: number;
  y: number;
  isCenter?: boolean;
}

export default function RelationshipGraph({
  mode,
  centerCharacterId,
  characters,
  relationships,
  relationshipTypes,
}: Props) {
  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedScale = useSharedValue(1);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.max(0.4, Math.min(3, savedScale.value * e.scale));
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

  const gesture = Gesture.Simultaneous(pinch, pan);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const { nodes, edges } = useMemo(() => {
    const typeMap = new Map(relationshipTypes.map((t) => [t.id, t]));

    if (mode === 'single' && centerCharacterId) {
      const center = characters.find((c) => c.id === centerCharacterId);
      if (!center) return { nodes: [], edges: [] };

      const relatedIds = new Set<string>();
      const rels: { from: string; to: string; label: string }[] = [];

      relationships.forEach((r) => {
        if (r.from_character_id === centerCharacterId) {
          relatedIds.add(r.to_character_id);
          const t = typeMap.get(r.relationship_type_id);
          rels.push({
            from: r.from_character_id,
            to: r.to_character_id,
            label: t?.label || '?',
          });
        } else if (r.to_character_id === centerCharacterId) {
          relatedIds.add(r.from_character_id);
          const t = typeMap.get(r.relationship_type_id);
          // Hiển thị inverse nếu có
          const label = t?.inverse_label || t?.label || '?';
          rels.push({
            from: r.from_character_id,
            to: r.to_character_id,
            label,
          });
        }
      });

      const related = characters.filter((c) => relatedIds.has(c.id));
      const cx = GRAPH_SIZE / 2;
      const cy = GRAPH_SIZE / 2;
      const radius = Math.min(GRAPH_SIZE * 0.35, 120);

      const nodes: Node[] = [
        { id: center.id, name: center.name, x: cx, y: cy, isCenter: true },
      ];

      related.forEach((c, i) => {
        const angle = (2 * Math.PI * i) / Math.max(related.length, 1) - Math.PI / 2;
        nodes.push({
          id: c.id,
          name: c.name,
          x: cx + radius * Math.cos(angle),
          y: cy + radius * Math.sin(angle),
        });
      });

      return { nodes, edges: rels };
    }

    // mode === 'all' – bố cục vòng tròn đơn giản
    const n = characters.length;
    if (n === 0) return { nodes: [], edges: [] };

    const cx = GRAPH_SIZE / 2;
    const cy = GRAPH_SIZE / 2;
    const radius = Math.min(GRAPH_SIZE * 0.38, 140);

    const nodes: Node[] = characters.map((c, i) => {
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      return {
        id: c.id,
        name: c.name,
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      };
    });

    const edges = relationships.map((r) => {
      const t = typeMap.get(r.relationship_type_id);
      return {
        from: r.from_character_id,
        to: r.to_character_id,
        label: t?.label || '?',
      };
    });

    return { nodes, edges };
  }, [mode, centerCharacterId, characters, relationships, relationshipTypes]);

  const nodeMap = useMemo(() => {
    const m = new Map<string, Node>();
    nodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [nodes]);

  if (nodes.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>Chưa có dữ liệu để vẽ sơ đồ</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.hint}>Chụm để phóng to • Kéo để di chuyển</Text>
      <GestureDetector gesture={gesture}>
        <Animated.View style={[{ width: GRAPH_SIZE, height: GRAPH_SIZE }, animatedStyle]}>
          <Svg width={GRAPH_SIZE} height={GRAPH_SIZE}>
            {/* Edges */}
            {edges.map((e, idx) => {
              const from = nodeMap.get(e.from);
              const to = nodeMap.get(e.to);
              if (!from || !to) return null;
              const midX = (from.x + to.x) / 2;
              const midY = (from.y + to.y) / 2;
              return (
                <G key={`e-${idx}`}>
                  <Line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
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

            {/* Nodes */}
            {nodes.map((n) => (
              <G key={n.id}>
                <Circle
                  cx={n.x}
                  cy={n.y}
                  r={n.isCenter ? 28 : 22}
                  fill={n.isCenter ? '#3b82f6' : '#1e293b'}
                  stroke={n.isCenter ? '#60a5fa' : '#475569'}
                  strokeWidth={2}
                />
                <SvgText
                  x={n.x}
                  y={n.y + (n.isCenter ? 40 : 34)}
                  fill="#e2e8f0"
                  fontSize={11}
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {n.name.length > 10 ? n.name.slice(0, 9) + '…' : n.name}
                </SvgText>
              </G>
            ))}
          </Svg>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  hint: {
    color: '#64748b',
    fontSize: 12,
    marginBottom: 8,
  },
  empty: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
  },
});