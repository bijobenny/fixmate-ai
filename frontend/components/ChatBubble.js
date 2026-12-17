import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS } from '../utils/theme';
import ConfidenceBadge from './ConfidenceBadge';
import ImageUploadCard from './ImageUploadCard';
import SourceStatusBanner from './SourceStatusBanner';
import WebSourceCard from './WebSourceCard';

const SOURCE_BADGE_META = {
  internal_kb: {
    label: 'Internal PDF Knowledge',
    icon: 'file-pdf-box',
    color: COLORS.emerald,
    bg: COLORS.emeraldSoft,
  },
  web_search: {
    label: 'Google Search',
    icon: 'google',
    color: COLORS.blue,
    bg: COLORS.blueSoft,
  },
  hybrid: {
    label: 'Hybrid Answer',
    icon: 'layers-triple-outline',
    color: COLORS.violet,
    bg: COLORS.violetSoft,
  },
  general_chat: {
    label: 'General Chat',
    icon: 'chat-outline',
    color: COLORS.cyan,
    bg: COLORS.cyanSoft,
  },
  insufficient: {
    label: 'Insufficient Evidence',
    icon: 'alert-circle-outline',
    color: COLORS.amber,
    bg: COLORS.amberSoft,
  },
};

function renderInlineSegments(line, keyPrefix) {
  // Split by inline `code` and **bold**
  const parts = line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <Text key={`${keyPrefix}-${idx}`} style={styles.inlineCode}>
          {part.slice(1, -1)}
        </Text>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <Text key={`${keyPrefix}-${idx}`} style={styles.boldText}>
          {part.slice(2, -2)}
        </Text>
      );
    }
    return <Text key={`${keyPrefix}-${idx}`}>{part}</Text>;
  });
}

function MarkdownContent({ text }) {
  if (!text) return null;
  const blocks = [];
  const codeFenceRegex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = codeFenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    blocks.push({
      type: 'code',
      lang: match[1] || 'code',
      value: match[2].trim(),
    });
    lastIndex = codeFenceRegex.lastIndex;
  }
  if (lastIndex < text.length) {
    blocks.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return (
    <View style={styles.mdWrap}>
      {blocks.map((block, bIdx) => {
        if (block.type === 'code') {
          return (
            <View key={`code-${bIdx}`} style={styles.codeBlock}>
              <View style={styles.codeHeader}>
                <Text style={styles.codeLang}>{block.lang.toUpperCase()}</Text>
              </View>
              <Text style={styles.codeText} selectable>
                {block.value}
              </Text>
            </View>
          );
        }

        const lines = block.value.split('\n');
        return (
          <View key={`txt-${bIdx}`} style={{ gap: 4 }}>
            {lines.map((rawLine, lIdx) => {
              const line = rawLine.trim();
              if (!line) return <View key={`sp-${lIdx}`} style={{ height: 4 }} />;

              if (/^#{1,3}\s+/.test(line)) {
                const headingText = line.replace(/^#{1,3}\s+/, '');
                return (
                  <Text key={`h-${lIdx}`} style={styles.mdHeading}>
                    {headingText}
                  </Text>
                );
              }

              if (/^[-*•]\s+/.test(line)) {
                const itemText = line.replace(/^[-*•]\s+/, '');
                return (
                  <View key={`ul-${lIdx}`} style={styles.listRow}>
                    <View style={styles.bulletDot} />
                    <Text style={styles.aiText}>
                      {renderInlineSegments(itemText, `ul-${bIdx}-${lIdx}`)}
                    </Text>
                  </View>
                );
              }

              const numMatch = line.match(/^(\d+\.)\s+(.*)$/);
              if (numMatch) {
                return (
                  <View key={`ol-${lIdx}`} style={styles.listRow}>
                    <Text style={styles.numPrefix}>{numMatch[1]}</Text>
                    <Text style={styles.aiText}>
                      {renderInlineSegments(numMatch[2], `ol-${bIdx}-${lIdx}`)}
                    </Text>
                  </View>
                );
              }

              return (
                <Text key={`p-${lIdx}`} style={styles.aiText}>
                  {renderInlineSegments(line, `p-${bIdx}-${lIdx}`)}
                </Text>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

export default function ChatBubble({ message, onViewSolution }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <View style={styles.userRow}>
        <View style={{ maxWidth: '84%', gap: 8, alignItems: 'flex-end' }}>
          {message.imagePreview ? (
            <ImageUploadCard
              imageUri={message.imagePreview.uri}
              filename={message.imagePreview.filename}
              extractedText={message.imagePreview.extractedText}
              detectedCategory={message.imagePreview.detectedCategory}
            />
          ) : null}
          <LinearGradient
            colors={['#7C5CFF', '#3B82F6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.userBubble, SHADOWS.glow]}
          >
            <Text style={styles.userText}>{message.content}</Text>
          </LinearGradient>
        </View>
      </View>
    );
  }

  const structured = message.structured_solution;
  const sources = message.sources || [];
  const webSources = message.web_sources || [];
  const sourceBadge = message.source_type ? SOURCE_BADGE_META[message.source_type] : null;
  const conflictNotice = message.conflict_notice || structured?.conflict_notice || null;
  const processingSteps = message.processing_steps || [];
  const stepCount = structured?.step_by_step_solution?.length || 0;

  const handleCopy = async () => {
    const parts = [message.content];
    if (structured?.step_by_step_solution?.length) {
      parts.push(
        '',
        'Steps:',
        ...structured.step_by_step_solution.map(
          (s) => `Step ${s.step}: ${s.title} - ${s.instruction}`
        )
      );
    }
    await Clipboard.setStringAsync(parts.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <View style={styles.aiWrap}>
      <View style={styles.aiHeader}>
        <View style={styles.aiHeaderLeft}>
          <View style={styles.aiAvatar}>
            <MaterialCommunityIcons name="creation" size={14} color="#FFFFFF" />
          </View>
          <Text style={styles.aiName}>FixMate AI</Text>
          {sourceBadge ? (
            <View style={[styles.sourceTypePill, { backgroundColor: sourceBadge.bg }]}>
              <MaterialCommunityIcons
                name={sourceBadge.icon}
                size={12}
                color={sourceBadge.color}
              />
              <Text style={[styles.sourceTypeText, { color: sourceBadge.color }]}>
                {sourceBadge.label}
              </Text>
            </View>
          ) : null}
          {message.confidence && message.source_type !== 'general_chat' && message.source_type !== 'web_search' ? (
            <ConfidenceBadge confidence={message.confidence} compact />
          ) : structured && !structured.found_in_knowledge_base && webSources.length === 0 && message.source_type !== 'general_chat' ? (
            <View style={styles.noKbPill}>
              <Text style={styles.noKbText}>No KB Match</Text>
            </View>
          ) : null}
        </View>

        <TouchableOpacity onPress={handleCopy} style={styles.copyBtn} activeOpacity={0.78}>
          <MaterialCommunityIcons
            name={copied ? 'check' : 'content-copy'}
            size={14}
            color={copied ? COLORS.emerald : COLORS.textSecondary}
          />
          <Text style={[styles.copyText, copied && { color: COLORS.emerald }]}>
            {copied ? 'Copied' : 'Copy'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.aiBubble, SHADOWS.card]}>
        {processingSteps.length > 0 ? (
          <SourceStatusBanner steps={processingSteps} />
        ) : null}

        <MarkdownContent text={message.content} />

        {conflictNotice ? (
          <View style={styles.warningBox}>
            <MaterialCommunityIcons name="swap-horizontal-bold" size={16} color={COLORS.amber} />
            <Text style={styles.warningText}>Source Conflict: {conflictNotice}</Text>
          </View>
        ) : null}

        {structured?.safety_warnings?.length > 0 ? (
          <View style={styles.warningBox}>
            <MaterialCommunityIcons name="shield-alert-outline" size={16} color={COLORS.amber} />
            <Text style={styles.warningText}>{structured.safety_warnings[0]}</Text>
          </View>
        ) : null}

        {webSources.length > 0 ? (
          <View style={styles.sourcesSection}>
            <Text style={styles.sourcesHeading}>
              Web Sources ({webSources.length})
            </Text>
            {webSources.map((ws, idx) => (
              <WebSourceCard key={`${ws.url}-${idx}`} source={ws} />
            ))}
          </View>
        ) : null}

        {structured && message.source_type !== 'general_chat' ? (
          <View style={styles.footerBar}>
            <Text style={styles.metaText}>
              {stepCount} guided step{stepCount === 1 ? '' : 's'} ready
            </Text>
            <TouchableOpacity
              onPress={() => onViewSolution?.(message)}
              activeOpacity={0.85}
              style={styles.solutionBtn}
            >
              <Text style={styles.solutionBtnText}>View Step-by-Step Solution</Text>
              <MaterialCommunityIcons name="arrow-right" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const styles = StyleSheet.create({
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 14,
  },
  userBubble: {
    maxWidth: '82%',
    borderRadius: RADII.lg,
    borderBottomRightRadius: 5,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  userText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '500',
  },
  aiWrap: {
    marginBottom: 18,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  aiHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  aiAvatar: {
    width: 26,
    height: 26,
    borderRadius: 9,
    backgroundColor: COLORS.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  kbPill: {
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  kbText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emerald,
  },
  noKbPill: {
    backgroundColor: COLORS.amberSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  noKbText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.amber,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  copyText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  aiBubble: {
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    borderTopLeftRadius: 5,
    padding: 16,
  },
  mdWrap: {
    gap: 6,
  },
  mdHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 4,
  },
  aiText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: COLORS.text,
    flexShrink: 1,
  },
  boldText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  inlineCode: {
    fontFamily: monoFont,
    backgroundColor: COLORS.bgPrimary,
    color: COLORS.cyan,
    fontSize: 13,
  },
  codeBlock: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    overflow: 'hidden',
    marginVertical: 6,
  },
  codeHeader: {
    backgroundColor: COLORS.bgSurface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  codeLang: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 0.7,
  },
  codeText: {
    fontFamily: monoFont,
    fontSize: 12.5,
    lineHeight: 19,
    color: COLORS.cyan,
    padding: 12,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 4,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.cyan,
    marginTop: 8,
  },
  numPrefix: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.violet,
    minWidth: 18,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    borderRadius: RADII.md,
    padding: 11,
    marginTop: 12,
    gap: 8,
  },
  warningText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#FCD34D',
    fontWeight: '600',
  },
  sourcesSection: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  sourcesHeading: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 7,
  },
  sourcesChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  sourceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 9,
    paddingVertical: 5,
    gap: 5,
    maxWidth: '100%',
  },
  sourceChipText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
    flexShrink: 1,
  },
  footerBar: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  solutionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.violet,
    borderRadius: RADII.md,
    paddingVertical: 9,
    paddingHorizontal: 14,
    gap: 6,
  },
  solutionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  sourceTypePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  sourceTypeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sourcesSection: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  sourcesHeading: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  pdfChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
});
