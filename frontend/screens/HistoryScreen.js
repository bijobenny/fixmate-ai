import React, { useCallback, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import GradientBackground from '../components/GradientBackground';
import LoadingSkeleton from '../components/LoadingSkeleton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { apiService, extractApiError } from '../services/api';
import { CATEGORIES, COLORS, RADII } from '../utils/theme';

function formatDate(iso) {
  if (!iso) return '';
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function HistoryScreen({ navigation }) {
  const [conversations, setConversations] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadHistory = useCallback(async () => {
    setErrorMsg('');
    try {
      const data = await apiService.listHistory();
      setConversations(data?.conversations || []);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const convId = deleteTarget.conversation_id;
    setDeleteTarget(null);
    try {
      await apiService.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.conversation_id !== convId));
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  const filtered = conversations.filter((c) => {
    if (categoryFilter !== 'all' && c.category !== categoryFilter) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (c.title || '').toLowerCase().includes(q) ||
      (c.category || '').toLowerCase().includes(q) ||
      (c.last_question || '').toLowerCase().includes(q) ||
      (c.last_answer || '').toLowerCase().includes(q)
    );
  });

  return (
    <GradientBackground>
      <BrandHeader
        title="Troubleshooting History"
        subtitle={`${conversations.length} saved SQLite session${
          conversations.length === 1 ? '' : 's'
        }`}
        maxWidth={960}
      />

      <View style={styles.controlsWrap}>
        <ResponsiveContainer maxWidth={960}>
          <View style={styles.searchBox}>
            <MaterialCommunityIcons name="magnify" size={19} color={COLORS.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search past questions, answers, or topics..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
            />
            {search ? (
              <TouchableOpacity onPress={() => setSearch('')}>
                <MaterialCommunityIcons
                  name="close-circle"
                  size={18}
                  color={COLORS.textMuted}
                />
              </TouchableOpacity>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {[{ id: 'all', label: 'All' }, ...CATEGORIES].map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => setCategoryFilter(cat.id)}
                  activeOpacity={0.8}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text
                    style={[styles.filterText, active && { color: '#FFFFFF' }]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </ResponsiveContainer>
      </View>

      {errorMsg ? (
        <ResponsiveContainer maxWidth={960}>
          <View style={styles.errorBox}>
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={17}
              color={COLORS.rose}
            />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        </ResponsiveContainer>
      ) : null}

      <FlatList
        data={loading ? [] : filtered}
        keyExtractor={(item) => item.conversation_id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.cyan}
          />
        }
        ListEmptyComponent={
          <ResponsiveContainer maxWidth={960}>
            {loading ? (
              <LoadingSkeleton count={4} />
            ) : (
              <EmptyState
                title={search || categoryFilter !== 'all' ? 'No Matching Sessions' : 'No History Yet'}
                description={
                  search || categoryFilter !== 'all'
                    ? 'Try clearing your search query or switching the category filter.'
                    : 'Start a troubleshooting chat to save grounded AI solutions and source references here.'
                }
                actionLabel={
                  search || categoryFilter !== 'all'
                    ? 'Clear Filters'
                    : 'Start Troubleshooting'
                }
                onAction={() => {
                  if (search || categoryFilter !== 'all') {
                    setSearch('');
                    setCategoryFilter('all');
                  } else {
                    navigation.navigate('Chat');
                  }
                }}
              />
            )}
          </ResponsiveContainer>
        }
        renderItem={({ item }) => (
          <ResponsiveContainer maxWidth={960}>
            <TouchableOpacity
              activeOpacity={0.84}
              onPress={() =>
                navigation.navigate('Chat', {
                  conversationId: item.conversation_id,
                  category: item.category,
                })
              }
              style={styles.card}
            >
              <View style={styles.cardTop}>
                <View style={styles.catBadge}>
                  <Text style={styles.catText}>
                    {(item.category || 'general').toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.dateText}>{formatDate(item.updated_at)}</Text>
              </View>

              <Text style={styles.questionText} numberOfLines={2}>
                {item.last_question || item.title}
              </Text>

              {item.last_answer ? (
                <Text style={styles.answerPreview} numberOfLines={2}>
                  {item.last_answer}
                </Text>
              ) : null}

              <View style={styles.cardBottom}>
                <View style={styles.metaRow}>
                  <MaterialCommunityIcons
                    name="message-outline"
                    size={14}
                    color={COLORS.textMuted}
                  />
                  <Text style={styles.msgCount}>
                    {item.message_count} messages •{' '}
                    {item.language === 'ml' ? 'Malayalam' : 'English'}
                  </Text>
                </View>

                <View style={styles.cardActions}>
                  <Text style={styles.openText}>Reopen</Text>
                  <TouchableOpacity
                    onPress={() => setDeleteTarget(item)}
                    style={styles.deleteBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <MaterialCommunityIcons
                      name="trash-can-outline"
                      size={16}
                      color={COLORS.rose}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          </ResponsiveContainer>
        )}
      />

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete Conversation"
        message={`Permanently remove "${deleteTarget?.title || 'this session'}" from SQLite history?`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  controlsWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    height: 46,
    gap: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: COLORS.text,
  },
  filterRow: {
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
  },
  filterChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.glass,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  filterChipActive: {
    backgroundColor: COLORS.violet,
    borderColor: COLORS.violet,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    padding: 11,
    borderRadius: RADII.md,
    backgroundColor: COLORS.roseSoft,
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: '#FDA4AF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    paddingBottom: 30,
  },
  card: {
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    padding: 16,
    marginBottom: 12,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  catBadge: {
    backgroundColor: COLORS.violetSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 7,
  },
  catText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#C4B5FD',
  },
  dateText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  questionText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 5,
  },
  answerPreview: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  msgCount: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  openText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.cyan,
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.roseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
