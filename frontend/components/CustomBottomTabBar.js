import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS } from '../utils/theme';

const TAB_META = {
  Home: { label: 'Home', icon: 'home-variant-outline', activeIcon: 'home-variant' },
  ChatTab: { label: 'AI Chat', icon: 'creation', activeIcon: 'creation' },
  History: { label: 'History', icon: 'history', activeIcon: 'history' },
  Profile: { label: 'Profile', icon: 'account-outline', activeIcon: 'account' },
};

export default function CustomBottomTabBar({ state, navigation }) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      <View style={[styles.bar, SHADOWS.card]}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = TAB_META[route.name] || {
            label: route.name,
            icon: 'circle-outline',
            activeIcon: 'circle',
          };

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              activeOpacity={0.8}
              style={styles.tabBtn}
            >
              <View style={[styles.pill, isFocused && styles.pillActive]}>
                <MaterialCommunityIcons
                  name={isFocused ? meta.activeIcon : meta.icon}
                  size={20}
                  color={isFocused ? '#FFFFFF' : COLORS.textMuted}
                />
              </View>
              <Text
                style={[
                  styles.label,
                  {
                    color: isFocused ? COLORS.text : COLORS.textMuted,
                    fontWeight: isFocused ? '700' : '500',
                  },
                ]}
              >
                {meta.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: COLORS.bgPrimary,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: 680,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(17, 26, 46, 0.9)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.xl,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    marginBottom: 3,
  },
  pillActive: {
    backgroundColor: COLORS.violet,
  },
  label: {
    fontSize: 11,
    letterSpacing: 0.2,
  },
});
