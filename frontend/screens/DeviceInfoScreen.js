import React, { useEffect, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Device from 'expo-device';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandHeader from '../components/BrandHeader';
import FixBotMascot from '../components/FixBotMascot';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import PremiumButton from '../components/PremiumButton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { useAuth } from '../context/AuthContext';
import { apiService, extractApiError } from '../services/api';
import { COLORS, RADII } from '../utils/theme';

function detectPermittedDeviceDefaults() {
  if (Platform.OS === 'web') {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    let osName = 'Web / Desktop';
    if (ua.includes('Windows')) osName = 'Windows';
    else if (ua.includes('Mac OS X')) osName = 'macOS';
    else if (ua.includes('Android')) osName = 'Android';
    else if (ua.includes('Linux')) osName = 'Linux';

    const mem =
      typeof navigator !== 'undefined' && navigator.deviceMemory
        ? `~${navigator.deviceMemory} GB (Browser estimate)`
        : '';

    return {
      os_name: osName,
      os_version: '',
      device_type: ua.includes('Mobile') ? 'Mobile Browser' : 'Laptop / Desktop',
      device_model: '',
      available_ram: mem,
      storage_info: '',
      software_details: 'Chrome / Web Browser',
      collection_source: 'web_browser_safe',
    };
  }

  const typeMap = {
    [Device.DeviceType.PHONE]: 'Smartphone',
    [Device.DeviceType.TABLET]: 'Tablet',
    [Device.DeviceType.DESKTOP]: 'Laptop / Desktop',
  };
  const ramGb = Device.totalMemory
    ? `${(Device.totalMemory / (1024 ** 3)).toFixed(1)} GB Total`
    : '';

  return {
    os_name: Device.osName || (Platform.OS === 'android' ? 'Android' : 'iOS'),
    os_version: Device.osVersion || '',
    device_type: typeMap[Device.deviceType] || 'Mobile Device',
    device_model: Device.modelName || Device.designName || '',
    available_ram: ramGb,
    storage_info: '',
    software_details: '',
    collection_source: 'expo_device_api',
  };
}

export default function DeviceInfoScreen({ route, navigation }) {
  const { language } = useAuth();
  const pendingQuestion = route.params?.pendingQuestion || '';

  const [form, setForm] = useState({
    os_name: '',
    os_version: '',
    device_type: 'Laptop / Desktop',
    device_model: '',
    available_ram: '',
    storage_info: '',
    software_details: '',
    collection_source: 'manual',
  });
  const [consentGranted, setConsentGranted] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const auto = detectPermittedDeviceDefaults();
    setForm(auto);

    apiService
      .getLatestDeviceInfo()
      .then((saved) => {
        if (saved) {
          setForm((prev) => ({
            ...prev,
            os_name: saved.os_name || prev.os_name,
            os_version: saved.os_version || prev.os_version,
            device_type: saved.device_type || prev.device_type,
            device_model: saved.device_model || prev.device_model,
            available_ram: saved.available_ram || prev.available_ram,
            storage_info: saved.storage_info || prev.storage_info,
            software_details: saved.software_details || prev.software_details,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const updateField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleSave = async () => {
    if (!consentGranted) {
      setNotice({
        ok: false,
        text: 'Consent is required before saving device context to FixMate AI.',
      });
      return;
    }
    if (!form.os_name.trim()) {
      setNotice({ ok: false, text: 'Please enter your Operating System.' });
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const saved = await apiService.saveDeviceInfo({
        ...form,
        consent_granted: true,
      });

      if (pendingQuestion) {
        const pers = await apiService.sendPersonalizedChat({
          question: pendingQuestion,
          language,
          device_profile_id: saved.device_profile_id,
          device_info: form,
        });
        navigation.replace('Solution', {
          messageId: pers.message_id,
          conversationId: pers.conversation_id,
          problemTitle: pers.problem_summary,
          answerText: pers.answer_text,
          confidence: pers.confidence,
          personalizedData: pers,
          structuredSolution: {
            problem_summary: pers.problem_summary,
            possible_causes: pers.possible_root_causes,
            step_by_step_solution: pers.step_by_step_instructions,
            safety_warnings: pers.safety_warnings,
            additional_tips: pers.general_suggestions,
            found_in_knowledge_base: pers.knowledge_base_supported,
          },
        });
        return;
      }

      setNotice({
        ok: true,
        text: 'Device profile saved! FixMate AI will tailor troubleshooting steps to this system.',
      });
    } catch (err) {
      setNotice({ ok: false, text: extractApiError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <GradientBackground>
      <BrandHeader
        title="Device & System Diagnosis"
        subtitle="Personalized hardware & OS context"
        showBack
        onBack={() => navigation.goBack()}
        maxWidth={860}
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer maxWidth={860}>
          <GlassCard highlighted style={styles.botBanner}>
            <FixBotMascot size={66} />
            <View style={{ flex: 1 }}>
              <Text style={styles.botTitle}>FixBot System Inspector</Text>
              <Text style={styles.botDesc}>
                {Platform.OS === 'web'
                  ? 'Browser APIs cannot access private hardware details. Safe browser hints are pre-filled—enter any missing details below.'
                  : 'Permitted device specs were collected using Expo Device APIs. Review or edit missing storage/software details below.'}
              </Text>
            </View>
          </GlassCard>

          <GlassCard style={styles.formCard}>
            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Operating System *</Text>
                <TextInput
                  value={form.os_name}
                  onChangeText={(v) => updateField('os_name', v)}
                  placeholder="Windows 11 / Android / macOS"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>OS Version</Text>
                <TextInput
                  value={form.os_version}
                  onChangeText={(v) => updateField('os_version', v)}
                  placeholder="e.g., 23H2 / 14"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Device Type</Text>
                <TextInput
                  value={form.device_type}
                  onChangeText={(v) => updateField('device_type', v)}
                  placeholder="Laptop / Smartphone / Printer"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Device Model</Text>
                <TextInput
                  value={form.device_model}
                  onChangeText={(v) => updateField('device_model', v)}
                  placeholder="e.g., ThinkPad / Pixel 8"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Available / Total RAM</Text>
                <TextInput
                  value={form.available_ram}
                  onChangeText={(v) => updateField('available_ram', v)}
                  placeholder="e.g., 16 GB"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Storage Information</Text>
                <TextInput
                  value={form.storage_info}
                  onChangeText={(v) => updateField('storage_info', v)}
                  placeholder="e.g., 512 GB SSD (12% free)"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />
              </View>
            </View>

            <Text style={styles.label}>Application / Software Details</Text>
            <TextInput
              value={form.software_details}
              onChangeText={(v) => updateField('software_details', v)}
              placeholder="e.g., Python 3.12, Chrome 128, HP Smart Printer App"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            <TouchableOpacity
              onPress={() => setConsentGranted((v) => !v)}
              style={styles.consentRow}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name={consentGranted ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={20}
                color={consentGranted ? COLORS.emerald : COLORS.textMuted}
              />
              <Text style={styles.consentText}>
                I consent to sharing these device details with FixMate AI solely to personalize troubleshooting steps.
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
              title={
                saving
                  ? 'Saving & Personalizing...'
                  : pendingQuestion
                    ? 'Save & Generate Personalized Fix'
                    : 'Save Device Profile'
              }
              onPress={handleSave}
              loading={saving}
              icon={<MaterialCommunityIcons name="check-decagram" size={18} color="#FFFFFF" />}
            />
          </GlassCard>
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
  botBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  botTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 4,
  },
  botDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  formCard: {
    gap: 12,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    marginTop: 4,
  },
  consentText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  noticeBox: {
    borderRadius: RADII.md,
    padding: 11,
  },
  noticeText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
