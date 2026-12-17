import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS, RADII, SHADOWS } from '../utils/theme';

export default function GlassCard({ children, style, highlighted = false, noPadding = false }) {
  return (
    <View
      style={[
        styles.card,
        highlighted && styles.highlighted,
        noPadding && { padding: 0 },
        SHADOWS.card,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.glass,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  highlighted: {
    borderColor: 'rgba(124, 92, 255, 0.35)',
    backgroundColor: 'rgba(21, 32, 56, 0.85)',
  },
});
