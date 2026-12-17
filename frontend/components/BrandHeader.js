import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';
import ResponsiveContainer from './ResponsiveContainer';

export default function BrandHeader({
  title,
  subtitle,
  showBack = false,
  onBack,
  rightAction,
  maxWidth = 1040,
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.outer, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
      <ResponsiveContainer maxWidth={maxWidth}>
        <View style={styles.row}>
          <View style={styles.left}>
            {showBack ? (
              <TouchableOpacity
                onPress={onBack}
                style={styles.backBtn}
                activeOpacity={0.78}
              >
                <MaterialCommunityIcons name="arrow-left" size={20} color={COLORS.text} />
              </TouchableOpacity>
            ) : null}
            <View style={styles.titleBox}>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </View>
          {rightAction ? <View>{rightAction}</View> : null}
        </View>
      </ResponsiveContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: 'rgba(11, 17, 32, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  titleBox: {
    flex: 1,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
