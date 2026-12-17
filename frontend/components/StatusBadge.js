import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';

export default function StatusBadge({
  online = false,
  chunks = 0,
  serverUrl = '',
  onPress,
  compact = false,
}) {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (!online) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 1000, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [online, pulse]);

  if (compact) {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        style={[
          styles.compactPill,
          {
            backgroundColor: online ? COLORS.emeraldSoft : COLORS.amberSoft,
            borderColor: online
              ? 'rgba(16, 185, 129, 0.35)'
              : 'rgba(245, 158, 11, 0.35)',
          },
        ]}
      >
        <Animated.View
          style={[
            styles.dot,
            {
              backgroundColor: online ? COLORS.emerald : COLORS.amber,
              opacity: online ? pulse : 1,
            },
          ]}
        />
        <Text
          style={[
            styles.compactText,
            { color: online ? COLORS.emerald : COLORS.amber },
          ]}
        >
          {online ? `RAG Ready • ${chunks}` : 'Backend Offline'}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.84}
      onPress={onPress}
      style={[
        styles.card,
        {
          borderColor: online
            ? 'rgba(16, 185, 129, 0.28)'
            : 'rgba(245, 158, 11, 0.28)',
        },
      ]}
    >
      <View style={styles.leftRow}>
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: online ? COLORS.emeraldSoft : COLORS.amberSoft },
          ]}
        >
          <Animated.View
            style={[
              styles.largeDot,
              {
                backgroundColor: online ? COLORS.emerald : COLORS.amber,
                opacity: online ? pulse : 1,
              },
            ]}
          />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>
              {online ? 'RAG System Ready' : 'Backend Disconnected'}
            </Text>
            {online ? (
              <View style={styles.chunkPill}>
                <Text style={styles.chunkText}>{chunks} chunks</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {online
              ? `ChromaDB & Gemini active • ${serverUrl || 'Connected'}`
              : 'Tap to configure or test your FastAPI server URL'}
          </Text>
        </View>
      </View>
      <MaterialCommunityIcons
        name="tune-variant"
        size={18}
        color={COLORS.textSecondary}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  compactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    gap: 7,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  compactText: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderRadius: RADII.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  largeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  chunkPill: {
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  chunkText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emerald,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
