import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { formatDistanceToNow } from 'date-fns';
import { Colors, Spacing, Radius, Typography } from '../../src/constants/theme';
import { Skeleton, StatusBadge } from '../../src/components/ui';
import { splitsApi } from '../../src/services/api';
import { formatCurrency } from '../../src/utils/payment';

export default function HistoryScreen() {
  const [splits, setSplits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'settled'>('all');

  const loadSplits = useCallback(async () => {
    try {
      const res: any = await splitsApi.list(50);
      setSplits(res?.splits || []);
    } catch {}
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { loadSplits(); }, []);

  const filtered = splits.filter(s => {
    if (filter === 'pending') return parseInt(s.paid_count) < parseInt(s.total_count);
    if (filter === 'settled') return s.status === 'settled' || parseInt(s.paid_count) === parseInt(s.total_count);
    return true;
  });

  const totalCollected = splits.reduce((sum, s) => sum + parseFloat(s.total || 0), 0);

  const FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'pending', label: '⏳ Pending' },
    { key: 'settled', label: '✓ Settled' },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={Typography.h1}>History</Text>
        <TouchableOpacity style={styles.newBtn} onPress={() => router.push('/scan')}>
          <Ionicons name="add" size={22} color={Colors.blue} />
        </TouchableOpacity>
      </View>

      {/* Stats banner */}
      {splits.length > 0 && (
        <Animated.View entering={FadeInDown.duration(400)}>
          <LinearGradient colors={['#0F172A', Colors.bgCard]} style={styles.statsBanner}>
            <View style={styles.statItem}>
              <Text style={[Typography.h2, { color: Colors.blue }]}>{splits.length}</Text>
              <Text style={Typography.caption}>Total splits</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[Typography.h2, { color: Colors.green }]}>{formatCurrency(totalCollected)}</Text>
              <Text style={Typography.caption}>Total amount</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[Typography.h2, { color: Colors.amber }]}>
                {splits.filter(s => s.status !== 'settled').length}
              </Text>
              <Text style={Typography.caption}>Pending</Text>
            </View>
          </LinearGradient>
        </Animated.View>
      )}

      {/* Filter tabs */}
      <View style={styles.filterRow}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterTab, filter === f.key && styles.filterTabActive]}
            onPress={() => setFilter(f.key as any)}
          >
            <Text style={[
              Typography.captionBold,
              { color: filter === f.key ? Colors.blue : Colors.textSecondary },
            ]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={loading ? Array(6).fill(null) : filtered}
        keyExtractor={(item, i) => item?.id || i.toString()}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadSplits(); }} tintColor={Colors.blue} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Text style={{ fontSize: 48 }}>🧾</Text>
              <Text style={[Typography.bodyBold, { marginTop: 16 }]}>
                {filter === 'all' ? 'No splits yet' : `No ${filter} splits`}
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item, index }) => {
          if (!item) return <Skeleton height={88} radius={16} style={{ marginBottom: 10 }} />;
          const paidCount = parseInt(item.paid_count || 0);
          const totalCount = parseInt(item.total_count || 0);
          const settled = paidCount === totalCount && totalCount > 0;
          const pct = totalCount > 0 ? (paidCount / totalCount) * 100 : 0;

          return (
            <Animated.View entering={FadeInDown.delay(index * 50)}>
              <TouchableOpacity
                style={styles.card}
                onPress={() => router.push(`/split-summary?splitId=${item.id}`)}
                activeOpacity={0.8}
              >
                <View style={[styles.iconWrap, { backgroundColor: settled ? Colors.greenDim : Colors.blueDim }]}>
                  <Ionicons
                    name={settled ? 'checkmark-done' : 'receipt-outline'}
                    size={22}
                    color={settled ? Colors.green : Colors.blue}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={Typography.bodyBold} numberOfLines={1}>
                    {item.merchant_name || item.title || 'Bill'}
                  </Text>
                  <Text style={Typography.caption}>
                    {item.split_type === 'equal' ? '⚖️ Equal' : '🎯 Item-wise'} ·{' '}
                    {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                  </Text>
                  {!settled && (
                    <View style={styles.progressBar}>
                      <View style={[styles.progressFill, { width: `${pct}%` }]} />
                    </View>
                  )}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={[Typography.bodyBold, { color: settled ? Colors.green : Colors.text }]}>
                    {formatCurrency(parseFloat(item.total || 0))}
                  </Text>
                  <Text style={Typography.caption}>{paidCount}/{totalCount}</Text>
                </View>
              </TouchableOpacity>
            </Animated.View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, paddingBottom: Spacing.base,
  },
  newBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.blueDim, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.borderActive,
  },
  statsBanner: {
    flexDirection: 'row', marginHorizontal: Spacing.xl, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 4 },
  statDivider: { width: 1, backgroundColor: Colors.border, marginVertical: 4 },
  filterRow: {
    flexDirection: 'row', gap: Spacing.sm,
    paddingHorizontal: Spacing.xl, marginBottom: Spacing.md,
  },
  filterTab: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: Radius.full,
    backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.border,
  },
  filterTabActive: { backgroundColor: Colors.blueDim, borderColor: Colors.borderActive },
  list: { paddingHorizontal: Spacing.xl, paddingBottom: 80 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.base, marginBottom: Spacing.sm,
  },
  iconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  progressBar: { height: 3, backgroundColor: Colors.bgElevated, borderRadius: 2, overflow: 'hidden', marginTop: 2 },
  progressFill: { height: '100%', backgroundColor: Colors.blue, borderRadius: 2 },
  empty: { paddingTop: 80, alignItems: 'center', gap: 8 },
});
