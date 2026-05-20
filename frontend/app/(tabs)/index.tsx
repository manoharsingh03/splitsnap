import React, { useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInRight, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography, Shadows } from '../../src/constants/theme';
import { Avatar, Card, Skeleton, AmountDisplay, StatusBadge } from '../../src/components/ui';
import { useAuthStore, useFeedStore } from '../../src/store';
import { splitsApi, friendsApi } from '../../src/services/api';
import { formatCurrency } from '../../src/utils/payment';
import { formatDistanceToNow } from 'date-fns';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const { user } = useAuthStore();
  const { recentSplits, frequentFriends, setRecentSplits, setFrequentFriends } = useFeedStore();
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  const loadData = useCallback(async () => {
    try {
      const [splitsRes, friendsRes]: any[] = await Promise.all([
        splitsApi.list(8),
        friendsApi.frequent(),
      ]);
      setRecentSplits(splitsRes?.splits || []);
      setFrequentFriends(friendsRes?.friends || []);
    } catch (e) {
      console.log('Load error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, []);

  const onRefresh = () => { setRefreshing(true); loadData(); };

  const handleScan = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/scan');
  };

  const handleUpload = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/scan?mode=gallery');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.blue} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View entering={FadeInDown.duration(500)} style={styles.header}>
          <View>
            <Text style={[Typography.caption, { color: Colors.textSecondary }]}>Hey 👋</Text>
            <Text style={[Typography.h1, { marginTop: 2 }]}>{user?.name?.split(' ')[0] || 'There'}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/(tabs)/profile')}>
            <Avatar name={user?.name} size={44} />
          </TouchableOpacity>
        </Animated.View>

        {/* Hero CTA Buttons */}
        <Animated.View entering={FadeInDown.delay(100).duration(500)} style={styles.ctaRow}>
          {/* Scan Button */}
          <TouchableOpacity style={styles.scanBtn} onPress={handleScan} activeOpacity={0.85}>
            <LinearGradient
              colors={[Colors.blue, '#1D4ED8']}
              start={[0, 0]} end={[1, 1]}
              style={styles.scanBtnGrad}
            >
              <View style={styles.scanIconWrap}>
                <Ionicons name="scan-outline" size={36} color="#fff" />
              </View>
              <Text style={styles.scanTitle}>Scan Bill</Text>
              <Text style={styles.scanSub}>Camera or screenshot</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Upload Button */}
          <TouchableOpacity style={styles.uploadBtn} onPress={handleUpload} activeOpacity={0.85}>
            <View style={styles.uploadInner}>
              <Ionicons name="image-outline" size={28} color={Colors.blue} />
              <Text style={[Typography.bodyBold, { marginTop: 8 }]}>Upload</Text>
              <Text style={[Typography.caption, { textAlign: 'center' }]}>From gallery</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>

        {/* Frequent Friends */}
        {(frequentFriends.length > 0 || loading) && (
          <Animated.View entering={FadeInDown.delay(200).duration(500)} style={styles.section}>
            <Text style={styles.sectionTitle}>Frequent Friends</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md }}>
              {loading
                ? Array(5).fill(0).map((_, i) => (
                    <View key={i} style={{ alignItems: 'center', gap: 8 }}>
                      <Skeleton width={52} height={52} radius={26} />
                      <Skeleton width={48} height={10} radius={4} />
                    </View>
                  ))
                : frequentFriends.map((friend, i) => (
                    <Animated.View key={friend.id} entering={FadeInRight.delay(i * 60)} style={{ alignItems: 'center', gap: 6 }}>
                      <TouchableOpacity>
                        <Avatar name={friend.name} uri={friend.avatar_url} size={52} />
                        <View style={styles.splitCountBadge}>
                          <Text style={{ color: '#fff', fontSize: 9, fontFamily: 'SpaceGrotesk_700Bold' }}>{friend.split_count}</Text>
                        </View>
                      </TouchableOpacity>
                      <Text style={[Typography.caption, { maxWidth: 56, textAlign: 'center' }]} numberOfLines={1}>
                        {friend.name?.split(' ')[0]}
                      </Text>
                    </Animated.View>
                  ))
              }
            </ScrollView>
          </Animated.View>
        )}

        {/* Recent Splits */}
        <Animated.View entering={FadeInDown.delay(300).duration(500)} style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Splits</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/history')}>
              <Text style={[Typography.caption, { color: Colors.blue }]}>See all</Text>
            </TouchableOpacity>
          </View>

          {loading
            ? Array(3).fill(0).map((_, i) => (
                <Skeleton key={i} width="100%" height={80} radius={16} style={{ marginBottom: 10 }} />
              ))
            : recentSplits.length === 0
              ? <EmptyState />
              : recentSplits.map((split, i) => (
                  <Animated.View key={split.id} entering={FadeInDown.delay(i * 80)}>
                    <SplitCard split={split} />
                  </Animated.View>
                ))
          }
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SplitCard({ split }: { any: any }) {
  const paidPct = split.total_count > 0 ? (split.paid_count / split.total_count) * 100 : 0;
  const settled = paidPct === 100;

  return (
    <TouchableOpacity
      style={styles.splitCard}
      onPress={() => router.push(`/split-summary?splitId=${split.id}`)}
      activeOpacity={0.8}
    >
      <View style={[styles.splitIcon, { backgroundColor: settled ? Colors.greenDim : Colors.blueDim }]}>
        <Ionicons name="receipt-outline" size={22} color={settled ? Colors.green : Colors.blue} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={Typography.bodyBold} numberOfLines={1}>{split.merchant_name || split.title || 'Bill'}</Text>
        <Text style={[Typography.caption, { marginTop: 2 }]}>
          {split.total_count} people · {formatDistanceToNow(new Date(split.created_at), { addSuffix: true })}
        </Text>
        {!settled && (
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${paidPct}%` }]} />
          </View>
        )}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={[Typography.bodyBold, { color: Colors.blue }]}>₹{parseFloat(split.total).toFixed(0)}</Text>
        {settled
          ? <Ionicons name="checkmark-circle" size={16} color={Colors.green} />
          : <Text style={Typography.caption}>{split.paid_count}/{split.total_count} paid</Text>
        }
      </View>
    </TouchableOpacity>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <Text style={{ fontSize: 48 }}>🧾</Text>
      <Text style={[Typography.bodyBold, { marginTop: Spacing.md }]}>No splits yet</Text>
      <Text style={[Typography.caption, { textAlign: 'center', marginTop: 6 }]}>
        Scan your first bill to get started
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  scroll: { paddingBottom: 100 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.xl, paddingTop: Spacing.base, paddingBottom: Spacing.lg,
  },
  ctaRow: { flexDirection: 'row', paddingHorizontal: Spacing.xl, gap: Spacing.md, marginBottom: Spacing.xl },
  scanBtn: { flex: 2, borderRadius: Radius.xxl, overflow: 'hidden', ...Shadows.blue },
  scanBtnGrad: { padding: Spacing.xl, minHeight: 160, justifyContent: 'flex-end' },
  scanIconWrap: { marginBottom: Spacing.sm },
  scanTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 22, color: '#fff' },
  scanSub: { fontFamily: 'Inter_400Regular', fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  uploadBtn: { flex: 1, borderRadius: Radius.xxl, overflow: 'hidden', ...Shadows.sm },
  uploadInner: {
    flex: 1, backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.border,
    borderRadius: Radius.xxl, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg, gap: 4,
  },
  section: { paddingHorizontal: Spacing.xl, marginBottom: Spacing.xl },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  sectionTitle: { ...Typography.h3, marginBottom: Spacing.md },
  splitCountBadge: {
    position: 'absolute', bottom: 0, right: 0,
    backgroundColor: Colors.blue, borderRadius: 8, width: 18, height: 18,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Colors.bg,
  },
  splitCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.base, marginBottom: Spacing.sm,
  },
  splitIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  progressBar: { height: 3, backgroundColor: Colors.bgElevated, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: Colors.blue, borderRadius: 2 },
  empty: { alignItems: 'center', paddingVertical: Spacing.xxxl },
});
