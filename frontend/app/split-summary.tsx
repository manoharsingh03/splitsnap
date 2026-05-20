import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Share, Alert, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography, Shadows } from '../src/constants/theme';
import { Avatar, Button, Card, StatusBadge, AmountDisplay, Divider } from '../src/components/ui';
import { useBillStore, useAuthStore } from '../src/store';
import { splitsApi, paymentsApi } from '../src/services/api';
import { openBestPaymentApp, formatCurrency } from '../src/utils/payment';

export default function SplitSummaryScreen() {
  const { mode, splitId: existingSplitId } = useLocalSearchParams<{ mode?: string; splitId?: string }>();
  const { currentBill, selectedParticipants, itemAssignments, setSplitId, currentSplitId, clearBill } = useBillStore();
  const { user } = useAuthStore();
  const [split, setSplit] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [requesting, setRequesting] = useState<string | null>(null);

  useEffect(() => {
    if (existingSplitId) {
      loadExistingSplit(existingSplitId);
    } else if (mode) {
      createSplit();
    }
  }, []);

  const loadExistingSplit = async (id: string) => {
    try {
      const res: any = await splitsApi.get(id);
      setSplit(res.split);
      setParticipants(res.participants || []);
      setSplitId(id);
      if (res.participants?.some((p: any) => p.payment_request_id)) {
        setPaymentRequests(res.participants.map((p: any) => ({
          participant_id: p.id,
          payment_request: { id: p.payment_request_id, gpay_link: p.gpay_link, phonepe_link: p.phonepe_link, paytm_link: p.paytm_link, upi_deep_link: p.upi_deep_link, qr_code_url: p.qr_code_url, share_url: p.share_url, status: p.payment_status },
        })));
      }
    } catch (err) {
      Alert.alert('Error', 'Could not load split');
    } finally {
      setLoading(false);
    }
  };

  const createSplit = async () => {
    if (!currentBill) return;
    try {
      let res: any;
      if (mode === 'equal') {
        res = await splitsApi.createEqual({
          bill_id: currentBill.id,
          participants: selectedParticipants.map(p => ({
            user_id: p.user_id,
            guest_name: p.guest_name,
            guest_phone: p.guest_phone,
          })),
        });
      } else {
        // Build assignments from itemAssignments store
        const assignments = currentBill.items.map((item, idx) => {
          const key = item.id || `item_${idx}`;
          return { bill_item_id: item.id, consumers: (itemAssignments[key] || []) };
        }).filter(a => a.consumers.length > 0);

        res = await splitsApi.createItemwise({
          bill_id: currentBill.id,
          assignments,
          participants: selectedParticipants.map(p => ({
            user_id: p.user_id,
            guest_name: p.guest_name,
            guest_phone: p.guest_phone,
          })),
        });
      }

      setSplit(res.split);
      setParticipants(res.participants || []);
      setSplitId(res.split.id);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to create split');
    } finally {
      setLoading(false);
    }
  };

  const generatePayments = async () => {
    if (!currentSplitId && !split?.id) return;
    const sid = currentSplitId || split.id;
    setGenerating(true);
    try {
      const res: any = await paymentsApi.generate(sid);
      setPaymentRequests(res.payment_requests || []);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to generate payment links');
    } finally {
      setGenerating(false);
    }
  };

  const handleRequestPayment = async (participantId: string, name: string) => {
    const pr = paymentRequests.find(r => r.participant_id === participantId);
    if (!pr?.payment_request) { Alert.alert('Generate payment links first'); return; }

    setRequesting(participantId);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const links = pr.payment_request;
    const opened = await openBestPaymentApp(links);
    if (!opened) {
      Alert.alert(
        `Request from ${name}`,
        `Share link: ${links.share_url}`,
        [
          { text: 'Copy Link', onPress: () => { /* clipboard */ } },
          { text: 'Share', onPress: () => Share.share({ message: `Pay ₹${participants.find(p => p.id === participantId)?.amount?.toFixed(2)} via SplitSnap: ${links.share_url}` }) },
          { text: 'OK' }
        ]
      );
    }
    setRequesting(null);
  };

  const handleShareLink = async (p: any) => {
    const pr = paymentRequests.find(r => r.participant_id === p.id);
    const shareUrl = pr?.payment_request?.share_url || '';
    const amount = formatCurrency(p.amount);
    await Share.share({
      message: `Hey ${p.name || p.guest_name}! Please pay ${amount} for ${currentBill?.merchant_name || 'our bill'} via SplitSnap: ${shareUrl}`,
    });
  };

  const handleRequestAll = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const pending = participants.filter(p => p.status !== 'paid');
    for (const p of pending) {
      const pr = paymentRequests.find(r => r.participant_id === p.id);
      if (pr?.payment_request?.share_url) {
        await Share.share({
          message: `Hey ${p.name || p.guest_name}! Please pay ${formatCurrency(p.amount)} via SplitSnap: ${pr.payment_request.share_url}`,
        });
        break; // Share one at a time for UX
      }
    }
  };

  const totalPaid = participants.reduce((s, p) => p.status === 'paid' ? s + p.amount : s, 0);
  const totalPending = participants.reduce((s, p) => p.status !== 'paid' ? s + p.amount : s, 0);
  const allPaid = participants.length > 0 && participants.every(p => p.status === 'paid');

  if (loading) {
    return (
      <View style={styles.loadingScreen}>
        <Animated.View entering={ZoomIn.duration(400)} style={styles.loadingCard}>
          <Text style={{ fontSize: 48 }}>⚡</Text>
          <Text style={[Typography.h3, { marginTop: Spacing.md, textAlign: 'center' }]}>Calculating split…</Text>
        </Animated.View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="chevron-back" size={24} color={Colors.text} /></TouchableOpacity>
        <Text style={Typography.h2}>Split Summary</Text>
        <TouchableOpacity onPress={() => { clearBill(); router.replace('/(tabs)'); }}>
          <Text style={[Typography.captionBold, { color: Colors.blue }]}>Done</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Bill total hero */}
        <Animated.View entering={FadeInDown.duration(400)}>
          <LinearGradient colors={[Colors.bgCard, Colors.bgElevated]} style={styles.heroCard}>
            {allPaid && (
              <View style={styles.settledBanner}>
                <Text style={{ color: Colors.green, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 13 }}>🎉 All settled!</Text>
              </View>
            )}
            <Text style={Typography.caption}>{currentBill?.merchant_name || split?.bill?.merchant_name || 'Bill'}</Text>
            <AmountDisplay amount={currentBill?.total || split?.bill?.total || 0} size="lg" color={Colors.blue} />
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={[Typography.h3, { color: Colors.green }]}>{formatCurrency(totalPaid)}</Text>
                <Text style={Typography.caption}>Collected</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={[Typography.h3, { color: Colors.amber }]}>{formatCurrency(totalPending)}</Text>
                <Text style={Typography.caption}>Pending</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={[Typography.h3]}>{participants.length}</Text>
                <Text style={Typography.caption}>People</Text>
              </View>
            </View>

            {/* Progress bar */}
            <View style={styles.progressWrap}>
              <View style={[styles.progressFill, { width: `${participants.length ? (totalPaid / (totalPaid + totalPending)) * 100 : 0}%` }]} />
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Generate payment links button */}
        {!paymentRequests.length && !allPaid && (
          <Animated.View entering={FadeInDown.delay(150)}>
            <Button
              title={generating ? 'Generating links…' : '⚡ Generate Payment Links'}
              onPress={generatePayments}
              loading={generating}
              size="lg"
              style={{ marginBottom: Spacing.xl }}
            />
          </Animated.View>
        )}

        {/* Participants */}
        <Text style={[Typography.h3, { marginBottom: Spacing.md }]}>Breakdown</Text>
        {participants.map((p, i) => {
          const pr = paymentRequests.find(r => r.participant_id === p.id);
          const isPaid = p.status === 'paid';
          return (
            <Animated.View key={p.id} entering={FadeInDown.delay(i * 60)}>
              <Card style={[styles.participantCard, isPaid && styles.participantPaid]}>
                <View style={styles.participantRow}>
                  <Avatar name={p.name || p.guest_name} uri={p.avatar_url} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={Typography.bodyBold}>{p.name || p.guest_name || p.guest_phone || 'Guest'}</Text>
                    {p.upi_id && <Text style={[Typography.caption, { color: Colors.green }]}>✓ {p.upi_id}</Text>}
                    <StatusBadge status={p.status || 'pending'} />
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[Typography.h3, { color: isPaid ? Colors.green : Colors.text }]}>
                      {formatCurrency(p.amount)}
                    </Text>
                    {p.tax_share > 0 && <Text style={Typography.caption}>incl. ₹{p.tax_share?.toFixed(2)} tax</Text>}
                  </View>
                </View>

                {!isPaid && pr?.payment_request && (
                  <View style={styles.paymentBtns}>
                    <TouchableOpacity
                      style={styles.gpayBtn}
                      onPress={() => { if (pr.payment_request.gpay_link) Linking.openURL(pr.payment_request.gpay_link); }}
                    >
                      <Text style={styles.payBtnText}>GPay</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.gpayBtn, { backgroundColor: Colors.purple + '22', borderColor: Colors.purple + '44' }]}
                      onPress={() => { if (pr.payment_request.phonepe_link) Linking.openURL(pr.payment_request.phonepe_link); }}
                    >
                      <Text style={[styles.payBtnText, { color: Colors.purple }]}>PhonePe</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.gpayBtn, { backgroundColor: Colors.blue + '22', borderColor: Colors.blue + '44' }]}
                      onPress={() => handleShareLink(p)}
                    >
                      <Ionicons name="share-outline" size={14} color={Colors.blue} />
                      <Text style={[styles.payBtnText, { color: Colors.blue }]}>Share</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {!isPaid && !pr?.payment_request && (
                  <TouchableOpacity
                    style={styles.requestBtn}
                    onPress={() => handleRequestPayment(p.id, p.name || p.guest_name)}
                  >
                    <Text style={[Typography.captionBold, { color: Colors.blue }]}>Request ₹{formatCurrency(p.amount)}</Text>
                  </TouchableOpacity>
                )}
              </Card>
            </Animated.View>
          );
        })}

        {/* Quick actions */}
        <Animated.View entering={FadeInUp.delay(400)} style={styles.actions}>
          <TouchableOpacity style={styles.actionBtn} onPress={handleRequestAll}>
            <Ionicons name="send-outline" size={20} color={Colors.blue} />
            <Text style={[Typography.captionBold, { color: Colors.blue }]}>Request All</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => Share.share({ message: `Split at ${currentBill?.merchant_name} · Total: ${formatCurrency(currentBill?.total || 0)}` })}>
            <Ionicons name="share-social-outline" size={20} color={Colors.text} />
            <Text style={Typography.captionBold}>Share</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => { clearBill(); router.replace('/(tabs)'); }}>
            <Ionicons name="home-outline" size={20} color={Colors.text} />
            <Text style={Typography.captionBold}>Home</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  loadingScreen: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' },
  loadingCard: { alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md },
  scroll: { paddingHorizontal: Spacing.xl, paddingBottom: 60 },
  heroCard: {
    borderRadius: Radius.xxl, padding: Spacing.xl, marginBottom: Spacing.xl,
    borderWidth: 1, borderColor: Colors.border, gap: Spacing.md, overflow: 'hidden',
  },
  settledBanner: { backgroundColor: Colors.greenDim, borderRadius: Radius.full, paddingHorizontal: 16, paddingVertical: 6, alignSelf: 'flex-start' },
  statsRow: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statDivider: { width: 1, height: 40, backgroundColor: Colors.border },
  progressWrap: { height: 4, backgroundColor: Colors.bgElevated, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: Colors.green, borderRadius: 2 },
  participantCard: { marginBottom: Spacing.sm, gap: Spacing.sm },
  participantPaid: { borderColor: Colors.green + '44', backgroundColor: Colors.greenDim },
  participantRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  paymentBtns: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  gpayBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.greenDim, borderRadius: Radius.full,
    paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: Colors.green + '44',
  },
  payBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: Colors.green },
  requestBtn: {
    backgroundColor: Colors.blueDim, borderRadius: Radius.lg,
    paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: Colors.borderActive,
  },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.lg },
  actionBtn: {
    flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl, paddingVertical: Spacing.md,
    borderWidth: 1, borderColor: Colors.border,
  },
});
