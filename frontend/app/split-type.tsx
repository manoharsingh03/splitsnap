import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography, Shadows } from '../src/constants/theme';
import { useBillStore } from '../src/store';

const { width } = Dimensions.get('window');

export default function SplitTypeScreen() {
  const { currentBill } = useBillStore();

  const handleSelect = async (type: 'equal' | 'itemwise') => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(`/people-select?type=${type}`);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={Typography.h2}>How to split?</Text>
          <Text style={[Typography.caption, { marginTop: 4 }]}>
            {currentBill?.merchant_name || 'Bill'} · ₹{currentBill?.total?.toFixed(2)}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </Animated.View>

      <View style={styles.cards}>
        {/* Equal Split */}
        <Animated.View entering={FadeInDown.delay(150).duration(500)} style={{ flex: 1 }}>
          <TouchableOpacity onPress={() => handleSelect('equal')} activeOpacity={0.85} style={{ flex: 1 }}>
            <LinearGradient
              colors={[Colors.blue, '#1A56DB']}
              start={[0, 0]} end={[1, 1]}
              style={[styles.card, Shadows.blue]}
            >
              <View style={styles.cardIcon}>
                <Ionicons name="people" size={36} color="#fff" />
              </View>
              <Text style={styles.cardTitle}>Equal Split</Text>
              <Text style={styles.cardDesc}>
                Divide the total equally among everyone. Fast and simple.
              </Text>
              <View style={styles.cardFeatures}>
                {['Auto calculation', 'Tax distributed', 'One tap'].map(f => (
                  <View key={f} style={styles.feature}>
                    <Ionicons name="checkmark-circle" size={14} color="rgba(255,255,255,0.9)" />
                    <Text style={styles.featureText}>{f}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.cardArrow}>
                <Ionicons name="arrow-forward" size={20} color="rgba(255,255,255,0.8)" />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>

        {/* Item-wise Split */}
        <Animated.View entering={FadeInDown.delay(250).duration(500)} style={{ flex: 1 }}>
          <TouchableOpacity onPress={() => handleSelect('itemwise')} activeOpacity={0.85} style={{ flex: 1 }}>
            <View style={[styles.card, styles.itemCard]}>
              <View style={[styles.cardIcon, { backgroundColor: Colors.purple + '33' }]}>
                <Ionicons name="list" size={36} color={Colors.purple} />
              </View>
              <Text style={[styles.cardTitle, { color: Colors.text }]}>Item-wise Split</Text>
              <Text style={[styles.cardDesc, { color: Colors.textSecondary }]}>
                Each person pays for what they ordered. Fair and precise.
              </Text>
              <View style={styles.cardFeatures}>
                {['Per-item assignment', 'Shared items', 'Custom shares'].map(f => (
                  <View key={f} style={styles.feature}>
                    <Ionicons name="checkmark-circle" size={14} color={Colors.purple} />
                    <Text style={[styles.featureText, { color: Colors.textSecondary }]}>{f}</Text>
                  </View>
                ))}
              </View>
              <View style={[styles.cardArrow, { backgroundColor: Colors.purple + '22' }]}>
                <Ionicons name="arrow-forward" size={20} color={Colors.purple} />
              </View>
            </View>
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* Bill summary */}
      <Animated.View entering={FadeInUp.delay(400)} style={styles.billSummary}>
        <View style={styles.summaryRow}>
          <Text style={Typography.caption}>Items</Text>
          <Text style={Typography.captionBold}>{currentBill?.items?.length || 0}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={Typography.caption}>Tax</Text>
          <Text style={Typography.captionBold}>₹{currentBill?.tax?.toFixed(2) || '0.00'}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={[Typography.bodyBold, { color: Colors.text }]}>Total</Text>
          <Text style={[Typography.h3, { color: Colors.blue }]}>₹{currentBill?.total?.toFixed(2) || '0.00'}</Text>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.lg,
  },
  back: { width: 40, height: 40, justifyContent: 'center' },
  cards: { flex: 1, paddingHorizontal: Spacing.xl, gap: Spacing.md, paddingTop: Spacing.md },
  card: { flex: 1, borderRadius: Radius.xxl, padding: Spacing.xl, justifyContent: 'space-between' },
  itemCard: { backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.border },
  cardIcon: { width: 68, height: 68, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  cardTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, color: '#fff', marginBottom: 8 },
  cardDesc: { fontFamily: 'Inter_400Regular', fontSize: 14, color: 'rgba(255,255,255,0.8)', lineHeight: 20 },
  cardFeatures: { gap: 6, marginTop: Spacing.md },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featureText: { fontFamily: 'Inter_400Regular', fontSize: 13, color: 'rgba(255,255,255,0.85)' },
  cardArrow: {
    position: 'absolute', bottom: 20, right: 20,
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center',
  },
  billSummary: {
    marginHorizontal: Spacing.xl, marginBottom: Spacing.xl,
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.base, gap: 8,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
