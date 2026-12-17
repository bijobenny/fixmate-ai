import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import ConfidenceBadge from '../components/ConfidenceBadge';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import PremiumButton from '../components/PremiumButton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import SolutionStepCard from '../components/SolutionStepCard';
import WebSourceCard from '../components/WebSourceCard';
import { apiService, extractApiError } from '../services/api';
import { COLORS, RADII } from '../utils/theme';

export default function SolutionScreen({ route, navigation }) {
  const {
    messageId,
    conversationId = null,
    problemTitle = '',
    category = 'general',
    answerText,
    structuredSolution,
    personalizedData = null,
    confidence = null,
    webSources = [],
    conflictNotice = null,
    initialFeedback = null,
  } = route.params || {};

  const [feedback, setFeedback] = useState(initialFeedback);
  const [feedbackStatus, setFeedbackStatus] = useState('');
  const [startingRun, setStartingRun] = useState(false);

  const handleStartInteractive = async () => {
    const steps = structuredSolution?.step_by_step_solution || [];
    if (!steps.length) return;
    setStartingRun(true);
    try {
      const run = await apiService.startTroubleshooting({
        problem_title:
          problemTitle || structuredSolution?.problem_summary || 'Troubleshooting Guide',
        category,
        steps,
        conversation_id: conversationId,
        message_id: typeof messageId === 'number' ? messageId : null,
      });
      navigation.navigate('TroubleshootingProgress', {
        runId: run.run_id,
        initialRun: run,
        safetyWarnings: structuredSolution?.safety_warnings || [],
      });
    } catch (err) {
      setFeedbackStatus(extractApiError(err));
    } finally {
      setStartingRun(false);
    }
  };

  const handleFeedback = async (isHelpful) => {
    const val = isHelpful ? 1 : -1;
    setFeedback(val);
    if (!messageId || typeof messageId !== 'number') {
      setFeedbackStatus('Feedback saved locally.');
      return;
    }
    try {
      await apiService.submitFeedback({ message_id: messageId, is_helpful: isHelpful });
      setFeedbackStatus(
        isHelpful
          ? 'Thank you! Marked as helpful in database.'
          : 'Feedback recorded. Thank you for helping improve diagnostics.'
      );
    } catch {
      setFeedbackStatus('Could not sync feedback right now.');
    }
  };

  const steps = structuredSolution?.step_by_step_solution || [];

  return (
    <GradientBackground>
      <BrandHeader
        title="Troubleshooting Report"
        subtitle="Grounded RAG Diagnostics & Source Citations"
        showBack
        onBack={() => navigation.goBack()}
        maxWidth={900}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveContainer maxWidth={900}>
          {confidence ? <ConfidenceBadge confidence={confidence} /> : null}

          {steps.length > 0 ? (
            <View style={{ marginBottom: 14 }}>
              <PremiumButton
                title={
                  startingRun
                    ? 'Starting Guided Mode...'
                    : 'Start Interactive Step-by-Step Guide'
                }
                onPress={handleStartInteractive}
                loading={startingRun}
                icon={
                  <MaterialCommunityIcons
                    name="play-circle-outline"
                    size={19}
                    color="#FFFFFF"
                  />
                }
              />
            </View>
          ) : null}

          {/* Problem Summary */}
          <GlassCard highlighted style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={[styles.badgeIcon, { backgroundColor: COLORS.violetSoft }]}>
                <MaterialCommunityIcons
                  name="clipboard-text-outline"
                  size={18}
                  color={COLORS.violet}
                />
              </View>
              <Text style={styles.sectionTitle}>Problem Summary</Text>
            </View>
            <Text style={styles.summaryText}>
              {structuredSolution?.problem_summary || answerText}
            </Text>
          </GlassCard>

          {/* Detected Error & Device Info (when personalized) */}
          {personalizedData?.detected_error &&
          personalizedData.detected_error !== 'None' &&
          personalizedData.detected_error !== 'None explicitly provided' ? (
            <GlassCard style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.badgeIcon, { backgroundColor: COLORS.amberSoft }]}>
                  <MaterialCommunityIcons name="bug-outline" size={18} color={COLORS.amber} />
                </View>
                <Text style={styles.sectionTitle}>Detected Error</Text>
              </View>
              <Text style={styles.summaryText}>{personalizedData.detected_error}</Text>
            </GlassCard>
          ) : null}

          {personalizedData?.device_information?.os_name ? (
            <GlassCard style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.badgeIcon, { backgroundColor: COLORS.cyanSoft }]}>
                  <MaterialCommunityIcons name="laptop" size={18} color={COLORS.cyan} />
                </View>
                <Text style={styles.sectionTitle}>Device Context</Text>
              </View>
              <Text style={styles.summaryText}>
                {personalizedData.device_information.os_name}{' '}
                {personalizedData.device_information.os_version || ''} •{' '}
                {personalizedData.device_information.device_type || ''}
                {personalizedData.device_information.device_model
                  ? ` (${personalizedData.device_information.device_model})`
                  : ''}
                {personalizedData.device_information.available_ram
                  ? ` • RAM: ${personalizedData.device_information.available_ram}`
                  : ''}
              </Text>
            </GlassCard>
          ) : null}

          {/* Safety Warnings */}
          {structuredSolution?.safety_warnings?.length > 0 ? (
            <View style={styles.warningCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.badgeIcon, { backgroundColor: COLORS.amberSoft }]}>
                  <MaterialCommunityIcons
                    name="shield-alert-outline"
                    size={18}
                    color={COLORS.amber}
                  />
                </View>
                <Text style={[styles.sectionTitle, { color: '#FDE68A' }]}>
                  Safety Warnings
                </Text>
              </View>
              {structuredSolution.safety_warnings.map((w, idx) => (
                <View key={idx} style={styles.warningRow}>
                  <MaterialCommunityIcons name="alert" size={15} color={COLORS.amber} />
                  <Text style={styles.warningText}>{w}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Possible Causes */}
          {structuredSolution?.possible_causes?.length > 0 ? (
            <GlassCard style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.badgeIcon, { backgroundColor: COLORS.blueSoft }]}>
                  <MaterialCommunityIcons
                    name="help-circle-outline"
                    size={18}
                    color={COLORS.blue}
                  />
                </View>
                <Text style={styles.sectionTitle}>Possible Causes</Text>
              </View>
              <View style={{ gap: 10 }}>
                {structuredSolution.possible_causes.map((cause, idx) => (
                  <View key={idx} style={styles.causeRow}>
                    <View style={styles.causeNum}>
                      <Text style={styles.causeNumText}>{idx + 1}</Text>
                    </View>
                    <Text style={styles.causeText}>{cause}</Text>
                  </View>
                ))}
              </View>
            </GlassCard>
          ) : null}

          {/* Step-by-Step Timeline */}
          {steps.length > 0 ? (
            <GlassCard style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.badgeIcon, { backgroundColor: COLORS.emeraldSoft }]}>
                  <MaterialCommunityIcons
                    name="check-decagram-outline"
                    size={18}
                    color={COLORS.emerald}
                  />
                </View>
                <Text style={styles.sectionTitle}>Step-by-Step Solution</Text>
              </View>
              <View style={{ marginTop: 4 }}>
                {steps.map((stepObj, idx) => (
                  <SolutionStepCard
                    key={`${stepObj.step}-${idx}`}
                    step={stepObj}
                    isLast={idx === steps.length - 1}
                  />
                ))}
              </View>
            </GlassCard>
          ) : null}

          {/* Additional Tips / General Suggestions */}
          {structuredSolution?.additional_tips?.length > 0 ? (
            <View style={styles.infoCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.badgeIcon, { backgroundColor: COLORS.cyanSoft }]}>
                  <MaterialCommunityIcons
                    name="lightbulb-on-outline"
                    size={18}
                    color={COLORS.cyan}
                  />
                </View>
                <Text style={styles.sectionTitle}>
                  {structuredSolution?.found_in_knowledge_base === false
                    ? 'General Suggestions (Not From KB)'
                    : 'Additional Technical Tips'}
                </Text>
              </View>
              {structuredSolution.additional_tips.map((tip, idx) => (
                <View key={idx} style={styles.tipRow}>
                  <View style={styles.tipDot} />
                  <Text style={styles.tipText}>{tip}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {conflictNotice ? (
            <GlassCard style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.badgeIcon, { backgroundColor: COLORS.amberSoft }]}>
                  <MaterialCommunityIcons name="swap-horizontal-bold" size={18} color={COLORS.amber} />
                </View>
                <Text style={styles.sectionTitle}>Source Conflict Notice</Text>
              </View>
              <Text style={styles.tipText}>{conflictNotice}</Text>
            </GlassCard>
          ) : null}

          {webSources.length > 0 ? (
            <GlassCard style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.badgeIcon, { backgroundColor: COLORS.blueSoft }]}>
                  <MaterialCommunityIcons name="google" size={18} color={COLORS.blue} />
                </View>
                <Text style={styles.sectionTitle}>
                  Web Search References ({webSources.length})
                </Text>
              </View>
              {webSources.map((ws, idx) => (
                <WebSourceCard key={`${ws.url}-${idx}`} source={ws} />
              ))}
            </GlassCard>
          ) : null}

          {/* Feedback */}
          <GlassCard style={styles.sectionCard}>
            <Text style={styles.feedbackTitle}>
              Did this troubleshooting guide resolve your issue?
            </Text>
            <View style={styles.feedbackRow}>
              <TouchableOpacity
                onPress={() => handleFeedback(true)}
                activeOpacity={0.82}
                style={[
                  styles.fbBtn,
                  feedback === 1 && {
                    backgroundColor: COLORS.emeraldSoft,
                    borderColor: COLORS.emerald,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="thumb-up-outline"
                  size={18}
                  color={feedback === 1 ? COLORS.emerald : COLORS.textSecondary}
                />
                <Text
                  style={[
                    styles.fbText,
                    feedback === 1 && { color: COLORS.emerald },
                  ]}
                >
                  Helpful
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleFeedback(false)}
                activeOpacity={0.82}
                style={[
                  styles.fbBtn,
                  feedback === -1 && {
                    backgroundColor: COLORS.roseSoft,
                    borderColor: COLORS.rose,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="thumb-down-outline"
                  size={18}
                  color={feedback === -1 ? COLORS.rose : COLORS.textSecondary}
                />
                <Text
                  style={[
                    styles.fbText,
                    feedback === -1 && { color: COLORS.rose },
                  ]}
                >
                  Not Helpful
                </Text>
              </TouchableOpacity>
            </View>
            {feedbackStatus ? (
              <Text style={styles.fbStatus}>{feedbackStatus}</Text>
            ) : null}
          </GlassCard>
        </ResponsiveContainer>
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 38,
  },
  sectionCard: {
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  badgeIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  summaryText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: COLORS.textSecondary,
  },
  warningCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.32)',
    borderRadius: RADII.lg,
    padding: 16,
    marginBottom: 14,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  warningText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
    color: '#FCD34D',
    fontWeight: '600',
  },
  causeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  causeNum: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: COLORS.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  causeNumText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#93C5FD',
  },
  causeText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20.5,
    color: COLORS.textSecondary,
  },
  infoCard: {
    backgroundColor: 'rgba(34, 211, 238, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.25)',
    borderRadius: RADII.lg,
    padding: 16,
    marginBottom: 14,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    marginBottom: 6,
  },
  tipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.cyan,
    marginTop: 7,
  },
  tipText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  mutedText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  feedbackTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  feedbackRow: {
    flexDirection: 'row',
    gap: 10,
  },
  fbBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgSecondary,
    borderRadius: RADII.md,
    paddingVertical: 12,
    gap: 8,
  },
  fbText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  fbStatus: {
    fontSize: 12.5,
    color: COLORS.emerald,
    fontWeight: '600',
    marginTop: 10,
  },
});
