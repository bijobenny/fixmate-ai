import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import ChatBubble from '../components/ChatBubble';
import ConfirmDialog from '../components/ConfirmDialog';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import ImageUploadCard from '../components/ImageUploadCard';
import ResponsiveContainer from '../components/ResponsiveContainer';
import SourceStatusBanner from '../components/SourceStatusBanner';
import TypingIndicator from '../components/TypingIndicator';
import { useAuth } from '../context/AuthContext';
import { useTroubleshooting } from '../hooks/useTroubleshooting';
import { apiService, extractApiError } from '../services/api';
import { CATEGORIES, COLORS, EXAMPLE_QUERIES, RADII, SHADOWS } from '../utils/theme';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function ChatScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { language } = useAuth();
  const { loading, error, setError, askQuestion } = useTroubleshooting();

  const isStackChat = route.name === 'Chat';
  const initialQuery = route.params?.initialQuery;
  const initialCategory = route.params?.category || null;
  const paramConvId = route.params?.conversationId || null;

  const [conversationId, setConversationId] = useState(paramConvId);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [isErrorMode, setIsErrorMode] = useState(false);
  const [searchMode, setSearchMode] = useState('internal_first');
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [pendingImage, setPendingImage] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [clearModal, setClearModal] = useState(false);

  const listRef = useRef(null);
  const autoSentRef = useRef(false);
  const sendScale = useRef(new Animated.Value(1)).current;

  const scrollToEnd = () => {
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  useEffect(() => {
    if (!paramConvId) return;
    let mounted = true;
    setLoadingHistory(true);
    apiService
      .getConversationDetail(paramConvId)
      .then((detail) => {
        if (!mounted) return;
        setConversationId(detail.conversation_id);
        setSelectedCategory(detail.category === 'general' ? null : detail.category);
        const mapped = (detail.messages || []).map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          structured_solution: m.structured_json || null,
          confidence: m.structured_json?.confidence || m.retrieval_info_json?.confidence || null,
          source_type: m.source_type || m.structured_json?.source_type || null,
          search_mode: m.search_mode || 'internal_first',
          sources: m.sources_json || [],
          web_sources: m.web_sources_json || [],
          fallback_triggered: Boolean(m.fallback_triggered),
          conflict_notice: m.structured_json?.conflict_notice || null,
          evidence_breakdown: m.structured_json?.evidence_breakdown || null,
          processing_steps: m.retrieval_info_json?.processing_steps || [],
          feedback: m.feedback,
        }));
        setMessages(mapped);
        scrollToEnd();
      })
      .catch((err) => {
        if (mounted) setError(extractApiError(err));
      })
      .finally(() => {
        if (mounted) setLoadingHistory(false);
      });
    return () => {
      mounted = false;
    };
  }, [paramConvId, setError]);

  const handlePickImage = async () => {
    setError(null);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('Permission to access photos is required to upload error screenshots.');
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });
      if (picked.canceled || !picked.assets?.length) return;
      const asset = picked.assets[0];
      if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
        setError('Selected screenshot exceeds 5 MB limit. Please choose a smaller image.');
        return;
      }
      setPendingImage(asset);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const sendMessage = useCallback(
    async (overrideText) => {
      const text = (overrideText ?? inputText).trim();
      const imageToSend = overrideText ? null : pendingImage;

      if ((!text && !imageToSend) || loading || uploadingImage) return;

      if (!overrideText) {
        setInputText('');
        setPendingImage(null);
      }
      setError(null);

      if (imageToSend) {
        const tempUserMsg = {
          id: `temp-img-${Date.now()}`,
          role: 'user',
          content: text || 'Analyze this error screenshot.',
          imagePreview: {
            uri: imageToSend.uri,
            filename: imageToSend.fileName || 'screenshot.png',
          },
        };
        setMessages((prev) => [...prev, tempUserMsg]);
        scrollToEnd();
        setUploadingImage(true);
        try {
          const imgRes = await apiService.analyzeErrorImage({
            imageAsset: imageToSend,
            user_note: text,
            language,
          });
          if (imgRes.unclear_screenshot || !imgRes.rag_response) {
            const clarifyMsg = {
              id: `clarify-${Date.now()}`,
              role: 'assistant',
              content:
                imgRes.clarification_question ||
                'I could not clearly read an error message from that screenshot. Could you describe the problem or upload a clearer image?',
              structured_solution: null,
              confidence: null,
              sources: [],
              feedback: null,
            };
            setMessages((prev) => [...prev, clarifyMsg]);
            scrollToEnd();
            return;
          }
          const chatRes = imgRes.rag_response;
          setConversationId(chatRes.conversation_id);
          const aiMsg = {
            id: chatRes.message_id,
            role: 'assistant',
            content: `**Extracted Error (${imgRes.short_issue_title}):**\n\`${imgRes.extracted_text}\`\n\n${chatRes.answer_text}`,
            structured_solution: chatRes.structured_solution,
            confidence: chatRes.confidence || null,
            sources: chatRes.sources || [],
            feedback: null,
          };
          setMessages((prev) => [...prev, aiMsg]);
          scrollToEnd();
        } catch (err) {
          setError(extractApiError(err));
        } finally {
          setUploadingImage(false);
        }
        return;
      }

      const tempUserMsg = {
        id: `temp-u-${Date.now()}`,
        role: 'user',
        content: text,
      };
      setMessages((prev) => [...prev, tempUserMsg]);
      scrollToEnd();

      try {
        const res = await askQuestion({
          question: text,
          category: selectedCategory,
          conversationId,
          language,
          isErrorExplanation: isErrorMode,
          searchMode,
          useHybrid: true,
        });

        setConversationId(res.conversation_id);
        const aiMsg = {
          id: res.message_id,
          role: 'assistant',
          content: res.answer_text,
          structured_solution: res.structured_solution,
          confidence: res.retrieval_confidence || res.confidence || null,
          source_type: res.source_type || null,
          search_mode: res.search_mode || searchMode,
          sources: res.internal_sources || res.sources || [],
          web_sources: res.web_sources || [],
          fallback_triggered: Boolean(res.fallback_triggered),
          conflict_notice: res.conflict_notice || null,
          evidence_breakdown: res.evidence_breakdown || null,
          processing_steps: res.processing_steps || [],
          feedback: null,
        };
        setMessages((prev) => [...prev, aiMsg]);
        scrollToEnd();
      } catch {
        // Error captured by useTroubleshooting
      }
    },
    [
      inputText,
      pendingImage,
      loading,
      uploadingImage,
      askQuestion,
      selectedCategory,
      conversationId,
      language,
      isErrorMode,
      searchMode,
      setError,
    ]
  );

  useEffect(() => {
    if (initialQuery && !autoSentRef.current && !paramConvId) {
      autoSentRef.current = true;
      sendMessage(initialQuery);
    }
  }, [initialQuery, paramConvId, sendMessage]);

  const isBusy = loading || uploadingImage;
  const canSend = (inputText.trim().length > 0 || Boolean(pendingImage)) && !isBusy;

  const animateSend = (val) => {
    Animated.spring(sendScale, {
      toValue: val,
      useNativeDriver: true,
      speed: 45,
    }).start();
  };

  return (
    <GradientBackground>
      <BrandHeader
        title="AI Troubleshooting Assistant"
        subtitle={`${language === 'ml' ? 'Malayalam' : 'English'} • Hybrid RAG + Web Search`}
        showBack={isStackChat && navigation.canGoBack()}
        onBack={() => navigation.goBack()}
        maxWidth={900}
        rightAction={
          messages.length > 0 ? (
            <TouchableOpacity
              onPress={() => setClearModal(true)}
              style={styles.clearBtn}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="broom" size={16} color={COLORS.rose} />
              <Text style={styles.clearText}>New</Text>
            </TouchableOpacity>
          ) : null
        }
      />

      {/* Category Pills & Tools Bar */}
      <View style={styles.filterBar}>
        <ResponsiveContainer maxWidth={900}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            <TouchableOpacity
              onPress={() => setIsErrorMode((v) => !v)}
              activeOpacity={0.8}
              style={[styles.modeChip, isErrorMode && styles.modeChipActive]}
            >
              <MaterialCommunityIcons
                name="alert-decagram-outline"
                size={14}
                color={isErrorMode ? COLORS.amber : COLORS.textSecondary}
              />
              <Text style={[styles.modeText, isErrorMode && { color: COLORS.amber }]}>
                Explain Error
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                setSearchMode((prev) => (prev === 'web_search' ? 'internal_first' : 'web_search'))
              }
              activeOpacity={0.8}
              style={[
                styles.modeChip,
                searchMode === 'web_search' && styles.webModeActive,
              ]}
            >
              <MaterialCommunityIcons
                name="google"
                size={14}
                color={searchMode === 'web_search' ? COLORS.blue : COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.modeText,
                  searchMode === 'web_search' && { color: COLORS.blue },
                ]}
              >
                Web Search
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                setSearchMode((prev) => (prev === 'hybrid' ? 'internal_first' : 'hybrid'))
              }
              activeOpacity={0.8}
              style={[
                styles.modeChip,
                searchMode === 'hybrid' && styles.hybridModeActive,
              ]}
            >
              <MaterialCommunityIcons
                name="layers-triple-outline"
                size={14}
                color={searchMode === 'hybrid' ? COLORS.violet : COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.modeText,
                  searchMode === 'hybrid' && { color: COLORS.violet },
                ]}
              >
                Hybrid
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('Diagnosis')}
              activeOpacity={0.8}
              style={styles.diagChip}
            >
              <MaterialCommunityIcons name="stethoscope" size={14} color={COLORS.cyan} />
              <Text style={styles.diagText}>Guided Diagnosis</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('DeviceInfo')}
              activeOpacity={0.8}
              style={styles.diagChip}
            >
              <MaterialCommunityIcons name="laptop" size={14} color={COLORS.cyan} />
              <Text style={styles.diagText}>Device Info</Text>
            </TouchableOpacity>

            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => setSelectedCategory(active ? null : cat.id)}
                  activeOpacity={0.8}
                  style={[
                    styles.catChip,
                    active && {
                      backgroundColor: COLORS.violetSoft,
                      borderColor: COLORS.violet,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={cat.icon}
                    size={13}
                    color={active ? '#FFFFFF' : cat.color}
                  />
                  <Text style={[styles.catChipText, active && { color: '#FFFFFF' }]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </ResponsiveContainer>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item, idx) => `${item.id}-${idx}`}
          contentContainerStyle={styles.chatScroll}
          ListHeaderComponent={
            messages.length === 0 && !isBusy && !loadingHistory ? (
              <ResponsiveContainer maxWidth={860}>
                <GlassCard highlighted style={styles.welcomeCard}>
                  <View style={styles.welcomeIcon}>
                    <MaterialCommunityIcons name="creation" size={26} color={COLORS.cyan} />
                  </View>
                  <Text style={styles.welcomeTitle}>FixMate AI Assistant</Text>
                  <Text style={styles.welcomeDesc}>
                    Describe an issue, paste an error log, or attach a screenshot of an error dialog. FixMate AI retrieves verified knowledge from ChromaDB before answering.
                  </Text>
                  <View style={styles.promptGrid}>
                    {EXAMPLE_QUERIES.map((ex) => (
                      <TouchableOpacity
                        key={ex.text}
                        onPress={() => sendMessage(ex.text)}
                        activeOpacity={0.8}
                        style={styles.promptChip}
                      >
                        <MaterialCommunityIcons
                          name="lightning-bolt"
                          size={14}
                          color={COLORS.cyan}
                        />
                        <Text style={styles.promptText}>{ex.text}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </GlassCard>
              </ResponsiveContainer>
            ) : null
          }
          renderItem={({ item }) => (
            <ResponsiveContainer maxWidth={860}>
              <ChatBubble
                message={item}
                onViewSolution={(msg) =>
                  navigation.navigate('Solution', {
                    messageId: msg.id,
                    conversationId,
                    category: selectedCategory || 'general',
                    answerText: msg.content,
                    structuredSolution: msg.structured_solution,
                    confidence: msg.confidence,
                    sources: msg.sources,
                    webSources: msg.web_sources || [],
                    sourceType: msg.source_type || null,
                    conflictNotice: msg.conflict_notice || null,
                    evidenceBreakdown: msg.evidence_breakdown || null,
                    initialFeedback: msg.feedback,
                  })
                }
              />
            </ResponsiveContainer>
          )}
          ListFooterComponent={
            <ResponsiveContainer maxWidth={860}>
              {isBusy || loadingHistory ? (
                <View>
                  {loading && !uploadingImage && !isErrorMode ? (
                    <SourceStatusBanner searchMode={searchMode} active />
                  ) : null}
                  <TypingIndicator
                    label={
                      uploadingImage
                        ? 'Analyzing screenshot with Gemini Vision & ChromaDB...'
                        : loadingHistory
                          ? 'Loading saved conversation...'
                          : searchMode === 'web_search'
                            ? 'Querying Serper Google Search...'
                            : searchMode === 'hybrid'
                              ? 'Combining ChromaDB & Google Search evidence...'
                              : 'Evaluating FixMate Knowledge Base...'
                    }
                  />
                </View>
              ) : null}
              {error ? (
                <View style={styles.errorBanner}>
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={18}
                    color={COLORS.rose}
                  />
                  <Text style={styles.errorBannerText}>{error}</Text>
                </View>
              ) : null}
            </ResponsiveContainer>
          }
        />

        {/* Fixed Bottom Composer */}
        <View
          style={[
            styles.composerOuter,
            { paddingBottom: isStackChat ? Math.max(insets.bottom, 12) : 12 },
          ]}
        >
          <ResponsiveContainer maxWidth={860}>
            {pendingImage ? (
              <View style={{ marginBottom: 10 }}>
                <ImageUploadCard
                  imageUri={pendingImage.uri}
                  filename={pendingImage.fileName || 'error_screenshot.png'}
                  onClear={() => setPendingImage(null)}
                />
              </View>
            ) : null}

            <View style={[styles.composerShell, SHADOWS.card]}>
              <TouchableOpacity
                onPress={handlePickImage}
                disabled={isBusy}
                style={styles.attachBtn}
                accessibilityLabel="Attach error screenshot"
              >
                <MaterialCommunityIcons
                  name="image-plus"
                  size={20}
                  color={pendingImage ? COLORS.cyan : COLORS.textSecondary}
                />
              </TouchableOpacity>

              <TextInput
                value={inputText}
                onChangeText={setInputText}
                placeholder={
                  pendingImage
                    ? 'Add an optional note about this screenshot...'
                    : isErrorMode
                      ? 'Paste the exact error message or traceback...'
                      : 'Describe your technical problem or attach screenshot...'
                }
                placeholderTextColor={COLORS.textMuted}
                multiline
                style={styles.textInput}
              />
              <Animated.View style={{ transform: [{ scale: sendScale }] }}>
                <Pressable
                  onPress={() => sendMessage()}
                  onPressIn={() => canSend && animateSend(0.92)}
                  onPressOut={() => animateSend(1)}
                  disabled={!canSend}
                  style={[
                    styles.sendBtn,
                    !canSend && { backgroundColor: COLORS.bgSurface },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="arrow-up"
                    size={20}
                    color={canSend ? '#FFFFFF' : COLORS.textMuted}
                  />
                </Pressable>
              </Animated.View>
            </View>
          </ResponsiveContainer>
        </View>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={clearModal}
        title="Start Fresh Chat?"
        message="This clears the active chat view. Your saved conversation remains accessible in the History tab."
        confirmLabel="New Chat"
        onCancel={() => setClearModal(false)}
        onConfirm={() => {
          setClearModal(false);
          setConversationId(null);
          setMessages([]);
          setPendingImage(null);
          setError(null);
        }}
      />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  clearText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FDA4AF',
  },
  filterBar: {
    backgroundColor: 'rgba(11, 17, 32, 0.78)',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  filterScroll: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 8,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  modeChipActive: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amber,
  },
  webModeActive: {
    backgroundColor: COLORS.blueSoft,
    borderColor: COLORS.blue,
  },
  hybridModeActive: {
    backgroundColor: COLORS.violetSoft,
    borderColor: COLORS.violet,
  },
  modeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  diagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.3)',
    backgroundColor: COLORS.cyanSoft,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  diagText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.cyan,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.glass,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chatScroll: {
    padding: 16,
    paddingBottom: 24,
  },
  welcomeCard: {
    alignItems: 'center',
    padding: 24,
    marginBottom: 16,
  },
  welcomeIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.cyanSoft,
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  welcomeTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 6,
  },
  welcomeDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
    maxWidth: 480,
    marginBottom: 18,
  },
  promptGrid: {
    width: '100%',
    gap: 8,
  },
  promptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  promptText: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '500',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    borderRadius: RADII.md,
    padding: 12,
    gap: 9,
    marginBottom: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#FDA4AF',
    fontWeight: '600',
  },
  composerOuter: {
    backgroundColor: 'rgba(7, 11, 20, 0.92)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  composerShell: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1.2,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.xl,
    paddingLeft: 8,
    paddingRight: 7,
    paddingVertical: 7,
    gap: 8,
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: COLORS.text,
    maxHeight: 115,
    paddingVertical: 6,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
