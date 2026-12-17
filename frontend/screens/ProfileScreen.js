import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import ConfirmDialog from '../components/ConfirmDialog';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import PremiumButton from '../components/PremiumButton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import ServerConfigModal from '../components/ServerConfigModal';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { apiService, extractApiError } from '../services/api';
import { COLORS, RADII } from '../utils/theme';

export default function ProfileScreen({ navigation }) {
  const { user, language, changeLanguage, logout } = useAuth();
  const [health, setHealth] = useState(null);
  const [serverUrl, setServerUrl] = useState('');
  const [ingesting, setIngesting] = useState(false);
  const [syncNotice, setSyncNotice] = useState(null);
  const [serverModal, setServerModal] = useState(false);
  const [logoutModal, setLogoutModal] = useState(false);

  const loadInfo = useCallback(async () => {
    const url = await apiService.getBaseUrl();
    setServerUrl(url);
    try {
      const h = await apiService.checkHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadInfo();
    }, [loadInfo])
  );

  const handleIngest = async () => {
    setIngesting(true);
    setSyncNotice(null);
    try {
      const res = await apiService.triggerIngest(false);
      await loadInfo();
      const s = res.stats;
      setSyncNotice({
        ok: true,
        text: `Synced! Scanned ${s.files_scanned} PDFs • Newly ingested: ${s.files_ingested} • Duplicates skipped: ${s.files_skipped_duplicate} • New chunks: ${s.chunks_stored}`,
      });
    } catch (err) {
      setSyncNotice({
        ok: false,
        text: extractApiError(err),
      });
    } finally {
      setIngesting(false);
    }
  };

  const confirmLogout = async () => {
    setLogoutModal(false);
    await logout();
    navigation.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

  const initials = (user?.full_name || 'FM')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <GradientBackground>
      <BrandHeader
        title="Profile & Workspace"
        subtitle="Language, Knowledge Base Sync & Server"
        maxWidth={860}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveContainer maxWidth={860}>
          {/* User Identity Card */}
          <GlassCard highlighted style={styles.userCard}>
            <View style={styles.userRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>{user?.full_name || 'Guest User'}</Text>
                <Text style={styles.userEmail}>{user?.email || 'Not signed in'}</Text>
                <View style={styles.roleBadge}>
                  <MaterialCommunityIcons
                    name="shield-check-outline"
                    size={13}
                    color={COLORS.emerald}
                  />
                  <Text style={styles.roleText}>
                    {user?.role === 'admin' ? 'Administrator' : 'Authenticated Member'}
                  </Text>
                </View>
              </View>
            </View>
          </GlassCard>

          {user?.role === 'admin' ? (
            <>
              <Text style={styles.sectionLabel}>Admin & Research Suite</Text>
              <GlassCard noPadding style={styles.groupCard}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('KnowledgeBase')}
                  style={[styles.rowItem, styles.rowDivider]}
                  activeOpacity={0.8}
                >
                  <View style={styles.rowLeft}>
                    <View style={[styles.rowIcon, { backgroundColor: COLORS.cyanSoft }]}>
                      <MaterialCommunityIcons name="file-pdf-box" size={18} color={COLORS.cyan} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>Knowledge Base Manager</Text>
                      <Text style={styles.rowSub}>Upload, replace, or delete PDFs & vectors</Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={COLORS.textMuted} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => navigation.navigate('AnalyticsDashboard')}
                  style={[styles.rowItem, styles.rowDivider]}
                  activeOpacity={0.8}
                >
                  <View style={styles.rowLeft}>
                    <View style={[styles.rowIcon, { backgroundColor: COLORS.violetSoft }]}>
                      <MaterialCommunityIcons name="chart-bar" size={18} color={COLORS.violet} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>Admin Analytics Dashboard</Text>
                      <Text style={styles.rowSub}>Real SQLite usage, resolution & feedback stats</Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={COLORS.textMuted} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => navigation.navigate('Evaluation')}
                  style={styles.rowItem}
                  activeOpacity={0.8}
                >
                  <View style={styles.rowLeft}>
                    <View style={[styles.rowIcon, { backgroundColor: COLORS.emeraldSoft }]}>
                      <MaterialCommunityIcons name="flask-outline" size={18} color={COLORS.emerald} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>RAG Research Evaluation</Text>
                      <Text style={styles.rowSub}>Precision@K, Recall@K, MRR & baseline comparison</Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={COLORS.textMuted} />
                </TouchableOpacity>
              </GlassCard>
            </>
          ) : null}

          {/* Response Language */}
          <Text style={styles.sectionLabel}>Response Language</Text>
          <GlassCard noPadding style={styles.groupCard}>
            {[
              { code: 'en', label: 'English', native: 'English (Standard)' },
              { code: 'ml', label: 'Malayalam', native: 'മലയാളം (Malayalam Script)' },
            ].map((opt, idx) => {
              const selected = language === opt.code;
              return (
                <TouchableOpacity
                  key={opt.code}
                  onPress={() => changeLanguage(opt.code)}
                  activeOpacity={0.8}
                  style={[
                    styles.rowItem,
                    idx === 0 && styles.rowDivider,
                  ]}
                >
                  <View style={styles.rowLeft}>
                    <View
                      style={[
                        styles.rowIcon,
                        { backgroundColor: selected ? COLORS.violetSoft : COLORS.bgSurface },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="translate"
                        size={18}
                        color={selected ? COLORS.violet : COLORS.textMuted}
                      />
                    </View>
                    <View>
                      <Text style={styles.rowTitle}>{opt.label}</Text>
                      <Text style={styles.rowSub}>{opt.native}</Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons
                    name={selected ? 'check-circle' : 'circle-outline'}
                    size={22}
                    color={selected ? COLORS.violet : COLORS.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </GlassCard>

          {/* RAG & Knowledge Base Synchronization */}
          <Text style={styles.sectionLabel}>RAG & Knowledge Base</Text>
          <View style={{ marginBottom: 12 }}>
            <StatusBadge
              online={Boolean(health)}
              chunks={health?.chroma_chunks ?? 0}
              serverUrl={serverUrl}
              onPress={() => setServerModal(true)}
            />
          </View>

          <GlassCard style={styles.syncCard}>
            <View style={styles.syncHeader}>
              <View style={[styles.rowIcon, { backgroundColor: COLORS.cyanSoft }]}>
                <MaterialCommunityIcons
                  name="database-sync-outline"
                  size={20}
                  color={COLORS.cyan}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>Knowledge Base Synchronization</Text>
                <Text style={styles.rowSub}>
                  {health
                    ? `Embedding: ${health.embedding_model} • Gemini: ${
                        health.gemini_configured ? 'Configured' : 'Key Missing'
                      }`
                    : 'Connect to FastAPI to inspect vector database status'}
                </Text>
              </View>
            </View>

            {syncNotice ? (
              <View
                style={[
                  styles.syncBanner,
                  {
                    backgroundColor: syncNotice.ok
                      ? COLORS.emeraldSoft
                      : COLORS.roseSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.syncBannerText,
                    { color: syncNotice.ok ? COLORS.emerald : '#FDA4AF' },
                  ]}
                >
                  {syncNotice.text}
                </Text>
              </View>
            ) : null}

            <PremiumButton
              title={ingesting ? 'Syncing Knowledge Base...' : 'Sync Knowledge Base'}
              onPress={handleIngest}
              loading={ingesting}
              variant="secondary"
              icon={
                <MaterialCommunityIcons
                  name="file-sync-outline"
                  size={18}
                  color={COLORS.cyan}
                />
              }
            />
          </GlassCard>

          {/* Server Configuration */}
          <Text style={styles.sectionLabel}>Connection & Application</Text>
          <GlassCard noPadding style={styles.groupCard}>
            <TouchableOpacity
              onPress={() => setServerModal(true)}
              style={[styles.rowItem, styles.rowDivider]}
              activeOpacity={0.8}
            >
              <View style={styles.rowLeft}>
                <View style={[styles.rowIcon, { backgroundColor: COLORS.blueSoft }]}>
                  <MaterialCommunityIcons
                    name="server-network"
                    size={18}
                    color={COLORS.blue}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>FastAPI Server URL</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {serverUrl}
                  </Text>
                </View>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color={COLORS.textMuted}
              />
            </TouchableOpacity>

            <View style={styles.rowItem}>
              <View style={styles.rowLeft}>
                <View style={[styles.rowIcon, { backgroundColor: COLORS.bgSurface }]}>
                  <MaterialCommunityIcons
                    name="information-outline"
                    size={18}
                    color={COLORS.textSecondary}
                  />
                </View>
                <View>
                  <Text style={styles.rowTitle}>FixMate AI Version</Text>
                  <Text style={styles.rowSub}>v1.0.0 • Expo SDK 58 + FastAPI RAG</Text>
                </View>
              </View>
            </View>
          </GlassCard>

          <PremiumButton
            title="Logout"
            variant="danger"
            onPress={() => setLogoutModal(true)}
            icon={<MaterialCommunityIcons name="logout" size={18} color={COLORS.rose} />}
          />
        </ResponsiveContainer>
      </ScrollView>

      <ServerConfigModal
        visible={serverModal}
        onClose={() => setServerModal(false)}
        onSaved={(url, h) => {
          setServerUrl(url);
          setHealth(h);
        }}
      />

      <ConfirmDialog
        visible={logoutModal}
        title="Sign Out"
        message="Are you sure you want to log out of your FixMate AI account?"
        confirmLabel="Logout"
        destructive
        onCancel={() => setLogoutModal(false)}
        onConfirm={confirmLogout}
      />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 38,
  },
  userCard: {
    marginBottom: 22,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: COLORS.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  userEmail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    gap: 5,
    marginTop: 8,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emerald,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    marginBottom: 20,
    overflow: 'hidden',
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    gap: 12,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  rowSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  syncCard: {
    marginBottom: 20,
    gap: 14,
  },
  syncHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  syncBanner: {
    borderRadius: RADII.md,
    padding: 11,
  },
  syncBannerText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },
});
