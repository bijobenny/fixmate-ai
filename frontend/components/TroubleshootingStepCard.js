import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';
import GlassCard from './GlassCard';

export default function TroubleshootingStepCard({
  step,
  stepIndex,
  totalSteps,
  safetyWarning,
  canGoBack,
  loading = false,
  onFixed,
  onNotFixed,
  onBack,
}) {
  return (
    <GlassCard highlighted style={styles.card}>
      <View style={styles.badgeRow}>
        <View style={styles.stepPill}>
          <Text style={styles.stepPillText}>
            STEP {step.step} OF {totalSteps}
          </Text>
        </View>
        {canGoBack ? (
          <TouchableOpacity onPress={onBack} disabled={loading} style={styles.backLink}>
            <MaterialCommunityIcons
              name="arrow-left"
              size={15}
              color={COLORS.textSecondary}
            />
            <Text style={styles.backText}>Previous</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <Text style={styles.title}>{step.title}</Text>
      <Text style={styles.instruction}>{step.instruction}</Text>

      {safetyWarning ? (
        <View style={styles.warningBox}>
          <MaterialCommunityIcons name="shield-alert" size={17} color={COLORS.amber} />
          <Text style={styles.warningText}>{safetyWarning}</Text>
        </View>
      ) : null}

      <View style={styles.promptBox}>
        <Text style={styles.promptLabel}>After trying this step, did it fix the issue?</Text>
        <View style={styles.btnRow}>
          <TouchableOpacity
            onPress={onFixed}
            disabled={loading}
            activeOpacity={0.85}
            style={styles.fixedBtn}
          >
            <MaterialCommunityIcons name="check-circle-outline" size={19} color="#FFFFFF" />
            <Text style={styles.fixedText}>Fixed</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onNotFixed}
            disabled={loading}
            activeOpacity={0.85}
            style={styles.notFixedBtn}
          >
            <MaterialCommunityIcons
              name="arrow-right-circle-outline"
              size={19}
              color={COLORS.text}
            />
            <Text style={styles.notFixedText}>
              {stepIndex + 1 >= totalSteps ? 'Still Not Fixed' : 'Not Fixed -> Next'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  stepPill: {
    backgroundColor: COLORS.violetSoft,
    borderWidth: 1,
    borderColor: 'rgba(124, 92, 255, 0.4)',
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  stepPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#DDD6FE',
    letterSpacing: 0.8,
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  backText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 10,
  },
  instruction: {
    fontSize: 15,
    lineHeight: 23,
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: RADII.md,
    padding: 12,
    gap: 9,
    marginBottom: 16,
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: '#FDE68A',
    fontWeight: '600',
  },
  promptBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 14,
  },
  promptLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  fixedBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.emerald,
    height: 48,
    borderRadius: RADII.md,
    gap: 7,
  },
  fixedText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  notFixedBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    height: 48,
    borderRadius: RADII.md,
    gap: 7,
  },
  notFixedText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
});
