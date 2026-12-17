import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import LoadingSkeleton from '../components/LoadingSkeleton';
import PremiumButton from '../components/PremiumButton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { apiService, extractApiError } from '../services/api';
import { COLORS, RADII } from '../utils/theme';

export default function EvaluationScreen({ navigation }) {
  const [dataset, setDataset] = useState([]);
  const [methodology, setMethodology] = useState('');
  const [runs, setRuns] = useState([]);
  const [latestRun, setLatestRun] = useState(null);
  const [includeLiveGemini, setIncludeLiveGemini] = useState(false);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = useCallback(async () => {
    setErrorMsg('');
    try {
      const [ds, hist] = await Promise.all([
        apiService.getEvaluationDataset(),
        apiService.listEvaluationHistory(),
      ]);
      setDataset(ds.dataset || []);
      setMethodology(ds.methodology_note || '');
      const histRuns = hist.runs || [];
      setRuns(histRuns);
      if (histRuns.length > 0) setLatestRun(histRuns[0]);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleRunEval = async () => {
    setRunning(true);
    setErrorMsg('');
    try {
      const res = await apiService.runEvaluation({
        run_name: includeLiveGemini
          ? 'Live Mode A (Basic) vs Mode B (RAG)'
          : 'Deterministic Retrieval Benchmark (K=4)',
        top_k: 4,
        similarity_threshold: 0.25,
        include_live_gemini: includeLiveGemini,
      });
      setLatestRun(res);
      setRuns((prev) => [res, ...prev]);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setRunning(false);
    }
  };

  return (
    <GradientBackground>
      <BrandHeader
        title="RAG Research Evaluation"
        subtitle="Precision@K, Recall@K, MRR & Baseline Comparison"
        showBack
        onBack={() => navigation.goBack()}
        maxWidth={980}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <ResponsiveContainer maxWidth={980}>
          {loading ? (
            <LoadingSkeleton count={3} />
          ) : (
            <>
              <GlassCard highlighted style={styles.controlCard}>
                <Text style={styles.title}>Reproducible Benchmark Runner</Text>
                <Text style={styles.sub}>
                  Evaluates {dataset.length} curated queries against verified expected PDF sources in ChromaDB.
                </Text>

                {methodology ? (
                  <View style={styles.methodBox}>
                    <Text style={styles.methodText}>{methodology}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  onPress={() => setIncludeLiveGemini((v) => !v)}
                  style={styles.toggleRow}
                >
                  <MaterialCommunityIcons
                    name={includeLiveGemini ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={19}
                    color={includeLiveGemini ? COLORS.violet : COLORS.textMuted}
                  />
                  <Text style={styles.toggleText}>
                    Also call live Gemini API for Mode A (Basic) vs Mode B (RAG) latency & answer comparison
                  </Text>
                </TouchableOpacity>

                {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}

                <PremiumButton
                  title={running ? 'Running Evaluation...' : 'Run Evaluation Benchmark'}
                  onPress={handleRunEval}
                  loading={running}
                  icon={<MaterialCommunityIcons name="flask-outline" size={18} color="#FFFFFF" />}
                />
              </GlassCard>

              {latestRun ? (
                <GlassCard style={styles.metricsCard}>
                  <Text style={styles.sectionTitle}>
                    Latest Run: {latestRun.run_name}
                  </Text>
                  <View style={styles.kpiRow}>
                    <View style={styles.kpiBox}>
                      <Text style={styles.kpiVal}>
                        {Math.round(latestRun.avg_precision_at_k * 100)}%
                      </Text>
                      <Text style={styles.kpiLbl}>Precision@{latestRun.top_k}</Text>
                    </View>
                    <View style={styles.kpiBox}>
                      <Text style={styles.kpiVal}>
                        {Math.round(latestRun.avg_recall_at_k * 100)}%
                      </Text>
                      <Text style={styles.kpiLbl}>Recall@{latestRun.top_k}</Text>
                    </View>
                    <View style={styles.kpiBox}>
                      <Text style={styles.kpiVal}>{latestRun.avg_mrr}</Text>
                      <Text style={styles.kpiLbl}>Mean MRR</Text>
                    </View>
                    <View style={styles.kpiBox}>
                      <Text style={styles.kpiVal}>{latestRun.avg_rag_latency_ms}ms</Text>
                      <Text style={styles.kpiLbl}>Avg RAG Latency</Text>
                    </View>
                  </View>

                  <Text style={styles.subTitle}>Per-Query Results</Text>
                  {(latestRun.results || []).map((r) => (
                    <View key={r.id} style={styles.caseRow}>
                      <Text style={styles.caseQ}>{r.question}</Text>
                      <Text style={styles.caseMeta}>
                        Expected: {r.expected_documents.join(', ')}
                      </Text>
                      <Text style={styles.caseMeta}>
                        Retrieved: {r.retrieved_documents.join(', ') || 'None'} • Top sim:{' '}
                        {r.top_similarity} • P@K: {r.precision_at_k} • R@K: {r.recall_at_k} • MRR:{' '}
                        {r.reciprocal_rank}
                      </Text>
                    </View>
                  ))}
                </GlassCard>
              ) : null}

              <GlassCard>
                <Text style={styles.sectionTitle}>
                  Past Evaluation Runs ({runs.length})
                </Text>
                {runs.length === 0 ? (
                  <Text style={styles.muted}>No benchmark runs saved yet.</Text>
                ) : (
                  runs.map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      onPress={() => setLatestRun(r)}
                      style={styles.histRow}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.histTitle}>{r.run_name}</Text>
                        <Text style={styles.histSub}>
                          Recall: {Math.round(r.avg_recall_at_k * 100)}% • MRR: {r.avg_mrr} •{' '}
                          {r.created_at}
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={18}
                        color={COLORS.textMuted}
                      />
                    </TouchableOpacity>
                  ))
                )}
              </GlassCard>
            </>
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
  controlCard: {
    padding: 18,
    gap: 12,
    marginBottom: 16,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  sub: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  methodBox: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 11,
  },
  methodText: {
    fontSize: 12,
    lineHeight: 17.5,
    color: COLORS.textMuted,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  toggleText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  errText: {
    color: '#FDA4AF',
    fontSize: 13,
    fontWeight: '600',
  },
  metricsCard: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiBox: {
    width: '48%',
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 12,
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.cyan,
  },
  kpiLbl: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    fontWeight: '600',
  },
  subTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  caseRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 10,
    gap: 4,
  },
  caseQ: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  caseMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  muted: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 11,
  },
  histTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  histSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});
