import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { COLORS, RADII } from '../utils/theme';
import PremiumButton from './PremiumButton';

export default function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <View style={styles.card}>
      <Svg width={96} height={96} viewBox="0 0 96 96" fill="none" style={{ marginBottom: 14 }}>
        <Circle cx="48" cy="48" r="44" fill="rgba(124, 92, 255, 0.12)" />
        <Circle cx="48" cy="48" r="30" fill="rgba(59, 130, 246, 0.15)" />
        <Rect
          x="29"
          y="30"
          width="38"
          height="36"
          rx="10"
          fill="#111A2E"
          stroke="#7C5CFF"
          strokeWidth="2"
        />
        <Path
          d="M38 44h20M38 52h12"
          stroke="#22D3EE"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </Svg>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.desc}>{description}</Text>
      {actionLabel && onAction ? (
        <PremiumButton
          title={actionLabel}
          onPress={onAction}
          style={{ marginTop: 18, minWidth: 200 }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.xl,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
    textAlign: 'center',
  },
  desc: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
});
