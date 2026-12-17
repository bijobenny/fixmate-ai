import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { COLORS, RADII } from '../utils/theme';

export default function LoadingSkeleton({ count = 3 }) {
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.75, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, idx) => (
        <Animated.View key={idx} style={[styles.card, { opacity }]}>
          <View style={styles.topRow}>
            <View style={styles.badge} />
            <View style={styles.date} />
          </View>
          <View style={styles.lineLg} />
          <View style={styles.lineSm} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  card: {
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    padding: 16,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  badge: {
    width: 72,
    height: 18,
    borderRadius: 6,
    backgroundColor: COLORS.bgSurface,
  },
  date: {
    width: 54,
    height: 14,
    borderRadius: 6,
    backgroundColor: COLORS.bgSurface,
  },
  lineLg: {
    width: '85%',
    height: 16,
    borderRadius: 6,
    backgroundColor: COLORS.bgSurface,
  },
  lineSm: {
    width: '60%',
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.bgSurface,
  },
});
