import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, RefreshControl, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography } from '../../src/constants/theme';
import { Avatar, Skeleton } from '../../src/components/ui';
import { friendsApi, authApi } from '../../src/services/api';

export default function FriendsScreen() {
  const [friends, setFriends] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [tab, setTab] = useState<'friends' | 'groups'>('friends');

  const load = useCallback(async () => {
    try {
      const res: any = await friendsApi.list();
      setFriends(res?.friends || []);
    } catch {}
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, []);

  const handleSearch = async (val: string) => {
    setSearch(val);
    if (val.length >= 3) {
      try {
        const res: any = await authApi.searchUsers(val);
        setSearchResults(res?.users || []);
      } catch {}
    } else {
      setSearchResults([]);
    }
  };

  const addFriend = async (userId: string, name: string) => {
    try {
      await friendsApi.add(userId);
      Alert.alert('Added!', `${name} added to friends.`);
      setSearchResults(prev => prev.filter(u => u.id !== userId));
      load();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const removeFriend = (friendId: string, name: string) => {
    Alert.alert('Remove friend', `Remove ${name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          await friendsApi.remove(friendId);
          setFriends(prev => prev.filter(f => f.id !== friendId));
        },
      },
    ]);
  };

  const filtered = friends.filter(f =>
    f.name?.toLowerCase().includes(search.toLowerCase()) || f.phone?.includes(search)
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={Typography.h1}>Friends</Text>
        <View style={styles.countBadge}>
          <Text style={{ color: Colors.blue, fontSize: 13, fontFamily: 'SpaceGrotesk_700Bold' }}>{friends.length}</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={Colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={handleSearch}
            placeholder="Search by name or phone…"
            placeholderTextColor={Colors.textTertiary}
            keyboardType="default"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => { setSearch(''); setSearchResults([]); }}>
              <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Search results */}
      {searchResults.length > 0 && (
        <Animated.View entering={FadeInDown.duration(300)} style={styles.searchResults}>
          <Text style={[Typography.label, { marginBottom: 8, paddingHorizontal: Spacing.xl }]}>Found on SplitSnap</Text>
          {searchResults.map(user => (
            <View key={user.id} style={styles.searchResultRow}>
              <Avatar name={user.name} uri={user.avatar_url} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={Typography.bodyMd}>{user.name}</Text>
                <Text style={Typography.caption}>{user.phone}</Text>
                {user.upi_id && <Text style={[Typography.caption, { color: Colors.green }]}>✓ UPI linked</Text>}
              </View>
              <TouchableOpacity
                style={styles.addBtn}
                onPress={() => addFriend(user.id, user.name)}
              >
                <Ionicons name="person-add" size={16} color={Colors.blue} />
                <Text style={[Typography.captionBold, { color: Colors.blue }]}>Add</Text>
              </TouchableOpacity>
            </View>
          ))}
        </Animated.View>
      )}

      <FlatList
        data={loading ? Array(5).fill(null) : filtered}
        keyExtractor={(item, i) => item?.id || i.toString()}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Colors.blue} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Text style={{ fontSize: 48 }}>👥</Text>
              <Text style={[Typography.bodyBold, { marginTop: 16 }]}>No friends yet</Text>
              <Text style={[Typography.caption, { textAlign: 'center', marginTop: 8 }]}>
                Search by phone number to add friends from SplitSnap
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item, index }) => {
          if (!item) return (
            <View style={styles.friendRow}>
              <Skeleton width={44} height={44} radius={22} />
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton width={120} height={14} />
                <Skeleton width={80} height={12} />
              </View>
            </View>
          );

          return (
            <Animated.View entering={FadeInDown.delay(index * 40)}>
              <TouchableOpacity style={styles.friendRow} activeOpacity={0.8}>
                <Avatar name={item.name} uri={item.avatar_url} size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={Typography.bodyBold}>{item.nickname || item.name}</Text>
                  <Text style={Typography.caption}>{item.phone}</Text>
                  {item.upi_id && <Text style={[Typography.caption, { color: Colors.green, marginTop: 2 }]}>✓ UPI ready</Text>}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  {item.split_count > 0 && (
                    <View style={styles.splitCountBadge}>
                      <Text style={{ color: Colors.blue, fontSize: 11, fontFamily: 'SpaceGrotesk_700Bold' }}>
                        {item.split_count} splits
                      </Text>
                    </View>
                  )}
                  <TouchableOpacity onPress={() => removeFriend(item.id, item.name)}>
                    <Ionicons name="ellipsis-horizontal" size={20} color={Colors.textTertiary} />
                  </TouchableOpacity>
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
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, paddingBottom: Spacing.base,
  },
  countBadge: {
    backgroundColor: Colors.blueDim, borderRadius: Radius.full,
    paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: Colors.borderActive,
  },
  searchRow: { paddingHorizontal: Spacing.xl, marginBottom: Spacing.md },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md, paddingVertical: 2,
  },
  searchInput: { flex: 1, paddingVertical: 12, color: Colors.text, fontFamily: 'Inter_400Regular', fontSize: 15 },
  searchResults: {
    backgroundColor: Colors.bgElevated, borderRadius: Radius.xl, marginHorizontal: Spacing.xl,
    borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.md, paddingVertical: Spacing.sm,
  },
  searchResultRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xl,
  },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.blueDim, borderRadius: Radius.full,
    paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: Colors.borderActive,
  },
  list: { paddingHorizontal: Spacing.xl, paddingBottom: 80, gap: Spacing.sm },
  friendRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.base,
  },
  splitCountBadge: {
    backgroundColor: Colors.blueDim, borderRadius: Radius.full,
    paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: Colors.borderActive,
  },
  empty: { paddingTop: 80, alignItems: 'center', paddingHorizontal: 40 },
});
