import React, { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import KnowledgeDocumentCard from '../components/KnowledgeDocumentCard';
import LoadingSkeleton from '../components/LoadingSkeleton';
import PremiumButton from '../components/PremiumButton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { apiService, extractApiError } from '../services/api';
import { CATEGORIES, COLORS, RADII } from '../utils/theme';

export default function KnowledgeBaseScreen({ navigation }) {
  const [docs, setDocs] = useState([]);
  const [totalChunks, setTotalChunks] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState('network');
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadDocuments = useCallback(async () => {
    try {
      const res = await apiService.listKbDocuments();
      setDocs(res.documents || []);
      setTotalChunks(res.total_chroma_chunks || 0);
    } catch (err) {
      setNotice({ ok: false, text: extractApiError(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDocuments();
    }, [loadDocuments])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDocuments();
    setRefreshing(false);
  };

  const handlePickAndUpload = async () => {
    setNotice(null);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets?.length) return;

      const asset = picked.assets[0];
      setUploading(true);
      const res = await apiService.uploadKbDocument({
        fileAsset: asset,
        category: selectedCategory,
        replace_existing: replaceExisting,
      });
      const d = res.document;
      setNotice({
        ok: d.status === 'indexed' || d.status === 'duplicate_skipped',
        text:
          d.status === 'indexed'
            ? `Indexed "${d.document_name}" (v${d.version}): ${d.page_count} page(s), ${d.chunk_count} chunk(s).`
            : d.status === 'duplicate_skipped'
              ? `"${d.document_name}" is unchanged (duplicate skipped).`
              : `Indexing failed: ${d.error_message}`,
      });
      await loadDocuments();
    } catch (err) {
      setNotice({ ok: false, text: extractApiError(err) });
    } finally {
      setUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const doc = deleteTarget;
    setDeleteTarget(null);
    try {
      const res = await apiService.deleteKbDocument(doc.id);
      setNotice({
        ok: true,
        text: `Deleted "${doc.document_name}" and removed ${res.removed_vectors} ChromaDB vector(s).`,
      });
      await loadDocuments();
    } catch (err) {
      setNotice({ ok: false, text: extractApiError(err) });
    }
  };

  return (
    <GradientBackground>
      <BrandHeader
        title="Knowledge Base Manager"
        subtitle={`${docs.length} PDFs • ${totalChunks} ChromaDB vectors`}
        showBack
        onBack={() => navigation.goBack()}
        maxWidth={960}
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
        <ResponsiveContainer maxWidth={960}>
          <GlassCard highlighted style={styles.uploadCard}>
            <Text style={styles.cardTitle}>Upload & Index Technical PDF</Text>
            <Text style={styles.cardSub}>
              Extracts text with PyPDF, chunks (~800 chars), embeds with all-MiniLM-L6-v2, and stores vectors in ChromaDB.
            </Text>

            <Text style={styles.label}>Target Category</Text>
            <View style={styles.catRow}>
              {CATEGORIES.map((c) => {
                const active = selectedCategory === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setSelectedCategory(c.id)}
                    style={[styles.catChip, active && styles.catChipActive]}
                  >
                    <Text style={[styles.catText, active && { color: '#FFFFFF' }]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={() => setReplaceExisting((v) => !v)}
              style={styles.toggleRow}
            >
              <MaterialCommunityIcons
                name={replaceExisting ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={19}
                color={replaceExisting ? COLORS.violet : COLORS.textMuted}
              />
              <Text style={styles.toggleText}>
                Replace & increment version if filename already exists
              </Text>
            </TouchableOpacity>

            {notice ? (
              <View
                style={[
                  styles.noticeBox,
                  { backgroundColor: notice.ok ? COLORS.emeraldSoft : COLORS.roseSoft },
                ]}
              >
                <Text
                  style={[
                    styles.noticeText,
                    { color: notice.ok ? COLORS.emerald : '#FDA4AF' },
                  ]}
                >
                  {notice.text}
                </Text>
              </View>
            ) : null}

            <PremiumButton
              title={uploading ? 'Uploading & Indexing...' : 'Select PDF & Upload'}
              onPress={handlePickAndUpload}
              loading={uploading}
              icon={<MaterialCommunityIcons name="file-upload-outline" size={18} color="#FFFFFF" />}
            />
          </GlassCard>

          <Text style={styles.sectionTitle}>Indexed Documents ({docs.length})</Text>

          {loading ? (
            <LoadingSkeleton count={3} />
          ) : docs.length === 0 ? (
            <EmptyState
              title="No Documents Indexed"
              description="Upload a technical troubleshooting PDF above to populate ChromaDB."
            />
          ) : (
            docs.map((doc) => (
              <KnowledgeDocumentCard
                key={doc.id}
                doc={doc}
                onDelete={(d) => setDeleteTarget(d)}
              />
            ))
          )}
        </ResponsiveContainer>
      </ScrollView>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete Document & Vectors?"
        message={`Delete "${deleteTarget?.document_name}"? Only its ${deleteTarget?.chunk_count || 0} associated vectors in ChromaDB and SQLite record will be removed.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  uploadCard: {
    padding: 18,
    gap: 12,
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  cardSub: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  catRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    flex: 1,
  },
  noticeBox: {
    borderRadius: RADII.md,
    padding: 11,
  },
  noticeText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
});
