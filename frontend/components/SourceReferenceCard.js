import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';

export default function SourceReferenceCard({ source }) {
  const matchPct = Math.round((source.similarity_score || 0) * 100);

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.docRow}>
          <View style={styles.iconBox}>
            <MaterialCommunityIcons
              name="file-pdf-box"
              size={18}
              color={COLORS.cyan}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.docName} numberOfLines={1}>
              {source.document_name}
            </Text>
            <Text style={styles.meta}>
              {(source.category || 'general').toUpperCase()} • Page {source.page_number}
            </Text>
          </View>
        </View>
        <View style={styles.scorePill}>
          <Text style={styles.scoreText}>{matchPct}% match</Text>
        </View>
      </View>

      {source.excerpt ? (
        <Text style={styles.excerpt} numberOfLines={3}>
          “{source.excerpt}”
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 13,
    marginTop: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  meta: {
    fontSize: 11.5,
    color: COLORS.cyan,
    fontWeight: '600',
    marginTop: 2,
  },
  scorePill: {
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  scoreText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emerald,
  },
  excerpt: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
    marginTop: 10,
  },
});
