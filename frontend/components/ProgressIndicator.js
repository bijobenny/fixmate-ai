import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII } from '../utils/theme';

export default function ProgressIndicator({ currentStep, totalSteps, label }) {
  const safeTotal = Math.max(1, totalSteps);
  const pct = Math.min(100, Math.round((currentStep / safeTotal) * 100));

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <Text style={styles.label}>
          {label || `Step ${currentStep} of ${safeTotal}`}
        </Text>
        <Text style={styles.pct}>{pct}%</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  pct: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.cyan,
  },
  track: {
    height: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgSurface,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADII.pill,
    backgroundColor: COLORS.violet,
  },
});
