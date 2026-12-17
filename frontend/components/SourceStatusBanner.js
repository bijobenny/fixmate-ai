import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';

const LIVE_STEPS_BY_MODE = {
  internal_first: [
    'Searching FixMate Knowledge Base...',
    'Checking Technical Documents...',
    'Evaluating Evidence & Preparing Solution...',
  ],
  web_search: [
    'Searching Google...',
    'Analysing Web Sources...',
    'Preparing Your Solution...',
  ],
  hybrid: [
    'Searching FixMate Knowledge Base...',
    'Searching Google...',
    'Analysing Web Sources...',
    'Preparing Your Solution...',
  ],
};

export default function SourceStatusBanner({ searchMode = 'internal_first', active = false, steps = [] }) {
  const [liveIdx, setLiveIdx] = useState(0);
  const liveSequence = LIVE_STEPS_BY_MODE[searchMode] || LIVE_STEPS_BY_MODE.internal_first;

  useEffect(() => {
    if (!active) {
      setLiveIdx(0);
      return undefined;
    }
    const timer = setInterval(() => {
      setLiveIdx((prev) => (prev + 1 < liveSequence.length ? prev + 1 : prev));
    }, 1100);
    return () => clearInterval(timer);
  }, [active, liveSequence.length, searchMode]);

  if (active) {
    const label = liveSequence[liveIdx] || 'Preparing Your Solution...';
    return (
      <View style={styles.liveWrap}>
        <ActivityIndicator size="small" color={COLORS.cyan} />
        <Text style={styles.liveText}>{label}</Text>
      </View>
    );
  }

  if (!steps || steps.length === 0) return null;

  return (
    <View style={styles.traceBox}>
      {steps.map((step, idx) => (
        <View key={`${step}-${idx}`} style={styles.traceRow}>
          <MaterialCommunityIcons
            name={
              step.toLowerCase().includes('no sufficient') ||
              step.toLowerCase().includes('unavailable') ||
              step.toLowerCase().includes('failed')
                ? 'alert-circle-outline'
                : 'check-circle-outline'
            }
            size={13}
            color={
              step.toLowerCase().includes('no sufficient') ||
              step.toLowerCase().includes('unavailable') ||
              step.toLowerCase().includes('failed')
                ? COLORS.amber
                : COLORS.emerald
            }
          />
          <Text style={styles.traceText}>{step}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  liveWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(34, 211, 238, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.28)',
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
  },
  liveText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.cyan,
  },
  traceBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
    gap: 4,
  },
  traceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  traceText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    flex: 1,
  },
});
