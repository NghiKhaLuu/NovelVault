import React, { ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props {
  title: string;
  left?: ReactNode;
  right?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  style?: ViewStyle;
}

/**
 * Header an toàn – luôn nằm dưới status bar / notch.
 * Title dài sẽ tự rút gọn (ellipsize).
 */
export default function SafeHeader({
  title,
  left,
  right,
  onBack,
  backLabel = '←',
  style,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrapper, { paddingTop: insets.top + 8 }, style]}>
      <View style={styles.row}>
        <View style={styles.side}>
          {left ? (
            left
          ) : onBack ? (
            <TouchableOpacity onPress={onBack} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Text style={styles.back}>{backLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <Text
          style={styles.title}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {title}
        </Text>

        <View style={[styles.side, styles.sideRight]}>
          {right}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#0f172a',
    paddingBottom: 12,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  side: {
    minWidth: 64,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sideRight: {
    justifyContent: 'flex-end',
  },
  back: {
    color: '#60a5fa',
    fontSize: 15,
    fontWeight: '600',
  },
  title: {
    flex: 1,
    flexShrink: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: '#f8fafc',
    marginHorizontal: 8,
  },
});