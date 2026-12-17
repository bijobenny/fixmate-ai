import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import DiagnosticQuestionCard from '../components/DiagnosticQuestionCard';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import PremiumButton from '../components/PremiumButton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import TypingIndicator from '../components/TypingIndicator';
import { useAuth } from '../context/AuthContext';
import { apiService, extractApiError } from '../services/api';
import { COLORS, RADII } from '../utils/theme';

export default function DiagnosisScreen({ route, navigation }) {
  const { language } = useAuth();
  const initialProblem = route.params?.initialProblem || '';
  const initialCategory = route.params?.category || null;

  const [problemInput, setProblemInput] = useState(initialProblem);
  const [session, setSession] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const startSession = async (problemToUse) => {
    const clean = (problemToUse ?? problemInput).trim();
    if (clean.length < 3) {
      setErrorMsg('Please describe your technical problem first.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiService.startDiagnosis({
        problem: clean,
        category: initialCategory,
        language,
      });
      setSession(res);
      if (res.final_solution) {
        navigateToSolution(res.final_solution);
      }
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialProblem) {
      startSession(initialProblem);
    }
  }, []);

  const navigateToSolution = (chatRes) => {
    navigation.replace('Solution', {
      messageId: chatRes.message_id,
      conversationId: chatRes.conversation_id,
      problemTitle: chatRes.question,
      category: chatRes.category,
      answerText: chatRes.answer_text,
      structuredSolution: chatRes.structured_solution,
      sources: chatRes.sources || [],
      confidence: chatRes.confidence || null,
    });
  };

  const handleSubmitAnswer = async (ans) => {
    const cleanAns = (ans ?? answerText).trim();
    if (!cleanAns || !session) return;
    setAnswerText('');
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiService.answerDiagnosis({
        session_id: session.session_id,
        answer: cleanAns,
      });
      setSession(res);
      if (res.final_solution) {
        navigateToSolution(res.final_solution);
      }
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    if (!session) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiService.skipDiagnosis({ session_id: session.session_id });
      if (res.final_solution) {
        navigateToSolution(res.final_solution);
      }
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <GradientBackground>
      <BrandHeader
        title="Interactive Diagnosis"
        subtitle="Guided triage before RAG solution lookup"
        showBack
        onBack={() => navigation.goBack()}
        maxWidth={860}
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer maxWidth={860}>
          {!session ? (
            <GlassCard highlighted style={styles.startCard}>
              <View style={styles.iconRow}>
                <View style={styles.iconBox}>
                  <MaterialCommunityIcons name="stethoscope" size={22} color={COLORS.cyan} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>Describe Your Symptom</Text>
                  <Text style={styles.subtitle}>
                    FixMate AI will ask targeted follow-up questions one at a time to narrow down the root cause.
                  </Text>
                </View>
              </View>

              <TextInput
                value={problemInput}
                onChangeText={setProblemInput}
                placeholder="e.g., My Wi-Fi keeps dropping or is not working..."
                placeholderTextColor={COLORS.textMuted}
                multiline
                style={styles.textArea}
              />

              {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}

              <PremiumButton
                title={loading ? 'Starting Diagnosis...' : 'Begin Interactive Diagnosis'}
                onPress={() => startSession()}
                loading={loading}
              />
            </GlassCard>
          ) : (
            <View style={{ gap: 14 }}>
              {/* Summary of initial symptom */}
              <GlassCard>
                <Text style={styles.kicker}>REPORTED SYMPTOM</Text>
                <Text style={styles.symptomText}>
                  {problemInput || initialProblem}
                </Text>
              </GlassCard>

              {/* Prior Q&A Trail */}
              {session.answers?.map((item, idx) => (
                <View key={idx} style={styles.qaItem}>
                  <Text style={styles.qaQ}>Q{idx + 1}: {item.question}</Text>
                  <Text style={styles.qaA}>Answer: {item.answer}</Text>
                </View>
              ))}

              {loading ? (
                <TypingIndicator label="Analyzing your answer & narrowing down root causes..." />
              ) : session.next_question ? (
                <DiagnosticQuestionCard
                  questionNumber={session.question_number}
                  question={session.next_question}
                  quickReplies={session.suggested_quick_replies}
                  answerText={answerText}
                  onChangeAnswer={setAnswerText}
                  onSubmitAnswer={handleSubmitAnswer}
                  onSkip={handleSkip}
                  loading={loading}
                />
              ) : null}

              {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}
            </View>
          )}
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
  startCard: {
    padding: 20,
    gap: 14,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: COLORS.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  textArea: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1.2,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    padding: 14,
    minHeight: 105,
    fontSize: 14.5,
    color: COLORS.text,
    textAlignVertical: 'top',
  },
  kicker: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.cyan,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  symptomText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  qaItem: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 13,
    gap: 4,
  },
  qaQ: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  qaA: {
    fontSize: 14,
    color: COLORS.emerald,
    fontWeight: '700',
  },
  errText: {
    color: '#FDA4AF',
    fontSize: 13,
    fontWeight: '600',
  },
});
