import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';

export default function TypingIndicator({
  label = 'Retrieving ChromaDB context & generating fix...',
}) {
  const d1 = useRef(new Animated.Value(0.3)).current;
  const d2 = useRef(new Animated.Value(0.3)).current;
  const d3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animate = (val, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, { toValue: 1, duration: 360, useNativeDriver: true }),
          Animated.timing(val, { toValue: 0.3, duration: 360, useNativeDriver: true }),
        ])
      );
    const a1 = animate(d1, 0);
    const a2 = animate(d2, 160);
    const a3 = animate(d3, 320);
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [d1, d2, d3]);

  return (
    <View style={styles.wrap}>
      <View style={styles.avatar}>
        <MaterialCommunityIcons name="creation" size={14} color="#FFFFFF" />
      </View>
      <View style={styles.bubble}>
        <View style={styles.dotsRow}>
          {[d1, d2, d3].map((anim, idx) => (
            <Animated.View
              key={idx}
              style={[
                styles.dot,
                {
                  opacity: anim,
                  backgroundColor:
                    idx === 0 ? COLORS.violet : idx === 1 ? COLORS.blue : COLORS.cyan,
                },
              ]}
            />
          ))}
        </View>
        <Text style={styles.label}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COLORS.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    flexShrink: 1,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '500',
    flexShrink: 1,
  },
});
