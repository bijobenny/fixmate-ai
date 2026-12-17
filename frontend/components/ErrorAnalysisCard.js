import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';
import GlassCard from './GlassCard';

export default function ErrorAnalysisCard({
  detectedOsOrLang,
  detectedCodes = [],
  category,
}) {
  return (
    <GlassCard highlighted style={styles.card}>
      <View style={styles.row}>
        <View style={styles.iconBox}>
          <MaterialCommunityIcons name="bug-outline" size={20} color={COLORS.amber} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>SIGNATURE DETECTION</Text>
          <Text style={styles.title}>{detectedOsOrLang || 'General System'}</Text>
        </View>
        <View style={styles.catPill}>
          <Text style={styles.catText}>{(category || 'general').toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.codesSection}>
        <Text style={styles.codesLabel}>Detected Error Codes & Keywords</Text>
        {detectedCodes.length === 0 ? (
          <Text style={styles.noneText}>
            No explicit hex/exception code detected; analyzed full log text semantically.
          </Text>
        ) : (
          <View style={styles.chips}>
            {detectedCodes.map((code) => (
              <View key={code} style={styles.codeChip}>
                <Text style={styles.codeText}>{code}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.amber,
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
  },
  catPill: {
    backgroundColor: COLORS.violetSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  catText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#C4B5FD',
  },
  codesSection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  codesLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  noneText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  codeChip: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  codeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FCD34D',
  },
});
