import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII } from '../utils/theme';

export default function SolutionStepCard({ step, isLast = false }) {
  return (
    <View style={styles.row}>
      {/* Timeline rail */}
      <View style={styles.rail}>
        <View style={styles.node}>
          <Text style={styles.nodeText}>{step.step}</Text>
        </View>
        {!isLast ? <View style={styles.line} /> : null}
      </View>

      {/* Step Content Card */}
      <View style={[styles.card, isLast && { marginBottom: 0 }]}>
        <Text style={styles.stepLabel}>STEP {step.step}</Text>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.instruction}>{step.instruction}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  rail: {
    width: 34,
    alignItems: 'center',
    marginRight: 10,
  },
  node: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.violet,
    borderWidth: 2,
    borderColor: 'rgba(124, 92, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  nodeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  line: {
    width: 2,
    flex: 1,
    backgroundColor: COLORS.borderStrong,
    marginVertical: 4,
  },
  card: {
    flex: 1,
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 14,
    marginBottom: 12,
  },
  stepLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.cyan,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  instruction: {
    fontSize: 13.5,
    lineHeight: 20.5,
    color: COLORS.textSecondary,
  },
});
