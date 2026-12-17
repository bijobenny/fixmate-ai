import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import BrandLogo from '../components/BrandLogo';
import GradientBackground from '../components/GradientBackground';
import { useAuth } from '../context/AuthContext';
import { COLORS, RADII } from '../utils/theme';

export default function SplashScreen({ navigation }) {
  const { isHydrated, user } = useAuth();
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.88)).current;
  const glow = useRef(new Animated.Value(0.45)).current;
  const sweep = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 650,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        tension: 60,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 0.9, duration: 1200, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.4, duration: 1200, useNativeDriver: true }),
      ])
    );
    const sweepLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, { toValue: 1, duration: 950, useNativeDriver: true }),
        Animated.timing(sweep, { toValue: 0, duration: 950, useNativeDriver: true }),
      ])
    );
    glowLoop.start();
    sweepLoop.start();

    return () => {
      glowLoop.stop();
      sweepLoop.stop();
    };
  }, [fade, scale, glow, sweep]);

  useEffect(() => {
    if (!isHydrated) return;
    const timer = setTimeout(() => {
      navigation.replace(user ? 'MainTabs' : 'Login');
    }, 1350);
    return () => clearTimeout(timer);
  }, [isHydrated, user, navigation]);

  return (
    <GradientBackground style={styles.container}>
      <Animated.View style={[styles.center, { opacity: fade, transform: [{ scale }] }]}>
        <View style={styles.haloWrap}>
          <Animated.View style={[styles.halo, { opacity: glow }]} />
          <View style={styles.logoFrame}>
            <BrandLogo size={78} />
          </View>
        </View>

        <View style={styles.pill}>
          <Text style={styles.pillText}>RAG + GEMINI POWERED</Text>
        </View>
        <Text style={styles.title}>FixMate AI</Text>
        <Text style={styles.tagline}>
          Your intelligent technical troubleshooting & resolution assistant
        </Text>
      </Animated.View>

      <View style={styles.footer}>
        <View style={styles.track}>
          <Animated.View
            style={[
              styles.thumb,
              {
                transform: [
                  {
                    translateX: sweep.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-36, 118],
                    }),
                  },
                ],
              },
            ]}
          />
        </View>
        <Text style={styles.loadingText}>Initializing semantic workspace...</Text>
      </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  center: {
    alignItems: 'center',
  },
  haloWrap: {
    width: 130,
    height: 130,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  halo: {
    position: 'absolute',
    width: 126,
    height: 126,
    borderRadius: 63,
    backgroundColor: 'rgba(124, 92, 255, 0.24)',
  },
  logoFrame: {
    padding: 10,
    borderRadius: 30,
    backgroundColor: 'rgba(17, 26, 46, 0.85)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  pill: {
    backgroundColor: COLORS.violetSoft,
    borderWidth: 1,
    borderColor: 'rgba(124, 92, 255, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    marginBottom: 12,
  },
  pillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.cyan,
    letterSpacing: 1.1,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.8,
  },
  tagline: {
    fontSize: 14.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
    maxWidth: 300,
  },
  footer: {
    position: 'absolute',
    bottom: 62,
    alignItems: 'center',
  },
  track: {
    width: 160,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.bgSurface,
    overflow: 'hidden',
    marginBottom: 12,
  },
  thumb: {
    width: 72,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.cyan,
  },
  loadingText: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    letterSpacing: 0.2,
  },
});
