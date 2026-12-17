import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII } from '../utils/theme';
import GlassCard from './GlassCard';
import PremiumButton from './PremiumButton';

export default function DiagnosticQuestionCard({
  questionNumber,
  question,
  quickReplies = ['Yes', 'No', 'Not sure'],
  answerText,
  onChangeAnswer,
  onSubmitAnswer,
  onSkip,
  loading = false,
}) {
  return (
    <GlassCard highlighted style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.qBadge}>
          <MaterialCommunityIcons name="stethoscope" size={14} color={COLORS.cyan} />
          <Text style={styles.qBadgeText}>DIAGNOSTIC QUESTION {questionNumber}</Text>
        </View>
        <TouchableOpacity onPress={onSkip} disabled={loading} activeOpacity={0.8}>
          <Text style={styles.skipText}>Skip to Solution</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.question}>{question}</Text>

      <Text style={styles.quickLabel}>Quick Replies</Text>
      <View style={styles.quickRow}>
        {quickReplies.map((reply) => (
          <TouchableOpacity
            key={reply}
            disabled={loading}
            onPress={() => onSubmitAnswer(reply)}
            activeOpacity={0.82}
            style={styles.quickChip}
          >
            <Text style={styles.quickText}>{reply}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.quickLabel}>Or describe in detail</Text>
      <View style={styles.inputRow}>
        <TextInput
          value={answerText}
          onChangeText={onChangeAnswer}
          placeholder="Type your answer..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
      </View>

      <PremiumButton
        title={loading ? 'Evaluating...' : 'Submit Answer'}
        onPress={() => onSubmitAnswer(answerText)}
        disabled={!answerText.trim() || loading}
        loading={loading}
      />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  qBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cyanSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 6,
  },
  qBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.cyan,
    letterSpacing: 0.7,
  },
  skipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textDecorationLine: 'underline',
  },
  question: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 26,
    marginBottom: 16,
  },
  quickLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  quickChip: {
    backgroundColor: COLORS.violetSoft,
    borderWidth: 1,
    borderColor: 'rgba(124, 92, 255, 0.38)',
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  quickText: {
    color: '#DDD6FE',
    fontSize: 13.5,
    fontWeight: '600',
  },
  inputRow: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1.2,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 48,
    justifyContent: 'center',
    marginBottom: 14,
  },
  input: {
    fontSize: 14.5,
    color: COLORS.text,
    paddingVertical: 10,
  },
});
