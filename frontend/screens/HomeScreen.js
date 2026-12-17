import React, { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandLogo from '../components/BrandLogo';
import CategoryCard from '../components/CategoryCard';
import FixBotMascot from '../components/FixBotMascot';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import LoadingSkeleton from '../components/LoadingSkeleton';
import ProblemSearchBar from '../components/ProblemSearchBar';
import ResponsiveContainer from '../components/ResponsiveContainer';
import ServerConfigModal from '../components/ServerConfigModal';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { apiService } from '../services/api';
import { CATEGORIES, COLORS, EXAMPLE_QUERIES, RADII } from '../utils/theme';

function formatRelativeTime(iso) {
  if (!iso) return '';
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z';
  const diffMs = Date.now() - new Date(normalized).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Recently';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(normalized).toLocaleDateString();
}

export default function HomeScreen({ navigation }) {
  const { user, language } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 760;

  const [problemInput, setProblemInput] = useState('');
  const [recentHistory, setRecentHistory] = useState([]);
  const [health, setHealth] = useState(null);
  const [serverUrl, setServerUrl] = useState('');
  const [loadingDash, setLoadingDash] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [serverModal, setServerModal] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const url = await apiService.getBaseUrl();
      setServerUrl(url);
      const [healthRes, historyRes] = await Promise.all([
        apiService.checkHealth(),
        apiService.listHistory(),
      ]);
      setHealth(healthRes);
      setRecentHistory((historyRes?.conversations || []).slice(0, 4));
    } catch {
      setHealth(null);
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboard();
    setRefreshing(false);
  };

  const handleStartTroubleshooting = (customQuery, customCategory = null) => {
    const q = (customQuery ?? problemInput).trim();
    if (!q) {
      navigation.navigate('Chat', { category: customCategory });
      return;
    }
    setProblemInput('');
    navigation.navigate('Chat', {
      initialQuery: q,
      category: customCategory,
    });
  };

  const firstName = user?.full_name?.split(' ')[0] || 'there';
  const initials = (user?.full_name || 'FM')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <GradientBackground>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.cyan}
            />
          }
        >
          <ResponsiveContainer maxWidth={1040}>
            {/* Top Header */}
            <View style={styles.headerRow}>
              <View style={styles.brandGroup}>
                <BrandLogo size={40} />
                <View>
                  <Text style={styles.brandName}>FixMate AI</Text>
                  <Text style={styles.greeting}>
                    {language === 'ml'
                      ? `നമസ്കാരം, ${firstName}`
                      : `Hello, ${firstName}`}
                  </Text>
                </View>
              </View>

              <View style={styles.headerRight}>
                <StatusBadge
                  compact
                  online={Boolean(health)}
                  chunks={health?.chroma_chunks ?? 0}
                  onPress={() => setServerModal(true)}
                />
                <TouchableOpacity
                  onPress={() => navigation.navigate('Profile')}
                  activeOpacity={0.82}
                  style={styles.avatarBtn}
                >
                  <Text style={styles.avatarText}>{initials}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Hero Card */}
            <LinearGradient
              colors={['rgba(124, 92, 255, 0.20)', 'rgba(59, 130, 246, 0.12)', 'rgba(17, 26, 46, 0.88)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <View style={styles.heroHeaderRow}>
                <View style={{ flex: 1 }}>
                  <View style={styles.heroTopPill}>
                    <MaterialCommunityIcons name="creation" size={14} color={COLORS.cyan} />
                    <Text style={styles.heroPillText}>
                      FixBot Tech Garage • RAG + Gemini
                    </Text>
                  </View>

                  <Text style={[styles.heroTitle, isWide && { fontSize: 30, lineHeight: 38 }]}>
                    {language === 'ml'
                      ? 'ഇന്ന് എന്ത് സാങ്കേതിക പ്രശ്നമാണ് പരിഹരിക്കേണ്ടത്?'
                      : 'What can I help you fix today?'}
                  </Text>
                  <Text style={styles.heroSubtitle}>
                    {language === 'ml'
                      ? 'നിങ്ങളുടെ സാങ്കേതിക സഹായി — വ്യക്തമായ ഘട്ടം ഘട്ടമായുള്ള പരിഹാരങ്ങൾ.'
                      : 'Your intelligent technical support assistant.'}
                  </Text>
                </View>
                <FixBotMascot size={74} />
              </View>

              <ProblemSearchBar
                value={problemInput}
                onChangeText={setProblemInput}
                onSubmit={() => handleStartTroubleshooting()}
                placeholder="Describe your technical problem..."
                buttonLabel="Start Troubleshooting"
              />

              <View style={styles.heroActions}>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('Diagnosis', {
                      initialProblem: problemInput.trim() || '',
                    })
                  }
                  activeOpacity={0.82}
                  style={styles.heroActionBtn}
                >
                  <MaterialCommunityIcons name="stethoscope" size={16} color={COLORS.cyan} />
                  <Text style={styles.heroActionText}>Interactive Diagnosis</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('DeviceInfo', {
                      pendingQuestion: problemInput.trim() || '',
                    })
                  }
                  activeOpacity={0.82}
                  style={styles.heroActionBtn}
                >
                  <MaterialCommunityIcons name="laptop" size={16} color={COLORS.emerald} />
                  <Text style={styles.heroActionText}>Device Diagnosis</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('ErrorAnalyzer')}
                  activeOpacity={0.82}
                  style={styles.heroActionBtn}
                >
                  <MaterialCommunityIcons name="bug-outline" size={16} color={COLORS.amber} />
                  <Text style={styles.heroActionText}>Error & Log Analyzer</Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>

            {/* Compact RAG System Status Card */}
            <View style={{ marginTop: 14 }}>
              <StatusBadge
                online={Boolean(health)}
                chunks={health?.chroma_chunks ?? 0}
                serverUrl={serverUrl}
                onPress={() => setServerModal(true)}
              />
            </View>

            {user?.role === 'admin' ? (
              <View style={styles.adminStrip}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('KnowledgeBase')}
                  style={styles.adminChip}
                >
                  <MaterialCommunityIcons name="file-pdf-box" size={15} color={COLORS.cyan} />
                  <Text style={styles.adminChipText}>Knowledge Base</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('AnalyticsDashboard')}
                  style={styles.adminChip}
                >
                  <MaterialCommunityIcons name="chart-bar" size={15} color={COLORS.violet} />
                  <Text style={styles.adminChipText}>Analytics</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Evaluation')}
                  style={styles.adminChip}
                >
                  <MaterialCommunityIcons name="flask-outline" size={15} color={COLORS.emerald} />
                  <Text style={styles.adminChipText}>RAG Evaluation</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Quick Examples */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Quick Examples</Text>
              <Text style={styles.sectionHint}>Tap to diagnose</Text>
            </View>
            <View style={styles.examplesRow}>
              {EXAMPLE_QUERIES.map((ex) => (
                <TouchableOpacity
                  key={ex.text}
                  onPress={() => handleStartTroubleshooting(ex.text, ex.category)}
                  activeOpacity={0.8}
                  style={styles.exampleChip}
                >
                  <MaterialCommunityIcons
                    name="lightning-bolt"
                    size={15}
                    color={COLORS.cyan}
                  />
                  <Text style={styles.exampleText}>{ex.text}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Technical Categories */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Technical Categories</Text>
              <Text style={styles.sectionHint}>6 specialized domains</Text>
            </View>
            <View style={styles.grid}>
              {CATEGORIES.map((cat) => (
                <View
                  key={cat.id}
                  style={[
                    styles.gridItem,
                    isWide ? styles.gridItemDesktop : styles.gridItemMobile,
                  ]}
                >
                  <CategoryCard
                    category={cat}
                    onPress={() => navigation.navigate('Chat', { category: cat.id })}
                  />
                </View>
              ))}
            </View>

            {/* Recent Activity */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Activity</Text>
              <TouchableOpacity onPress={() => navigation.navigate('History')}>
                <Text style={styles.seeAll}>View all</Text>
              </TouchableOpacity>
            </View>

            {loadingDash ? (
              <LoadingSkeleton count={2} />
            ) : recentHistory.length === 0 ? (
              <GlassCard>
                <View style={styles.emptyRecent}>
                  <MaterialCommunityIcons
                    name="message-processing-outline"
                    size={22}
                    color={COLORS.violet}
                  />
                  <Text style={styles.emptyRecentText}>
                    No conversations yet. Describe an issue above or pick a category to start your first RAG troubleshooting session.
                  </Text>
                </View>
              </GlassCard>
            ) : (
              <View style={{ gap: 10 }}>
                {recentHistory.map((item) => (
                  <TouchableOpacity
                    key={item.conversation_id}
                    activeOpacity={0.82}
                    onPress={() =>
                      navigation.navigate('Chat', {
                        conversationId: item.conversation_id,
                        category: item.category,
                      })
                    }
                    style={styles.recentCard}
                  >
                    <View style={styles.recentIcon}>
                      <MaterialCommunityIcons
                        name="chat-processing-outline"
                        size={19}
                        color={COLORS.cyan}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.recentTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <View style={styles.recentMetaRow}>
                        <View style={styles.catBadge}>
                          <Text style={styles.catBadgeText}>
                            {(item.category || 'general').toUpperCase()}
                          </Text>
                        </View>
                        <Text style={styles.recentTime}>
                          {formatRelativeTime(item.updated_at)} • {item.message_count} msgs
                        </Text>
                      </View>
                    </View>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={20}
                      color={COLORS.textMuted}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ResponsiveContainer>
        </ScrollView>
      </SafeAreaView>

      <ServerConfigModal
        visible={serverModal}
        onClose={() => setServerModal(false)}
        onSaved={(url, h) => {
          setServerUrl(url);
          setHealth(h);
        }}
      />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 10,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  brandName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  greeting: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: COLORS.violetSoft,
    borderWidth: 1,
    borderColor: 'rgba(124, 92, 255, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '800',
  },
  heroCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 18,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroTopPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(34, 211, 238, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.25)',
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 6,
    marginBottom: 12,
  },
  heroPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.cyan,
    letterSpacing: 0.4,
  },
  heroTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: COLORS.text,
    lineHeight: 32,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  heroActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 17, 32, 0.72)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
    gap: 7,
  },
  heroActionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  adminStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  adminChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  adminChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  sectionHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  seeAll: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.cyan,
  },
  examplesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  exampleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 7,
  },
  exampleText: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '500',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -5,
  },
  gridItem: {
    paddingHorizontal: 5,
    marginBottom: 10,
  },
  gridItemMobile: {
    width: '50%',
  },
  gridItemDesktop: {
    width: '33.3333%',
  },
  emptyRecent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyRecentText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 12,
  },
  recentIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 5,
  },
  recentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catBadge: {
    backgroundColor: COLORS.violetSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#C4B5FD',
  },
  recentTime: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
});
