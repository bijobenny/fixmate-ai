import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export default function FixBotMascot({ size = 72, mood = 'happy' }) {
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -4, duration: 1100, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);

  const eyeColor = mood === 'alert' ? '#F59E0B' : '#22D3EE';

  return (
    <Animated.View style={[styles.wrap, { transform: [{ translateY: bob }] }]}>
      <View style={[styles.glow, { width: size, height: size, borderRadius: size / 2 }]} />
      <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
        <Defs>
          <LinearGradient id="botBody" x1="16" y1="22" x2="80" y2="86" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#7C5CFF" />
            <Stop offset="1" stopColor="#2563EB" />
          </LinearGradient>
        </Defs>
        {/* Antenna */}
        <Path d="M48 11v12" stroke="#22D3EE" strokeWidth="3.5" strokeLinecap="round" />
        <Circle cx="48" cy="9" r="5" fill="#22D3EE" />
        {/* Side Ears / Headphones */}
        <Rect x="10" y="40" width="9" height="22" rx="4.5" fill="#3B82F6" />
        <Rect x="77" y="40" width="9" height="22" rx="4.5" fill="#3B82F6" />
        {/* Head */}
        <Rect x="18" y="22" width="60" height="54" rx="18" fill="url(#botBody)" />
        <Rect
          x="21"
          y="25"
          width="54"
          height="48"
          rx="15"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.5"
        />
        {/* Visor */}
        <Rect x="27" y="34" width="42" height="24" rx="9" fill="#0B1120" />
        {/* Eyes */}
        <Circle cx="39" cy="46" r="4.5" fill={eyeColor} />
        <Circle cx="57" cy="46" r="4.5" fill={eyeColor} />
        {/* Smile / Status LED */}
        <Path
          d={mood === 'alert' ? 'M41 64h14' : 'M40 62c3 4 13 4 16 0'}
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    backgroundColor: 'rgba(34, 211, 238, 0.14)',
  },
});
