import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII } from '../utils/theme';
import GlassCard from './GlassCard';

export default function AnalyticsChart({
  title,
  items = [],
  barColor = COLORS.violet,
  emptyText = 'No recorded data yet.',
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value || 0));

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {items.length === 0 ? (
        <Text style={styles.empty}>{emptyText}</Text>
      ) : (
        <View style={styles.bars}>
          {items.map((item) => {
            const pct = Math.max(4, Math.round(((item.value || 0) / maxVal) * 100));
            return (
              <View key={item.label} style={styles.row}>
                <View style={styles.labelRow}>
                  <Text style={styles.label} numberOfLines={1}>
                    {item.label}
                  </Text>
                  <Text style={styles.value}>{item.value}</Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${pct}%`,
                        backgroundColor: item.color || barColor,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 14,
  },
  empty: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  bars: {
    gap: 12,
  },
  row: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    flex: 1,
    marginRight: 10,
  },
  value: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  track: {
    height: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgSecondary,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
});
