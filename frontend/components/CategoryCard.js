import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS } from '../utils/theme';

export default function CategoryCard({ category, onPress, selected = false, style }) {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (val) => {
    Animated.spring(scale, {
      toValue: val,
      useNativeDriver: true,
      speed: 45,
      bounciness: 7,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => animateTo(0.96)}
        onPressOut={() => animateTo(1)}
        style={[
          styles.outer,
          SHADOWS.card,
          selected && { borderColor: category.color },
        ]}
      >
        <LinearGradient
          colors={category.gradient || [category.softBg, COLORS.bgElevated]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          <View style={styles.topRow}>
            <View style={[styles.iconBox, { backgroundColor: category.softBg }]}>
              <MaterialCommunityIcons
                name={category.icon}
                size={20}
                color={category.color}
              />
            </View>
            <MaterialCommunityIcons
              name="arrow-top-right"
              size={16}
              color={COLORS.textMuted}
            />
          </View>
          <Text style={styles.label} numberOfLines={1}>
            {category.label}
          </Text>
          <Text style={styles.desc} numberOfLines={2}>
            {category.description}
          </Text>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  gradient: {
    padding: 15,
    minHeight: 122,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  desc: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
});
