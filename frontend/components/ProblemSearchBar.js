import React, { useState } from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS } from '../utils/theme';
import PremiumButton from './PremiumButton';

export default function ProblemSearchBar({
  value,
  onChangeText,
  onSubmit,
  placeholder = 'Describe your technical problem...',
  buttonLabel = 'Start Troubleshooting',
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.shell,
        SHADOWS.card,
        focused && { borderColor: COLORS.borderFocus },
      ]}
    >
      <View style={styles.inputRow}>
        <View style={styles.iconBadge}>
          <MaterialCommunityIcons
            name="magnify"
            size={19}
            color={focused ? COLORS.cyan : COLORS.textSecondary}
          />
        </View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textMuted}
          multiline
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
        {value?.length > 0 ? (
          <TouchableOpacity onPress={() => onChangeText('')} style={styles.clearBtn}>
            <MaterialCommunityIcons name="close-circle" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      <PremiumButton
        title={buttonLabel}
        onPress={onSubmit}
        icon={<MaterialCommunityIcons name="creation" size={18} color="#FFFFFF" />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    backgroundColor: 'rgba(13, 20, 38, 0.9)',
    borderRadius: RADII.xl,
    borderWidth: 1.2,
    borderColor: COLORS.borderStrong,
    padding: 14,
    gap: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  input: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.text,
    minHeight: 54,
    maxHeight: 110,
    textAlignVertical: 'top',
    paddingTop: 4,
  },
  clearBtn: {
    padding: 4,
    marginTop: 4,
  },
});
