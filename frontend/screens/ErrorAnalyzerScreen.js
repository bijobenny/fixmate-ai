import React, { useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import ConfidenceBadge from '../components/ConfidenceBadge';
import ErrorAnalysisCard from '../components/ErrorAnalysisCard';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import PremiumButton from '../components/PremiumButton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import SolutionStepCard from '../components/SolutionStepCard';
import { useAuth } from '../context/AuthContext';
import { apiService, extractApiError } from '../services/api';
import { CATEGORIES, COLORS, RADII } from '../utils/theme';

const SAMPLE_LOGS = [
  {
    label: 'Python Traceback',
    text: "Traceback (most recent call last):\n  File 'main.py', line 3, in <module>\n    import fastapi\nModuleNotFoundError: No module named 'fastapi'",
  },
  {
    label: 'Browser DNS Error',
    text: 'This site can’t be reached. ERR_NAME_NOT_RESOLVED / DNS_PROBE_FINISHED_NXDOMAIN',
  },
  {
    label: 'Windows DLL Error',
    text: 'The code execution cannot proceed because VCRUNTIME140.dll was not found.',
  },
  {
    label: 'Printer Spooler 0x0000011b',
    text: 'Windows cannot connect to the printer. Operation failed with error 0x0000011b.',
  },
];

const THRESHOLDS = [0.15, 0.25, 0.35, 0.5];

export default function ErrorAnalyzerScreen({ navigation }) {
  const { language } = useAuth();
  const [errorText, setErrorText] = useState('');
  const [category, setCategory] = useState(null);
  const [threshold, setThreshold] = useState(0.25);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);

  const handleAnalyze = async () => {
    const clean = errorText.trim();
    if (clean.length < 3) {
      setErrorMsg('Please paste an error message, log, or traceback.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiService.analyzeErrorLog({
        error_text: clean,
        category,
        language,
        similarity_threshold: threshold,
      });
      setResult(res);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLaunchInteractiveSteps = async () => {
    const steps = result?.structured_solution?.step_by_step_solution || [];
    if (!steps.length) return;
    try {
      const run = await apiService.startTroubleshooting({
        problem_title: result.structured_solution.problem_summary || 'Error Resolution',
        category: result.category || 'general',
        steps,
      });
      navigation.navigate('TroubleshootingProgress', {
        runId: run.run_id,
        initialRun: run,
        safetyWarnings: result.structured_solution.safety_warnings || [],
      });
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  return (
    <GradientBackground>
      <BrandHeader
        title="Log & Error Code Analyzer"
        subtitle="Extract signatures, detect OS/language & retrieve RAG fixes"
        showBack
        onBack={() => navigation.goBack()}
        maxWidth={920}
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer maxWidth={920}>
          <GlassCard highlighted style={styles.inputCard}>
            <Text style={styles.label}>Sample Errors</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.samplesRow}
            >
              {SAMPLE_LOGS.map((s) => (
                <TouchableOpacity
                  key={s.label}
                  onPress={() => {
                    setErrorText(s.text);
                    setErrorMsg('');
                  }}
                  style={styles.sampleChip}
                >
                  <Text style={styles.sampleText}>{s.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Paste Traceback, Error Code, or Diagnostic Log</Text>
            <TextInput
              value={errorText}
              onChangeText={(t) => {
                setErrorText(t);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Paste Python traceback, Windows 0x... code, DNS error, or terminal output..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              style={styles.codeArea}
            />

            <Text style={styles.label}>Category Override (Optional)</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.samplesRow}
            >
              {CATEGORIES.map((c) => {
                const active = category === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setCategory(active ? null : c.id)}
                    style={[styles.catChip, active && styles.catChipActive]}
                  >
                    <Text style={[styles.catText, active && { color: '#FFFFFF' }]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.thresholdRow}>
              <Text style={styles.label}>Similarity Threshold</Text>
              <View style={styles.threshPills}>
                {THRESHOLDS.map((t) => {
                  const active = threshold === t;
                  return (
                    <TouchableOpacity
                      key={t}
                      onPress={() => setThreshold(t)}
                      style={[styles.threshPill, active && styles.threshActive]}
                    >
                      <Text style={[styles.threshText, active && { color: '#FFFFFF' }]}>
                        {t}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}

            <PremiumButton
              title={loading ? 'Analyzing Log & Searching ChromaDB...' : 'Analyze Error'}
              onPress={handleAnalyze}
              loading={loading}
              icon={<MaterialCommunityIcons name="magnify-scan" size={18} color="#FFFFFF" />}
            />
          </GlassCard>

          {result ? (
            <View style={{ marginTop: 18 }}>
              <ErrorAnalysisCard
                detectedOsOrLang={result.detected_os_or_lang}
                detectedCodes={result.detected_codes}
                category={result.category}
              />

              <ConfidenceBadge confidence={result.confidence} />

              <GlassCard style={{ marginBottom: 14 }}>
                <Text style={styles.resultHeading}>Plain-Language Explanation</Text>
                <Text style={styles.resultBody}>{result.answer_text}</Text>
              </GlassCard>

              {result.structured_solution?.step_by_step_solution?.length > 0 ? (
                <GlassCard style={{ marginBottom: 14 }}>
                  <View style={styles.stepsTop}>
                    <Text style={styles.resultHeading}>Resolution Steps</Text>
                    <TouchableOpacity
                      onPress={handleLaunchInteractiveSteps}
                      style={styles.interactiveBtn}
                    >
                      <Text style={styles.interactiveText}>Interactive Mode</Text>
                      <MaterialCommunityIcons name="play" size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                  {result.structured_solution.step_by_step_solution.map((s, idx, arr) => (
                    <SolutionStepCard
                      key={s.step}
                      step={s}
                      isLast={idx === arr.length - 1}
                    />
                  ))}
                </GlassCard>
              ) : null}
            </View>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </GradientBackground>
  );
}

const monoFont = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  inputCard: {
    padding: 18,
    gap: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  samplesRow: {
    gap: 8,
    paddingVertical: 4,
  },
  sampleChip: {
    backgroundColor: COLORS.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.3)',
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sampleText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.cyan,
  },
  codeArea: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1.2,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    padding: 13,
    minHeight: 130,
    fontFamily: monoFont,
    fontSize: 13,
    color: COLORS.text,
    textAlignVertical: 'top',
  },
  catChip: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  catChipActive: {
    backgroundColor: COLORS.violet,
    borderColor: COLORS.violet,
  },
  catText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  thresholdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 6,
    flexWrap: 'wrap',
    gap: 8,
  },
  threshPills: {
    flexDirection: 'row',
    gap: 6,
  },
  threshPill: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  threshActive: {
    backgroundColor: COLORS.violet,
    borderColor: COLORS.violet,
  },
  threshText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  errText: {
    color: '#FDA4AF',
    fontSize: 13,
    fontWeight: '600',
  },
  resultHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  resultBody: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.textSecondary,
  },
  stepsTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  interactiveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.emerald,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 5,
  },
  interactiveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  muted: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
});
