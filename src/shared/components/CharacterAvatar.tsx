import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { CharacterGender, GENDER_AVATAR_COLORS } from '../types/character';

interface Props {
  name: string;
  gender?: CharacterGender | null;
  avatarUri?: string | null;
  size?: number;
}

export default function CharacterAvatar({
  name,
  gender = 'unknown',
  avatarUri,
  size = 48,
}: Props) {
  const g = gender || 'unknown';
  const bg = GENDER_AVATAR_COLORS[g] || GENDER_AVATAR_COLORS.unknown || '#64748b';
  const initial = (name || '?').charAt(0).toUpperCase();

  if (avatarUri) {
    return (
      <Image
        source={{ uri: avatarUri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
        },
      ]}
    >
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  initial: {
    color: '#fff',
    fontWeight: '800',
  },
});