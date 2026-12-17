import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function ResponsiveContainer({ children, maxWidth = 1040, style }) {
  return (
    <View style={[styles.outer, style]}>
      <View style={[styles.inner, { maxWidth }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: '100%',
    alignItems: 'center',
  },
  inner: {
    width: '100%',
  },
});
