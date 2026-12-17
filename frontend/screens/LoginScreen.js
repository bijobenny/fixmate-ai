import React, { useEffect, useState } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandLogo from '../components/BrandLogo';
import GlassCard from '../components/GlassCard';
import GradientBackground from '../components/GradientBackground';
import PremiumButton from '../components/PremiumButton';
import ResponsiveContainer from '../components/ResponsiveContainer';
import ServerConfigModal from '../components/ServerConfigModal';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';
import { COLORS, RADII } from '../utils/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REMEMBER_EMAIL_KEY = '@fixmate_remembered_email';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hidePassword, setHidePassword] = useState(true);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverModal, setServerModal] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(REMEMBER_EMAIL_KEY)
      .then((saved) => {
        if (saved) setEmail(saved);
      })
      .catch(() => {});
  }, []);

  const handleLogin = async () => {
    setErrorMsg('');
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(cleanEmail, password);
      if (rememberMe) {
        await AsyncStorage.setItem(REMEMBER_EMAIL_KEY, cleanEmail);
      } else {
        await AsyncStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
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
              {/* Top utility row */}
              <View style={styles.topRow}>
                <View style={styles.brandMini}>
                  <BrandLogo size={38} />
                  <Text style={styles.brandMiniText}>FixMate AI</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setServerModal(true)}
                  style={styles.serverPill}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name="server-network"
                    size={15}
                    color={COLORS.cyan}
                  />
                  <Text style={styles.serverText}>Server</Text>
                </TouchableOpacity>
              </View>

              <GlassCard highlighted style={styles.card}>
                <Text style={styles.heading}>Welcome back</Text>
                <Text style={styles.subheading}>
                  Sign in to access your ChromaDB knowledge base, AI assistant, and history.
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

                <Text style={styles.label}>Email Address</Text>
                <View style={styles.inputShell}>
                  <MaterialCommunityIcons
                    name="email-outline"
                    size={18}
                    color={COLORS.textMuted}
                  />
                  <TextInput
                    value={email}
                    onChangeText={(t) => {
                      setEmail(t);
                      if (errorMsg) setErrorMsg('');
                    }}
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
                    onChangeText={(t) => {
                      setPassword(t);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Enter your password"
                    placeholderTextColor={COLORS.textMuted}
                    secureTextEntry={hidePassword}
                    style={styles.input}
                  />
                  <TouchableOpacity onPress={() => setHidePassword((p) => !p)}>
                    <MaterialCommunityIcons
                      name={hidePassword ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={COLORS.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => setRememberMe((v) => !v)}
                  style={styles.rememberRow}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name={rememberMe ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={19}
                    color={rememberMe ? COLORS.violet : COLORS.textMuted}
                  />
                  <Text style={styles.rememberText}>Remember my email</Text>
                </TouchableOpacity>

                <PremiumButton
                  title={submitting ? 'Signing In...' : 'Login'}
                  onPress={handleLogin}
                  loading={submitting}
                />
              </GlassCard>

              <View style={styles.footerRow}>
                <Text style={styles.footerLabel}>New to FixMate AI? </Text>
                <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                  <Text style={styles.footerAction}>Create Account</Text>
                </TouchableOpacity>
              </View>
            </ResponsiveContainer>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <ServerConfigModal visible={serverModal} onClose={() => setServerModal(false)} />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 28,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  brandMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMiniText: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.4,
  },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    gap: 6,
  },
  serverText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.text,
  },
  card: {
    padding: 24,
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  subheading: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginBottom: 20,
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
    marginBottom: 16,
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
    marginBottom: 16,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
    marginTop: -2,
  },
  rememberText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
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
