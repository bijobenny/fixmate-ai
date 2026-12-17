import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AnalyticsChart from '../components/AnalyticsChart';
import BrandHeader from '../components/BrandHeader';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import LoadingSkeleton from '../components/LoadingSkeleton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { apiService, extractApiError } from '../services/api';
import { COLORS, RADII } from '../utils/theme';

function MetricTile({ icon, color, bg, label, value }) {
  return (
    <View style={styles.metricTile}>
      <View style={[styles.metricIcon, { backgroundColor: bg }]}>
        <MaterialCommunityIcons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export default function AnalyticsDashboardScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadAnalytics = useCallback(async () => {
    setErrorMsg('');
    try {
      const res = await apiService.getAnalyticsOverview();
      setData(res);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAnalytics();
    }, [loadAnalytics])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAnalytics();
    setRefreshing(false);
  };

  return (
    <GradientBackground>
      <BrandHeader
        title="Admin Analytics Dashboard"
        subtitle="Live SQLite & ChromaDB telemetry"
        showBack
        onBack={() => navigation.goBack()}
        maxWidth={980}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.cyan}
          />
        }
      >
        <ResponsiveContainer maxWidth={980}>
          {loading ? (
            <LoadingSkeleton count={4} />
          ) : errorMsg ? (
            <GlassCard>
              <Text style={styles.errText}>{errorMsg}</Text>
            </GlassCard>
          ) : data ? (
            <>
              <View style={styles.grid}>
                <MetricTile
                  icon="account-group-outline"
                  color={COLORS.violet}
                  bg={COLORS.violetSoft}
                  label="Registered Users"
                  value={data.total_users}
                />
                <MetricTile
                  icon="message-flash-outline"
                  color={COLORS.cyan}
                  bg={COLORS.cyanSoft}
                  label="Total Requests"
                  value={data.total_troubleshooting_requests}
                />
                <MetricTile
                  icon="file-document-multiple-outline"
                  color={COLORS.emerald}
                  bg={COLORS.emeraldSoft}
                  label="KB PDFs"
                  value={data.knowledge_base_documents}
                />
                <MetricTile
                  icon="vector-polygon"
                  color={COLORS.blue}
                  bg={COLORS.blueSoft}
                  label="Chroma Vectors"
                  value={data.chroma_chunks}
                />
              </View>

              <AnalyticsChart
                title="Category-Wise Issue Distribution"
                barColor={COLORS.violet}
                items={(data.category_distribution || []).map((c) => ({
                  label: (c.category || 'general').toUpperCase(),
                  value: c.count,
                }))}
              />

              <AnalyticsChart
                title="Resolved vs Unresolved Troubleshooting"
                items={[
                  {
                    label: 'Resolved',
                    value: data.resolution_stats?.resolved || 0,
                    color: COLORS.emerald,
                  },
                  {
                    label: 'In Progress',
                    value: data.resolution_stats?.in_progress || 0,
                    color: COLORS.cyan,
                  },
                  {
                    label: 'Unresolved',
                    value: data.resolution_stats?.unresolved || 0,
                    color: COLORS.amber,
                  },
                ]}
              />

              <AnalyticsChart
                title="User Feedback Statistics"
                items={[
                  {
                    label: 'Helpful (Thumbs Up)',
                    value: data.feedback_stats?.helpful || 0,
                    color: COLORS.emerald,
                  },
                  {
                    label: 'Not Helpful (Thumbs Down)',
                    value: data.feedback_stats?.not_helpful || 0,
                    color: COLORS.rose,
                  },
                ]}
              />

              <AnalyticsChart
                title="Most Frequently Retrieved Documents"
                barColor={COLORS.cyan}
                items={(data.top_retrieved_documents || []).map((d) => ({
                  label: d.document_name,
                  value: d.retrieval_count,
                }))}
                emptyText="No RAG document citations recorded yet."
              />

              <GlassCard>
                <Text style={styles.sectionTitle}>Most Common Technical Issues</Text>
                {(data.common_issues || []).length === 0 ? (
                  <Text style={styles.muted}>No conversations recorded yet.</Text>
                ) : (
                  data.common_issues.map((issue, idx) => (
                    <View key={idx} style={styles.issueRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.issueTitle} numberOfLines={1}>
                          {issue.title}
                        </Text>
                        <Text style={styles.issueCat}>
                          {(issue.category || 'general').toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.countPill}>
                        <Text style={styles.countText}>{issue.count}x</Text>
                      </View>
                    </View>
                  ))
                )}
              </GlassCard>
            </>
          ) : null}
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
    fontSize: 13.5,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  metricTile: {
    width: '48.2%',
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    padding: 15,
  },
  metricIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
  },
  metricLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 10,
  },
  muted: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  issueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 10,
  },
  issueTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.text,
  },
  issueCat: {
    fontSize: 11,
    color: COLORS.cyan,
    fontWeight: '700',
    marginTop: 2,
  },
  countPill: {
    backgroundColor: COLORS.violetSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DDD6FE',
  },
});
