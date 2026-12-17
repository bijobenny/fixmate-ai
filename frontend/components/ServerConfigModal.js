import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { apiService } from '../services/api';
import { COLORS, RADII, SHADOWS } from '../utils/theme';
import PremiumButton from './PremiumButton';

export default function ServerConfigModal({ visible, onClose, onSaved }) {
  const [url, setUrl] = useState('');
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (visible) {
      apiService.getBaseUrl().then(setUrl);
      setStatusMsg('');
      setIsSuccess(false);
    }
  }, [visible]);

  const handleSaveAndTest = async () => {
    if (!url.trim()) return;
    setTesting(true);
    setStatusMsg('');
    try {
      const saved = await apiService.setBaseUrl(url);
      const health = await apiService.checkHealth();
      setIsSuccess(true);
      setStatusMsg(
        `Connected! ChromaDB chunks: ${health.chroma_chunks} • Gemini: ${
          health.gemini_configured ? 'Active' : 'Missing Key'
        }`
      );
      onSaved?.(saved, health);
    } catch {
      setIsSuccess(false);
      setStatusMsg('URL saved, but FastAPI backend is not reachable at this address.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.topRow}>
            <View style={styles.iconWrap}>
              <MaterialCommunityIcons name="server-network" size={20} color={COLORS.cyan} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>FastAPI Backend Endpoint</Text>
              <Text style={styles.subtitle}>Configure RAG server address</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialCommunityIcons name="close" size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.hint}>
            Use <Text style={styles.code}>http://10.0.2.2:8000</Text> for Android Emulator,{' '}
            <Text style={styles.code}>http://localhost:8000</Text> for Web / ADB reverse, or your PC LAN IP on local Wi-Fi.
          </Text>

          <TextInput
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://localhost:8000"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />

          {statusMsg ? (
            <View
              style={[
                styles.statusBox,
                { backgroundColor: isSuccess ? COLORS.emeraldSoft : COLORS.amberSoft },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: isSuccess ? COLORS.emerald : COLORS.amber },
                ]}
              >
                {statusMsg}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Close</Text>
            </TouchableOpacity>
            <PremiumButton
              title={testing ? 'Testing...' : 'Save & Test'}
              onPress={handleSaveAndTest}
              loading={testing}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 7, 15, 0.76)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 22,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  hint: {
    fontSize: 12.5,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginBottom: 14,
  },
  code: {
    color: COLORS.cyan,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1.2,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14.5,
    color: COLORS.text,
    backgroundColor: COLORS.bgSecondary,
  },
  statusBox: {
    borderRadius: RADII.sm,
    padding: 10,
    marginTop: 12,
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    height: 50,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
