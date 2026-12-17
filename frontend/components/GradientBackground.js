import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../utils/theme';

export default function GradientBackground({ children, style }) {
  return (
    <View style={[styles.root, style]}>
      <LinearGradient
        colors={[COLORS.bgPrimary, '#0B1224', '#090F1E']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Subtle ambient glow accents */}
      <View style={styles.orbViolet} pointerEvents="none" />
      <View style={styles.orbCyan} pointerEvents="none" />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgPrimary,
  },
  orbViolet: {
    position: 'absolute',
    top: -110,
    left: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(124, 92, 255, 0.11)',
  },
  orbCyan: {
    position: 'absolute',
    top: 80,
    right: -110,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(34, 211, 238, 0.07)',
  },
});
