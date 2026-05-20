import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Linking, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography, Shadows } from '../../src/constants/theme';
import { paymentsApi } from '../../src/services/api';
import { formatCurrency } from '../../src/utils/payment';

export default function GuestPayScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    if (token) loadPayment();
  }, [token]);

  const loadPayment = async () => {
    try {
      const res: any = await paymentsApi.getByToken(token);
      setPayment(res.payment);
      if (res.payment?.status === 'paid') setPaid(true);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Payment not found');
    } finally {
      setLoading(false);
    }
  };

  const openApp = async (appLink: string, appName: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const can = await Linking.canOpenURL(appLink);
    if (can) {
      await Linking.openURL(appLink);
    } else {
      Alert.alert(`${appName} not installed`, 'Please use any UPI app to scan the QR code below.');
    }
  };

  const markPaid = async () => {
    try {
      await paymentsApi.updateStatus(payment.pr_id, 'paid');
      setPaid(true);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.blue} />
        <Text style={[Typography.caption, { marginTop: 16 }]}>Loading payment…</Text>
      </View>
    );
  }

  if (!payment) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 48 }}>😕</Text>
        <Text style={[Typography.h3, { marginTop: 16, textAlign: 'center' }]}>Payment not found</Text>
        <Text style={[Typography.caption, { marginTop: 8, textAlign: 'center' }]}>This link may have expired.</Text>
      </View>
    );
  }

  if (paid) {
    return (
      <View style={styles.center}>
        <Animated.View entering={ZoomIn.duration(500)} style={styles.successIcon}>
          <LinearGradient colors={[Colors.green, '#00B37A']} style={styles.successGrad}>
            <Ionicons name="checkmark" size={56} color="#fff" />
          </LinearGradient>
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(300)} style={[Typography.h1, { marginTop: 24, textAlign: 'center' }]}>
          Payment Done! 🎉
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(400)} style={[Typography.body, { color: Colors.textSecondary, marginTop: 8, textAlign: 'center' }]}>
          {formatCurrency(payment.amount)} paid to {payment.payee_name}
        </Animated.Text>
      </View>
    );
  }

  const upiLink = `upi://pay?pa=${encodeURIComponent(payment.payee_upi)}&pn=${encodeURIComponent(payment.payee_name)}&am=${payment.amount}&cu=INR&tn=${encodeURIComponent(`${payment.bill_title || 'Bill'} via SplitSnap`)}`;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollableContent
        payment={payment}
        upiLink={upiLink}
        onOpenGPay={() => openApp(`intent://upi/pay?pa=${payment.payee_upi}&pn=${payment.payee_name}&am=${payment.amount}&cu=INR#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`, 'GPay')}
        onOpenPhonePe={() => openApp(`intent://upi/pay?pa=${payment.payee_upi}&pn=${payment.payee_name}&am=${payment.amount}&cu=INR#Intent;scheme=upi;package=com.phonepe.app;end`, 'PhonePe')}
        onOpenPaytm={() => openApp(`intent://upi/pay?pa=${payment.payee_upi}&pn=${payment.payee_name}&am=${payment.amount}&cu=INR#Intent;scheme=upi;package=net.one97.paytm;end`, 'Paytm')}
        onOpenUPI={() => openApp(upiLink, 'UPI')}
        onMarkPaid={markPaid}
      />
    </SafeAreaView>
  );
}

function ScrollableContent({ payment, upiLink, onOpenGPay, onOpenPhonePe, onOpenPaytm, onOpenUPI, onMarkPaid }: any) {
  const { ScrollView } = require('react-native');
  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <Animated.View entering={FadeInDown.duration(400)} style={styles.headerWrap}>
        <View style={styles.logoRow}>
          <LinearGradient colors={[Colors.blue, '#1D4ED8']} style={styles.logo}>
            <Text style={{ fontSize: 20 }}>⚡</Text>
          </LinearGradient>
          <Text style={[Typography.h3, { color: Colors.textSecondary }]}>SplitSnap</Text>
        </View>
        <Text style={[Typography.caption, { textAlign: 'center' }]}>
          {payment.payee_name} is requesting payment
        </Text>
      </Animated.View>

      {/* Amount card */}
      <Animated.View entering={FadeInDown.delay(100)} style={styles.amountCard}>
        <LinearGradient colors={[Colors.bgCard, Colors.bgElevated]} style={styles.amountGrad}>
          <Text style={[Typography.caption, { color: Colors.textSecondary }]}>You owe</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 }}>
            <Text style={styles.rupeeSymbol}>₹</Text>
            <Text style={styles.amountText}>{parseFloat(payment.amount).toFixed(2)}</Text>
          </View>
          <Text style={[Typography.caption, { marginTop: 4 }]}>
            For: {payment.bill_title || payment.merchant_name || 'Bill split'}
          </Text>
          <Text style={[Typography.caption, { color: Colors.textTertiary, marginTop: 2 }]}>
            Pay to: {payment.payee_upi}
          </Text>
        </LinearGradient>
      </Animated.View>

      {/* Payment app buttons */}
      <Animated.View entering={FadeInDown.delay(200)} style={styles.appsSection}>
        <Text style={[Typography.label, { marginBottom: Spacing.md }]}>Pay with</Text>

        <View style={styles.appsGrid}>
          <AppButton emoji="🟢" label="GPay" color="#00A94F" onPress={onOpenGPay} />
          <AppButton emoji="🟣" label="PhonePe" color="#5F259F" onPress={onOpenPhonePe} />
          <AppButton emoji="🔵" label="Paytm" color="#00BAF2" onPress={onOpenPaytm} />
          <AppButton emoji="🇮🇳" label="BHIM/UPI" color={Colors.blue} onPress={onOpenUPI} />
        </View>
      </Animated.View>

      {/* QR Code */}
      <Animated.View entering={FadeInDown.delay(300)} style={styles.qrSection}>
        <Text style={[Typography.label, { marginBottom: Spacing.md }]}>Or scan QR</Text>
        <View style={styles.qrCard}>
          <QRCode
            value={upiLink}
            size={200}
            color={Colors.text}
            backgroundColor="transparent"
          />
          <Text style={[Typography.caption, { marginTop: Spacing.md, textAlign: 'center' }]}>
            Scan with any UPI app
          </Text>
        </View>
      </Animated.View>

      {/* Confirm button */}
      <Animated.View entering={FadeInUp.delay(400)} style={styles.confirmWrap}>
        <TouchableOpacity style={styles.confirmBtn} onPress={onMarkPaid}>
          <Ionicons name="checkmark-circle-outline" size={20} color={Colors.green} />
          <Text style={[Typography.bodyBold, { color: Colors.green }]}>I've paid</Text>
        </TouchableOpacity>
        <Text style={[Typography.caption, { textAlign: 'center', marginTop: 8 }]}>
          Tap after completing payment to notify {payment.payee_name}
        </Text>
      </Animated.View>

      <Text style={[Typography.caption, { textAlign: 'center', marginTop: Spacing.xl, color: Colors.textTertiary }]}>
        Powered by SplitSnap · Secure UPI Payment
      </Text>
    </ScrollView>
  );
}

function AppButton({ emoji, label, color, onPress }: { emoji: string; label: string; color: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={[styles.appBtn, { borderColor: color + '44' }]} onPress={onPress} activeOpacity={0.75}>
      <Text style={{ fontSize: 28 }}>{emoji}</Text>
      <Text style={[Typography.captionBold, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  successIcon: { width: 120, height: 120, borderRadius: 40, overflow: 'hidden' },
  successGrad: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: Spacing.xl, paddingBottom: 60, paddingTop: Spacing.xl },
  headerWrap: { alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.xl },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  amountCard: { borderRadius: Radius.xxl, overflow: 'hidden', marginBottom: Spacing.xl, ...Shadows.blue },
  amountGrad: { padding: Spacing.xl, alignItems: 'center', borderRadius: Radius.xxl, borderWidth: 1, borderColor: Colors.border },
  rupeeSymbol: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26, color: Colors.blue, marginTop: 8 },
  amountText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 56, color: Colors.blue, lineHeight: 66 },
  appsSection: { marginBottom: Spacing.xl },
  appsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  appBtn: {
    flex: 1, minWidth: 140, alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl, paddingVertical: Spacing.lg,
    borderWidth: 1,
  },
  qrSection: { marginBottom: Spacing.xl, alignItems: 'center' },
  qrCard: { backgroundColor: Colors.bgCard, borderRadius: Radius.xxl, padding: Spacing.xl, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  confirmWrap: { alignItems: 'center', gap: 4 },
  confirmBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.greenDim, borderRadius: Radius.xl,
    paddingHorizontal: 32, paddingVertical: 14, borderWidth: 1, borderColor: Colors.green + '44',
  },
});
