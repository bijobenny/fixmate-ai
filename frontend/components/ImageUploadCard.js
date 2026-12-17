import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';

export default function ImageUploadCard({
  imageUri,
  filename,
  extractedText,
  detectedCategory,
  onClear,
}) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.thumb} resizeMode="cover" />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <MaterialCommunityIcons name="image-outline" size={24} color={COLORS.cyan} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.filename} numberOfLines={1}>
            {filename || 'Error Screenshot'}
          </Text>
          {detectedCategory ? (
            <View style={styles.catPill}>
              <Text style={styles.catText}>{detectedCategory.toUpperCase()}</Text>
            </View>
          ) : null}
        </View>
        {onClear ? (
          <TouchableOpacity onPress={onClear} style={styles.clearBtn}>
            <MaterialCommunityIcons name="close" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {extractedText ? (
        <View style={styles.extractedBox}>
          <Text style={styles.extractedLabel}>EXTRACTED ERROR TEXT</Text>
          <Text style={styles.extractedText} selectable>
            {extractedText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.lg,
    padding: 12,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  thumbPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 11,
    backgroundColor: COLORS.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filename: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  catPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.violetSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#C4B5FD',
  },
  clearBtn: {
    padding: 6,
  },
  extractedBox: {
    backgroundColor: COLORS.bgPrimary,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
  },
  extractedLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.cyan,
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  extractedText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
});
