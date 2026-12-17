import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandLogo from '../components/BrandLogo';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import PremiumButton from '../components/PremiumButton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';
import { COLORS, RADII } from '../utils/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [preferredLang, setPreferredLang] = useState('en');
  const [hidePwd, setHidePwd] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    setErrorMsg('');
    if (fullName.trim().length < 2) {
      setErrorMsg('Full name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register(fullName.trim(), email.trim().toLowerCase(), password, preferredLang);
      navigation.replace('MainTabs');
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <ResponsiveContainer maxWidth={440}>
              <View style={styles.topRow}>
                <TouchableOpacity
                  onPress={() => navigation.goBack()}
                  style={styles.backBtn}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="arrow-left" size={20} color={COLORS.text} />
                </TouchableOpacity>
                <View style={styles.brandMini}>
                  <BrandLogo size={34} />
                  <Text style={styles.brandMiniText}>FixMate AI</Text>
                </View>
              </View>

              <GlassCard highlighted style={styles.card}>
                <Text style={styles.heading}>Create Account</Text>
                <Text style={styles.subheading}>
                  Join FixMate AI for RAG-grounded technical troubleshooting & history sync.
                </Text>

                {errorMsg ? (
                  <View style={styles.errorBox}>
                    <MaterialCommunityIcons
                      name="alert-circle-outline"
                      size={18}
                      color={COLORS.rose}
                    />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                <Text style={styles.label}>Full Name</Text>
                <View style={styles.inputShell}>
                  <MaterialCommunityIcons
                    name="account-outline"
                    size={18}
                    color={COLORS.textMuted}
                  />
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="Alex Rivera"
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.input}
                  />
                </View>

                <Text style={styles.label}>Email Address</Text>
                <View style={styles.inputShell}>
                  <MaterialCommunityIcons
                    name="email-outline"
                    size={18}
                    color={COLORS.textMuted}
                  />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={styles.input}
                  />
                </View>

                <Text style={styles.label}>Password</Text>
                <View style={styles.inputShell}>
                  <MaterialCommunityIcons
                    name="lock-outline"
                    size={18}
                    color={COLORS.textMuted}
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Minimum 6 characters"
                    placeholderTextColor={COLORS.textMuted}
                    secureTextEntry={hidePwd}
                    style={styles.input}
                  />
                  <TouchableOpacity onPress={() => setHidePwd((p) => !p)}>
                    <MaterialCommunityIcons
                      name={hidePwd ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={COLORS.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                <Text style={styles.label}>Confirm Password</Text>
                <View style={styles.inputShell}>
                  <MaterialCommunityIcons
                    name="lock-check-outline"
                    size={18}
                    color={COLORS.textMuted}
                  />
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Re-enter password"
                    placeholderTextColor={COLORS.textMuted}
                    secureTextEntry={hidePwd}
                    style={styles.input}
                  />
                </View>

                <Text style={styles.label}>Preferred Response Language</Text>
                <View style={styles.langRow}>
                  {[
                    { code: 'en', label: 'English' },
                    { code: 'ml', label: 'മലയാളം (Malayalam)' },
                  ].map((opt) => {
                    const active = preferredLang === opt.code;
                    return (
                      <TouchableOpacity
                        key={opt.code}
                        onPress={() => setPreferredLang(opt.code)}
                        style={[styles.langChip, active && styles.langChipActive]}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.langText, active && { color: '#FFFFFF' }]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <PremiumButton
                  title={submitting ? 'Creating Account...' : 'Create Account'}
                  onPress={handleRegister}
                  loading={submitting}
                />
              </GlassCard>

              <View style={styles.footerRow}>
                <Text style={styles.footerLabel}>Already have an account? </Text>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                  <Text style={styles.footerAction}>Login</Text>
                </TouchableOpacity>
              </View>
            </ResponsiveContainer>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandMiniText: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  card: {
    padding: 24,
  },
  heading: {
    fontSize: 23,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 5,
  },
  subheading: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginBottom: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    borderRadius: RADII.md,
    padding: 12,
    gap: 9,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    color: '#FDA4AF',
    fontSize: 13,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 7,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgSecondary,
    borderWidth: 1.2,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    height: 50,
    marginBottom: 14,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
  },
  langRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  langChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgSecondary,
    alignItems: 'center',
  },
  langChipActive: {
    backgroundColor: COLORS.violetSoft,
    borderColor: COLORS.violet,
  },
  langText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  footerLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  footerAction: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.cyan,
  },
});
