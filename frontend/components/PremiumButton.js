import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, RADII, SHADOWS } from '../utils/theme';

export default function PremiumButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon = null,
  style,
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const isDisabled = disabled || loading;

  const animateTo = (val) => {
    Animated.spring(scale, {
      toValue: val,
      useNativeDriver: true,
      speed: 40,
      bounciness: 6,
    }).start();
  };

  const content = loading ? (
    <ActivityIndicator color={variant === 'secondary' ? COLORS.text : '#FFFFFF'} size="small" />
  ) : (
    <View style={styles.row}>
      {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
      <Text
        style={[
          styles.label,
          variant === 'secondary' && { color: COLORS.text },
          variant === 'danger' && { color: COLORS.rose },
        ]}
      >
        {title}
      </Text>
    </View>
  );

  return (
    <Animated.View style={[{ transform: [{ scale }] }, isDisabled && styles.disabled, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => !isDisabled && animateTo(0.97)}
        onPressOut={() => animateTo(1)}
        disabled={isDisabled}
        style={[
          styles.base,
          variant === 'primary' && SHADOWS.glow,
          variant === 'secondary' && styles.secondary,
          variant === 'danger' && styles.danger,
        ]}
      >
        {variant === 'primary' ? (
          <LinearGradient
            colors={['#7C5CFF', '#4F6EF7', '#2563EB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.gradient}
          >
            {content}
          </LinearGradient>
        ) : (
          <View style={styles.solidInner}>{content}</View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADII.md,
    overflow: 'hidden',
  },
  gradient: {
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: RADII.md,
  },
  secondary: {
    backgroundColor: COLORS.glassLight,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  danger: {
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
  },
  solidInner: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    marginRight: 8,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  disabled: {
    opacity: 0.55,
  },
});
