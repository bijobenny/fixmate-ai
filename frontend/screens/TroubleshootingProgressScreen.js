import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import PremiumButton from '../components/PremiumButton';
import ProgressIndicator from '../components/ProgressIndicator';
import ResponsiveContainer from '../components/ResponsiveContainer';
import TroubleshootingStepCard from '../components/TroubleshootingStepCard';
import { apiService, extractApiError } from '../services/api';
import { COLORS, RADII } from '../utils/theme';

export default function TroubleshootingProgressScreen({ route, navigation }) {
  const { runId, initialRun, safetyWarnings = [] } = route.params || {};
  const [run, setRun] = useState(initialRun);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleAction = async (action) => {
    if (!runId && !run?.run_id) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const updated = await apiService.stepTroubleshooting({
        runId: run?.run_id || runId,
        action,
      });
      setRun(updated);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleFinalFeedback = async (resolved) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const updated = await apiService.feedbackTroubleshooting({
        runId: run?.run_id || runId,
        resolved,
        note: note.trim() || null,
      });
      setRun(updated);
      setFeedbackSaved(true);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const steps = run?.steps || [];
  const idx = run?.current_step_index || 0;
  const currentStep = steps[idx];
  const isFinished = run?.status === 'resolved' || run?.status === 'unresolved';

  return (
    <GradientBackground>
      <BrandHeader
        title="Guided Troubleshooting"
        subtitle={run?.problem_title || 'Interactive Step Execution'}
        showBack
        onBack={() => navigation.goBack()}
        maxWidth={860}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <ResponsiveContainer maxWidth={860}>
          <ProgressIndicator
            currentStep={run?.status === 'resolved' ? steps.length : Math.min(idx + 1, steps.length)}
            totalSteps={steps.length}
            label={
              run?.status === 'resolved'
                ? 'Issue Resolved'
                : run?.status === 'unresolved'
                  ? 'All Steps Completed'
                  : `Step ${idx + 1} of ${steps.length}`
            }
          />

          {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}

          {!isFinished && currentStep ? (
            <TroubleshootingStepCard
              step={currentStep}
              stepIndex={idx}
              totalSteps={steps.length}
              safetyWarning={safetyWarnings[idx] || (idx === 0 ? safetyWarnings[0] : null)}
              canGoBack={idx > 0}
              loading={loading}
              onFixed={() => handleAction('fixed')}
              onNotFixed={() => handleAction('not_fixed')}
              onBack={() => handleAction('back')}
            />
          ) : (
            <GlassCard highlighted style={styles.outcomeCard}>
              <View
                style={[
                  styles.outcomeIcon,
                  {
                    backgroundColor:
                      run?.status === 'resolved' ? COLORS.emeraldSoft : COLORS.amberSoft,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={run?.status === 'resolved' ? 'check-decagram' : 'alert-circle-outline'}
                  size={34}
                  color={run?.status === 'resolved' ? COLORS.emerald : COLORS.amber}
                />
              </View>

              <Text style={styles.outcomeTitle}>
                {run?.status === 'resolved'
                  ? `Problem Resolved at Step ${run.resolved_by_step || idx + 1}!`
                  : 'Completed All Guided Steps'}
              </Text>
              <Text style={styles.outcomeSub}>
                {run?.status === 'resolved'
                  ? 'Your resolution outcome has been recorded to help measure RAG effectiveness.'
                  : 'If the issue persists, try Interactive Diagnosis or upload a screenshot in AI Chat for deeper inspection.'}
              </Text>

              <Text style={styles.fbQuestion}>
                Did this solution resolve your problem?
              </Text>

              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Optional note about what worked or failed..."
                placeholderTextColor={COLORS.textMuted}
                style={styles.noteInput}
              />

              {feedbackSaved ? (
                <View style={styles.savedPill}>
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={17}
                    color={COLORS.emerald}
                  />
                  <Text style={styles.savedText}>
                    Outcome saved in SQLite ({run?.status}).
                  </Text>
                </View>
              ) : (
                <View style={styles.fbBtns}>
                  <PremiumButton
                    title="Yes, Resolved"
                    onPress={() => handleFinalFeedback(true)}
                    loading={loading}
                    style={{ flex: 1 }}
                  />
                  <PremiumButton
                    title="Not Resolved"
                    variant="danger"
                    onPress={() => handleFinalFeedback(false)}
                    loading={loading}
                    style={{ flex: 1 }}
                  />
                </View>
              )}

              <PremiumButton
                title="Back to AI Chat"
                variant="secondary"
                onPress={() => navigation.navigate('MainTabs')}
                style={{ marginTop: 12, width: '100%' }}
              />
            </GlassCard>
          )}
        </ResponsiveContainer>
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  errText: {
    color: '#FDA4AF',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  outcomeCard: {
    padding: 24,
    alignItems: 'center',
  },
  outcomeIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  outcomeTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  outcomeSub: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  fbQuestion: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 10,
  },
  noteInput: {
    width: '100%',
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.text,
    marginBottom: 14,
  },
  fbBtns: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  savedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 7,
  },
  savedText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.emerald,
  },
});
