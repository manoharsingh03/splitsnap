import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, StyleSheet, KeyboardAvoidingView,
  Platform, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Colors, Typography, Spacing, Radius } from '../../src/constants/theme';
import { Button } from '../../src/components/ui';
import { useAuthStore } from '../../src/store';
import { authApi } from '../../src/services/api';

// NOTE: In production, integrate Firebase Auth SDK for real OTP.
// This uses a simplified flow for demo purposes.

export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmResult, setConfirmResult] = useState<any>(null);
  const setUser = useAuthStore((s) => s.setUser);
  const otpRefs = useRef<TextInput[]>([]);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);

  const handleSendOTP = async () => {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 10) { setError('Enter valid phone number'); return; }
    setLoading(true);
    setError('');
    try {
      // In production: firebase.auth().signInWithPhoneNumber(`+91${cleaned}`)
      // For demo, we simulate OTP sent
      await new Promise(r => setTimeout(r, 1200));
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStep('otp');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOTPDigit = (val: string, idx: number) => {
    const digits = [...otpDigits];
    digits[idx] = val;
    setOtpDigits(digits);
    if (val && idx < 5) otpRefs.current[idx + 1]?.focus();
    if (!val && idx > 0) otpRefs.current[idx - 1]?.focus();
    if (digits.every(d => d) && digits.join('').length === 6) {
      verifyOTP(digits.join(''));
    }
  };

  const verifyOTP = async (code: string) => {
    setLoading(true);
    setError('');
    try {
      // In production: const result = await confirmResult.confirm(code)
      // Then: authApi.verifyOTP(await result.user.getIdToken(), phone)
      // For demo, mock a successful auth:
      const mockIdToken = 'demo_token_' + Date.now();
      const res: any = await authApi.verifyOTP(mockIdToken, `+91${phone.replace(/\D/g, '')}`, '');
      await setUser(res.user, res.token);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError('Invalid OTP. Please try again.');
      setOtpDigits(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={[Colors.bg, '#0A0F1E']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View style={styles.container}>
            {/* Logo */}
            <Animated.View entering={FadeInDown.delay(100).duration(600)} style={styles.logoArea}>
              <LinearGradient colors={[Colors.blue, '#1D4ED8']} style={styles.logoIcon}>
                <Text style={styles.logoEmoji}>⚡</Text>
              </LinearGradient>
              <Text style={styles.appName}>SplitSnap</Text>
              <Text style={styles.tagline}>Split bills. Instantly.</Text>
            </Animated.View>

            {/* Form */}
            <Animated.View entering={FadeInUp.delay(300).duration(600)} style={styles.card}>
              {step === 'phone' ? (
                <>
                  <Text style={styles.label}>Mobile Number</Text>
                  <View style={styles.phoneRow}>
                    <View style={styles.countryCode}><Text style={styles.flag}>🇮🇳 +91</Text></View>
                    <TextInput
                      style={styles.phoneInput}
                      value={phone}
                      onChangeText={setPhone}
                      placeholder="98765 43210"
                      placeholderTextColor={Colors.textTertiary}
                      keyboardType="phone-pad"
                      maxLength={10}
                      autoFocus
                    />
                  </View>
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <Button
                    title={loading ? 'Sending…' : 'Send OTP'}
                    onPress={handleSendOTP}
                    loading={loading}
                    style={{ marginTop: Spacing.lg }}
                  />
                  <Text style={styles.terms}>By continuing, you agree to our Terms & Privacy Policy</Text>
                </>
              ) : (
                <>
                  <Text style={styles.label}>Enter OTP sent to +91 {phone}</Text>
                  <View style={styles.otpRow}>
                    {otpDigits.map((digit, idx) => (
                      <TextInput
                        key={idx}
                        ref={(r) => { if (r) otpRefs.current[idx] = r; }}
                        style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
                        value={digit}
                        onChangeText={(v) => handleOTPDigit(v, idx)}
                        keyboardType="numeric"
                        maxLength={1}
                        selectTextOnFocus
                        autoFocus={idx === 0}
                      />
                    ))}
                  </View>
                  {loading && <ActivityIndicator color={Colors.blue} style={{ marginTop: 16 }} />}
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <TouchableOpacity onPress={() => setStep('phone')} style={{ marginTop: 20, alignItems: 'center' }}>
                    <Text style={{ ...Typography.caption, color: Colors.blue }}>← Change number</Text>
                  </TouchableOpacity>
                </>
              )}
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: Spacing.xl, gap: Spacing.xl },
  logoArea: { alignItems: 'center', gap: Spacing.sm },
  logoIcon: { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  logoEmoji: { fontSize: 40 },
  appName: { ...Typography.display, fontSize: 38, letterSpacing: -1 },
  tagline: { ...Typography.body, color: Colors.textSecondary },
  card: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.xxl,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.xl,
  },
  label: { ...Typography.bodyBold, marginBottom: Spacing.md, color: Colors.textSecondary },
  phoneRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  countryCode: {
    backgroundColor: Colors.bgElevated, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 14, borderWidth: 1, borderColor: Colors.border,
  },
  flag: { ...Typography.bodyMd, color: Colors.text },
  phoneInput: {
    flex: 1, backgroundColor: Colors.bgElevated, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 14,
    ...Typography.bodyMd, color: Colors.text, borderWidth: 1, borderColor: Colors.border,
    fontSize: 18, letterSpacing: 1,
  },
  error: { ...Typography.caption, color: Colors.red, marginTop: Spacing.sm },
  terms: { ...Typography.caption, color: Colors.textTertiary, textAlign: 'center', marginTop: Spacing.lg, lineHeight: 18 },
  otpRow: { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  otpBox: {
    width: 48, height: 56, backgroundColor: Colors.bgElevated, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border, textAlign: 'center',
    fontFamily: 'SpaceGrotesk_700Bold', fontSize: 22, color: Colors.text,
  },
  otpBoxFilled: { borderColor: Colors.blue, backgroundColor: Colors.blueDim },
});
