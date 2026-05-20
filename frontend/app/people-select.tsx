import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Contacts from 'expo-contacts';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography } from '../src/constants/theme';
import { Avatar, Button } from '../src/components/ui';
import { useBillStore, useAuthStore } from '../src/store';
import { friendsApi, authApi } from '../src/services/api';

export default function PeopleSelectScreen() {
  const { type } = useLocalSearchParams<{ type: 'equal' | 'itemwise' }>();
  const { user } = useAuthStore();
  const { selectedParticipants, addParticipant, removeParticipant, setParticipants, currentBill } = useBillStore();
  const [friends, setFriends] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [tab, setTab] = useState<'friends' | 'contacts' | 'manual'>('friends');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFriends();
  }, []);

  const loadFriends = async () => {
    try {
      const res: any = await friendsApi.frequent();
      setFriends(res?.friends || []);
    } catch {}
    setLoading(false);
  };

  const loadContacts = async () => {
    const { status } = await Contacts.requestPermissionsAsync();
    if (status !== 'granted') return;
    const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers] });
    setContacts(data.filter(c => c.phoneNumbers?.length).slice(0, 100));
  };

  useEffect(() => {
    if (tab === 'contacts' && !contacts.length) loadContacts();
  }, [tab]);

  const isSelected = (id: string) => selectedParticipants.some(p => (p.user_id || p.guest_phone || p.guest_name) === id);

  const toggleFriend = async (friend: any) => {
    await Haptics.selectionAsync();
    const id = friend.id;
    if (isSelected(id)) {
      removeParticipant(id);
    } else {
      addParticipant({ user_id: friend.id, name: friend.name, phone: friend.phone, avatar_url: friend.avatar_url, upi_id: friend.upi_id });
    }
  };

  const toggleContact = async (contact: any) => {
    const phone = contact.phoneNumbers?.[0]?.number?.replace(/\D/g, '');
    if (!phone) return;
    await Haptics.selectionAsync();
    if (isSelected(phone)) {
      removeParticipant(phone);
    } else {
      // Try to find registered user
      try {
        const res: any = await authApi.searchUsers(phone);
        const registeredUser = res?.users?.[0];
        if (registeredUser) {
          addParticipant({ user_id: registeredUser.id, name: registeredUser.name, phone: registeredUser.phone, upi_id: registeredUser.upi_id });
        } else {
          addParticipant({ guest_name: contact.name, guest_phone: phone });
        }
      } catch {
        addParticipant({ guest_name: contact.name, guest_phone: phone });
      }
    }
  };

  const addGuest = () => {
    if (!guestName && !guestPhone) { Alert.alert('Enter name or phone'); return; }
    const id = guestPhone || guestName;
    if (isSelected(id)) return;
    addParticipant({ guest_name: guestName, guest_phone: guestPhone || undefined });
    setGuestName(''); setGuestPhone('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleContinue = async () => {
    if (!selectedParticipants.length) { Alert.alert('Select at least 1 person'); return; }
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (type === 'equal') {
      router.push('/split-summary?mode=equal');
    } else {
      router.push('/item-assign');
    }
  };

  const filteredFriends = friends.filter(f => f.name?.toLowerCase().includes(search.toLowerCase()) || f.phone?.includes(search));
  const filteredContacts = contacts.filter(c => c.name?.toLowerCase().includes(search.toLowerCase()) || c.phoneNumbers?.[0]?.number?.includes(search));

  const TABS = [{ key: 'friends', label: '⭐ Friends' }, { key: 'contacts', label: '📱 Contacts' }, { key: 'manual', label: '+ Manual' }];

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}><Ionicons name="chevron-back" size={24} color={Colors.text} /></TouchableOpacity>
          <Text style={Typography.h2}>Add People</Text>
          <View style={[styles.countBadge, selectedParticipants.length > 0 ? styles.countBadgeActive : null]}>
            <Text style={{ color: Colors.text, fontSize: 13, fontFamily: 'SpaceGrotesk_700Bold' }}>{selectedParticipants.length}</Text>
          </View>
        </View>

        {/* Selected chips */}
        {selectedParticipants.length > 0 && (
          <Animated.View entering={FadeInDown.duration(300)}>
            <FlatList
              horizontal
              data={selectedParticipants}
              keyExtractor={(_, i) => i.toString()}
              contentContainerStyle={styles.chips}
              showsHorizontalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.chip}
                  onPress={() => removeParticipant(item.user_id || item.guest_phone || item.guest_name || '')}
                >
                  <Avatar name={item.name || item.guest_name} size={28} />
                  <Text style={[Typography.caption, { maxWidth: 60 }]} numberOfLines={1}>{item.name || item.guest_name || item.guest_phone}</Text>
                  <Ionicons name="close-circle" size={14} color={Colors.textTertiary} />
                </TouchableOpacity>
              )}
            />
          </Animated.View>
        )}

        {/* Tabs */}
        <View style={styles.tabs}>
          {TABS.map(t => (
            <TouchableOpacity key={t.key} style={[styles.tab, tab === t.key && styles.tabActive]} onPress={() => setTab(t.key as any)}>
              <Text style={[Typography.captionBold, { color: tab === t.key ? Colors.blue : Colors.textSecondary }]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Search */}
        {tab !== 'manual' && (
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color={Colors.textTertiary} style={{ marginLeft: 12 }} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder={tab === 'friends' ? 'Search friends…' : 'Search contacts…'}
              placeholderTextColor={Colors.textTertiary}
            />
          </View>
        )}

        {/* Content */}
        <View style={{ flex: 1 }}>
          {tab === 'friends' && (
            <FlatList
              data={filteredFriends}
              keyExtractor={i => i.id}
              contentContainerStyle={styles.list}
              ListEmptyComponent={
                <View style={styles.empty}>
                  <Text style={Typography.caption}>No friends yet. Add them after splitting!</Text>
                </View>
              }
              renderItem={({ item }) => (
                <PersonRow
                  name={item.name}
                  sub={item.phone}
                  upi_id={item.upi_id}
                  selected={isSelected(item.id)}
                  onPress={() => toggleFriend(item)}
                />
              )}
            />
          )}
          {tab === 'contacts' && (
            <FlatList
              data={filteredContacts}
              keyExtractor={i => i.id}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => {
                const phone = item.phoneNumbers?.[0]?.number?.replace(/\D/g, '');
                return (
                  <PersonRow
                    name={item.name}
                    sub={phone}
                    selected={isSelected(phone)}
                    onPress={() => toggleContact(item)}
                  />
                );
              }}
            />
          )}
          {tab === 'manual' && (
            <View style={styles.manualForm}>
              <Text style={[Typography.bodyBold, { marginBottom: Spacing.md }]}>Add guest manually</Text>
              <TextInput
                style={styles.manualInput}
                value={guestName}
                onChangeText={setGuestName}
                placeholder="Name"
                placeholderTextColor={Colors.textTertiary}
              />
              <TextInput
                style={styles.manualInput}
                value={guestPhone}
                onChangeText={setGuestPhone}
                placeholder="Phone (optional)"
                placeholderTextColor={Colors.textTertiary}
                keyboardType="phone-pad"
              />
              <Button title="Add Person" onPress={addGuest} variant="secondary" />
            </View>
          )}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Button
            title={selectedParticipants.length ? `Continue with ${selectedParticipants.length} people →` : 'Select people to continue'}
            onPress={handleContinue}
            disabled={!selectedParticipants.length}
            size="lg"
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function PersonRow({ name, sub, upi_id, selected, onPress }: any) {
  return (
    <TouchableOpacity style={[styles.personRow, selected && styles.personRowSelected]} onPress={onPress} activeOpacity={0.75}>
      <Avatar name={name} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={Typography.bodyMd}>{name}</Text>
        {sub && <Text style={Typography.caption}>{sub}</Text>}
        {upi_id && <Text style={[Typography.caption, { color: Colors.green }]}>✓ UPI linked</Text>}
      </View>
      <View style={[styles.checkbox, selected && styles.checkboxSelected]}>
        {selected && <Ionicons name="checkmark" size={16} color="#fff" />}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md },
  countBadge: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.bgElevated, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border },
  countBadgeActive: { backgroundColor: Colors.blue },
  chips: { paddingHorizontal: Spacing.xl, gap: Spacing.sm, paddingBottom: Spacing.md },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.bgCard, borderRadius: Radius.full, paddingRight: 10, paddingLeft: 4, paddingVertical: 4, borderWidth: 1, borderColor: Colors.border },
  tabs: { flexDirection: 'row', marginHorizontal: Spacing.xl, backgroundColor: Colors.bgCard, borderRadius: Radius.lg, padding: 3, gap: 3, marginBottom: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radius.md },
  tabActive: { backgroundColor: Colors.bgElevated },
  searchWrap: { flexDirection: 'row', alignItems: 'center', marginHorizontal: Spacing.xl, backgroundColor: Colors.bgCard, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.md },
  searchInput: { flex: 1, paddingHorizontal: Spacing.sm, paddingVertical: 12, color: Colors.text, fontFamily: 'Inter_400Regular', fontSize: 15 },
  list: { paddingHorizontal: Spacing.xl, gap: Spacing.sm, paddingBottom: 100 },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.bgCard, borderRadius: Radius.xl, padding: Spacing.base, borderWidth: 1, borderColor: Colors.border },
  personRowSelected: { borderColor: Colors.blue, backgroundColor: Colors.blueDim },
  checkbox: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: Colors.blue, borderColor: Colors.blue },
  empty: { padding: Spacing.xxxl, alignItems: 'center' },
  manualForm: { padding: Spacing.xl, gap: Spacing.md },
  manualInput: { backgroundColor: Colors.bgCard, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.base, paddingVertical: 14, color: Colors.text, fontFamily: 'Inter_400Regular', fontSize: 15 },
  footer: { padding: Spacing.xl, paddingBottom: 32, borderTopWidth: 1, borderTopColor: Colors.border },
});
