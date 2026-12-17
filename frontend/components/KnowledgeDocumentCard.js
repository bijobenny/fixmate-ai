import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';

export default function KnowledgeDocumentCard({ doc, onDelete }) {
  const isIndexed = doc.status === 'indexed';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.iconBox}>
          <MaterialCommunityIcons name="file-pdf-box" size={22} color={COLORS.cyan} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {doc.document_name}
          </Text>
          <Text style={styles.pathText} numberOfLines={1}>
            {doc.category.toUpperCase()} • v{doc.version || 1} • {doc.page_count} pages •{' '}
            {doc.chunk_count} chunks
          </Text>
        </View>
        <View
          style={[
            styles.statusPill,
            { backgroundColor: isIndexed ? COLORS.emeraldSoft : COLORS.roseSoft },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              { color: isIndexed ? COLORS.emerald : COLORS.rose },
            ]}
          >
            {isIndexed ? 'Indexed' : 'Failed'}
          </Text>
        </View>
      </View>

      {doc.error_message ? (
        <Text style={styles.errMsg}>{doc.error_message}</Text>
      ) : null}

      <View style={styles.footer}>
        <Text style={styles.dateText}>Updated: {doc.ingested_at}</Text>
        {onDelete ? (
          <TouchableOpacity
            onPress={() => onDelete(doc)}
            style={styles.deleteBtn}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="trash-can-outline"
              size={15}
              color={COLORS.rose}
            />
            <Text style={styles.deleteText}>Delete</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    padding: 14,
    marginBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: COLORS.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  pathText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  errMsg: {
    fontSize: 12,
    color: '#FDA4AF',
    marginTop: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 11,
    paddingTop: 9,
  },
  dateText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.roseSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
    gap: 5,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FDA4AF',
  },
});
