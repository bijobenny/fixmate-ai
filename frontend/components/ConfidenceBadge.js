import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';

export default function ConfidenceBadge({ confidence, compact = false }) {
  if (!confidence) return null;

  const level = confidence.level || 'Low';
  const palette =
    level === 'High'
      ? { color: COLORS.emerald, bg: COLORS.emeraldSoft, icon: 'shield-check' }
      : level === 'Medium'
        ? { color: COLORS.cyan, bg: COLORS.cyanSoft, icon: 'shield-half-full' }
        : level === 'Low'
          ? { color: COLORS.amber, bg: COLORS.amberSoft, icon: 'shield-alert-outline' }
          : { color: COLORS.rose, bg: COLORS.roseSoft, icon: 'shield-off-outline' };

  if (compact) {
    return (
      <View style={[styles.compactPill, { backgroundColor: palette.bg }]}>
        <MaterialCommunityIcons name={palette.icon} size={13} color={palette.color} />
        <Text style={[styles.compactText, { color: palette.color }]}>
          {level} Relevance • {confidence.matched_documents || 0} doc(s)
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, { borderColor: palette.bg }]}>
      <View style={styles.topRow}>
        <View style={[styles.iconBox, { backgroundColor: palette.bg }]}>
          <MaterialCommunityIcons name={palette.icon} size={18} color={palette.color} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Retrieval Confidence: </Text>
            <Text style={[styles.levelText, { color: palette.color }]}>{level}</Text>
          </View>
          <Text style={styles.meta}>
            Score {Math.round((confidence.score || 0) * 100)}% •{' '}
            {confidence.matched_chunks || 0} chunk(s) across{' '}
            {confidence.matched_documents || 0} document(s) (threshold{' '}
            {confidence.similarity_threshold ?? 0.25})
          </Text>
        </View>
      </View>

      {confidence.explanation ? (
        <Text style={styles.explanation}>{confidence.explanation}</Text>
      ) : null}

      {confidence.disclaimer ? (
        <View style={styles.disclaimerRow}>
          <MaterialCommunityIcons
            name="information-outline"
            size={14}
            color={COLORS.textMuted}
          />
          <Text style={styles.disclaimerText}>{confidence.disclaimer}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  compactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    gap: 5,
  },
  compactText: {
    fontSize: 11,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 15,
    marginBottom: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  levelText: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  meta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  explanation: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginTop: 10,
  },
  disclaimerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 9,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16.5,
    color: COLORS.textMuted,
  },
});
