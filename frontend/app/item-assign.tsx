import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, Layout } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography } from '../src/constants/theme';
import { Avatar, Button, Card } from '../src/components/ui';
import { useBillStore, useAuthStore } from '../src/store';

export default function ItemAssignScreen() {
  const { currentBill, selectedParticipants, itemAssignments, setItemAssignment } = useBillStore();
  const { user } = useAuthStore();
  const [activeItem, setActiveItem] = useState<string | null>(null);

  if (!currentBill) { router.replace('/'); return null; }

  const allParticipants = [
    { user_id: user?.id, name: user?.name || 'You (me)', phone: user?.phone, avatar_url: user?.avatar_url },
    ...selectedParticipants,
  ];

  const getItemKey = (item: any, idx: number) => item.id || `item_${idx}`;

  const togglePersonForItem = async (itemKey: string, person: any) => {
    await Haptics.selectionAsync();
    const current = itemAssignments[itemKey] || [];
    const personKey = person.user_id || person.guest_phone || person.guest_name;
    const exists = current.some(p => (p.user_id || p.guest_phone || p.guest_name) === personKey);
    if (exists) {
      setItemAssignment(itemKey, current.filter(p => (p.user_id || p.guest_phone || p.guest_name) !== personKey));
    } else {
      setItemAssignment(itemKey, [...current, person]);
    }
  };

  const isPersonSelected = (itemKey: string, person: any) => {
    const current = itemAssignments[itemKey] || [];
    const personKey = person.user_id || person.guest_phone || person.guest_name;
    return current.some(p => (p.user_id || p.guest_phone || p.guest_name) === personKey);
  };

  const selectAll = (itemKey: string) => {
    setItemAssignment(itemKey, [...allParticipants]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const getItemShare = (itemKey: string, item: any) => {
    const count = (itemAssignments[itemKey] || []).length;
    if (!count) return 0;
    return item.total_price / count;
  };

  const getPersonTotal = (person: any) => {
    const personKey = person.user_id || person.guest_phone || person.guest_name;
    let total = 0;
    currentBill.items.forEach((item, idx) => {
      const itemKey = getItemKey(item, idx);
      const assigned = itemAssignments[itemKey] || [];
      const count = assigned.length;
      if (count && assigned.some(p => (p.user_id || p.guest_phone || p.guest_name) === personKey)) {
        total += item.total_price / count;
      }
    });
    return total;
  };

  const unassignedItems = currentBill.items.filter((item, idx) => {
    const key = getItemKey(item, idx);
    return !(itemAssignments[key]?.length > 0);
  });

  const handleContinue = () => {
    if (unassignedItems.length > 0) {
      Alert.alert(
        `${unassignedItems.length} unassigned items`,
        'Some items have no one assigned. Continue anyway?',
        [{ text: 'Review', style: 'cancel' }, { text: 'Continue', onPress: () => router.push('/split-summary?mode=itemwise') }]
      );
    } else {
      router.push('/split-summary?mode=itemwise');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="chevron-back" size={24} color={Colors.text} /></TouchableOpacity>
        <Text style={Typography.h2}>Assign Items</Text>
        <Text style={[Typography.caption, { color: unassignedItems.length ? Colors.amber : Colors.green }]}>
          {unassignedItems.length ? `${unassignedItems.length} left` : '✓ All assigned'}
        </Text>
      </View>

      {/* Person totals */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.personTotals}>
        {allParticipants.map((p, i) => {
          const total = getPersonTotal(p);
          return (
            <View key={i} style={styles.personTotal}>
              <Avatar name={p.name || p.guest_name} size={40} />
              <Text style={[Typography.caption, { marginTop: 4 }]} numberOfLines={1}>{(p.name || p.guest_name || '')?.split(' ')[0]}</Text>
              <Text style={[Typography.captionBold, { color: total > 0 ? Colors.blue : Colors.textTertiary }]}>
                {total > 0 ? `₹${total.toFixed(0)}` : '—'}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {currentBill.items.map((item, idx) => {
          const itemKey = getItemKey(item, idx);
          const assigned = itemAssignments[itemKey] || [];
          const shareAmt = getItemShare(itemKey, item);
          const isOpen = activeItem === itemKey;

          return (
            <Animated.View key={itemKey} entering={FadeInDown.delay(idx * 50)} layout={Layout.springify()}>
              <TouchableOpacity
                style={[styles.itemCard, assigned.length > 0 && styles.itemCardAssigned]}
                onPress={() => setActiveItem(isOpen ? null : itemKey)}
                activeOpacity={0.8}
              >
                <View style={styles.itemHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={Typography.bodyBold} numberOfLines={1}>{item.name}</Text>
                    <Text style={Typography.caption}>
                      {assigned.length ? `${assigned.length} sharing · ₹${shareAmt.toFixed(2)} each` : 'Tap to assign'}
                    </Text>
                  </View>
                  <Text style={[Typography.bodyBold, { color: assigned.length ? Colors.blue : Colors.textTertiary }]}>
                    ₹{parseFloat(item.total_price).toFixed(2)}
                  </Text>
                  <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={Colors.textTertiary} style={{ marginLeft: 8 }} />
                </View>

                {/* Avatars of assigned */}
                {assigned.length > 0 && (
                  <View style={styles.assignedAvatars}>
                    {assigned.slice(0, 6).map((p, i) => (
                      <View key={i} style={{ marginLeft: i > 0 ? -10 : 0 }}>
                        <Avatar name={p.name || p.guest_name} size={28} />
                      </View>
                    ))}
                    {assigned.length > 6 && (
                      <View style={styles.moreCount}>
                        <Text style={{ color: Colors.textSecondary, fontSize: 10 }}>+{assigned.length - 6}</Text>
                      </View>
                    )}
                  </View>
                )}

                {/* Person selector */}
                {isOpen && (
                  <Animated.View entering={FadeInDown.duration(200)} style={styles.peopleSelector}>
                    <TouchableOpacity onPress={() => selectAll(itemKey)} style={styles.selectAllBtn}>
                      <Text style={[Typography.captionBold, { color: Colors.blue }]}>Select all</Text>
                    </TouchableOpacity>
                    {allParticipants.map((person, pi) => {
                      const sel = isPersonSelected(itemKey, person);
                      return (
                        <TouchableOpacity
                          key={pi}
                          style={[styles.personChip, sel && styles.personChipSelected]}
                          onPress={() => togglePersonForItem(itemKey, person)}
                        >
                          <Avatar name={person.name || person.guest_name} size={32} />
                          <Text style={[Typography.captionBold, { flex: 1 }]} numberOfLines={1}>
                            {(person.name || person.guest_name || '')?.split(' ')[0]}{pi === 0 ? ' (you)' : ''}
                          </Text>
                          {sel && <Ionicons name="checkmark-circle" size={18} color={Colors.blue} />}
                        </TouchableOpacity>
                      );
                    })}
                  </Animated.View>
                )}
              </TouchableOpacity>
            </Animated.View>
          );
        })}

        {/* Tax notice */}
        {(currentBill.tax > 0 || currentBill.service_charge > 0) && (
          <Card style={styles.taxNote}>
            <Ionicons name="information-circle-outline" size={18} color={Colors.blue} />
            <Text style={[Typography.caption, { flex: 1 }]}>
              Tax (₹{currentBill.tax.toFixed(2)}) and service charge (₹{currentBill.service_charge.toFixed(2)}) will be distributed proportionally.
            </Text>
          </Card>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button title="Calculate Split →" onPress={handleContinue} size="lg" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md },
  personTotals: { paddingHorizontal: Spacing.xl, gap: Spacing.md, paddingBottom: Spacing.md },
  personTotal: { alignItems: 'center', gap: 4, minWidth: 60 },
  scroll: { paddingHorizontal: Spacing.xl, paddingBottom: 120 },
  itemCard: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.base,
    marginBottom: Spacing.sm,
  },
  itemCardAssigned: { borderColor: Colors.blue + '55', backgroundColor: Colors.blueDim },
  itemHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  assignedAvatars: { flexDirection: 'row', marginTop: Spacing.sm, paddingLeft: Spacing.sm },
  moreCount: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.bgElevated, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  peopleSelector: { marginTop: Spacing.md, gap: 6, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.md },
  selectAllBtn: { alignSelf: 'flex-end', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: Colors.blueDim, borderRadius: Radius.full },
  personChip: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 8, paddingHorizontal: 10, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border },
  personChipSelected: { borderColor: Colors.blue, backgroundColor: Colors.blueDim },
  taxNote: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start', marginTop: Spacing.md },
  footer: { padding: Spacing.xl, paddingBottom: 32, borderTopWidth: 1, borderTopColor: Colors.border },
});
