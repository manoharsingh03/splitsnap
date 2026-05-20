import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Radius, Typography, Shadows } from '../../src/constants/theme';
import { Avatar, Button, Card, Divider } from '../../src/components/ui';
import { useAuthStore } from '../../src/store';
import { authApi } from '../../src/services/api';

const UPI_APPS = [
  { id: '@okaxis', label: 'Axis Bank', color: '#8B1A1A' },
  { id: '@ybl', label: 'PhonePe', color: '#5F259F' },
  { id: '@gpay', label: 'GPay', color: '#1A73E8' },
  { id: '@paytm', label: 'Paytm', color: '#00BAF2' },
  { id: '@oksbi', label: 'SBI', color: '#1E3A8A' },
];

export default function ProfileScreen() {
  const { user, setUser, logout } = useAuthStore();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [upiId, setUpiId] = useState(user?.upi_id || '');
  const [saving, setSaving] = useState(false);
  const [haptics, setHaptics] = useState(true);

  const handleSave = async () => {
    if (!name.trim()) { Alert.alert('Name required'); return; }
    setSaving(true);
    try {
      const res: any = await authApi.updateProfile({ name: name.trim(), upi_id: upiId.trim() });
      await setUser(res.user, (await import('expo-secure-store').then(m => m.getItemAsync('auth_token'))) || '');
      setEditing(false);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Log out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: async () => { await logout(); router.replace('/(auth)/login'); } },
    ]);
  };

  const MENU_ITEMS = [
    { icon: 'people-outline', label: 'Groups', onPress: () => {}, badge: null },
    { icon: 'notifications-outline', label: 'Payment reminders', onPress: () => {} },
    { icon: 'shield-checkmark-outline', label: 'Privacy & Security', onPress: () => {} },
    { icon: 'help-circle-outline', label: 'Help & Support', onPress: () => {} },
    { icon: 'information-circle-outline', label: 'About SplitSnap', onPress: () => {} },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Profile hero */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.heroWrap}>
          <LinearGradient colors={[Colors.bgCard, Colors.bgElevated]} style={styles.hero}>
            <View style={styles.avatarWrap}>
              <Avatar name={user?.name} uri={user?.avatar_url} size={80} />
              <TouchableOpacity style={styles.editAvatarBtn}>
                <Ionicons name="camera" size={14} color="#fff" />
              </TouchableOpacity>
            </View>

            {editing ? (
              <View style={styles.editForm}>
                <TextInput
                  style={styles.editInput}
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name"
                  placeholderTextColor={Colors.textTertiary}
                  autoFocus
                />
                <View style={styles.upiRow}>
                  <TextInput
                    style={[styles.editInput, { flex: 1 }]}
                    value={upiId}
                    onChangeText={setUpiId}
                    placeholder="yourname@upi"
                    placeholderTextColor={Colors.textTertiary}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
                <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                  <Button title="Save" onPress={handleSave} loading={saving} style={{ flex: 1 }} size="sm" />
                  <Button title="Cancel" onPress={() => setEditing(false)} variant="ghost" style={{ flex: 1 }} size="sm" />
                </View>
              </View>
            ) : (
              <>
                <Text style={[Typography.h2, { textAlign: 'center', marginTop: Spacing.sm }]}>{user?.name}</Text>
                <Text style={[Typography.caption, { color: Colors.textSecondary }]}>{user?.phone}</Text>
                {user?.upi_id ? (
                  <View style={styles.upiChip}>
                    <Ionicons name="checkmark-circle" size={14} color={Colors.green} />
                    <Text style={[Typography.captionBold, { color: Colors.green }]}>{user.upi_id}</Text>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.addUpiChip} onPress={() => setEditing(true)}>
                    <Ionicons name="add-circle-outline" size={14} color={Colors.amber} />
                    <Text style={[Typography.captionBold, { color: Colors.amber }]}>Add UPI ID to receive payments</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.editBtn} onPress={() => setEditing(true)}>
                  <Ionicons name="pencil-outline" size={14} color={Colors.blue} />
                  <Text style={[Typography.captionBold, { color: Colors.blue }]}>Edit profile</Text>
                </TouchableOpacity>
              </>
            )}
          </LinearGradient>
        </Animated.View>

        {/* Quick UPI presets */}
        {!user?.upi_id && (
          <Animated.View entering={FadeInDown.delay(100)}>
            <Card style={styles.upiPresetsCard}>
              <Text style={[Typography.bodyBold, { marginBottom: Spacing.md }]}>Quick UPI setup</Text>
              <Text style={[Typography.caption, { marginBottom: Spacing.md }]}>Select your bank/app:</Text>
              <View style={styles.presetsGrid}>
                {UPI_APPS.map(app => (
                  <TouchableOpacity
                    key={app.id}
                    style={[styles.presetBtn, { borderColor: app.color + '44' }]}
                    onPress={() => {
                      const phone = user?.phone?.replace('+91', '').replace(/\D/g, '');
                      setUpiId(`${phone}${app.id}`);
                      setEditing(true);
                    }}
                  >
                    <Text style={[Typography.captionBold, { color: app.color }]}>{app.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Card>
          </Animated.View>
        )}

        {/* Settings */}
        <Animated.View entering={FadeInDown.delay(150)}>
          <Card style={styles.menuCard}>
            <View style={styles.menuItem}>
              <Ionicons name="phone-portrait-outline" size={20} color={Colors.textSecondary} />
              <Text style={[Typography.bodyMd, { flex: 1 }]}>Haptic feedback</Text>
              <Switch
                value={haptics}
                onValueChange={setHaptics}
                trackColor={{ false: Colors.bgElevated, true: Colors.blue }}
                thumbColor={Colors.white}
              />
            </View>
            <Divider style={{ marginVertical: Spacing.sm }} />
            {MENU_ITEMS.map((item, i) => (
              <React.Fragment key={item.label}>
                <TouchableOpacity style={styles.menuItem} onPress={item.onPress}>
                  <Ionicons name={item.icon as any} size={20} color={Colors.textSecondary} />
                  <Text style={[Typography.bodyMd, { flex: 1 }]}>{item.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                </TouchableOpacity>
                {i < MENU_ITEMS.length - 1 && <Divider style={{ marginVertical: Spacing.sm }} />}
              </React.Fragment>
            ))}
          </Card>
        </Animated.View>

        {/* Stats */}
        <Animated.View entering={FadeInDown.delay(200)}>
          <Card style={styles.statsCard}>
            <Text style={[Typography.label, { marginBottom: Spacing.md }]}>Your activity</Text>
            <View style={styles.statsRow}>
              <StatItem label="Splits created" value="—" color={Colors.blue} />
              <StatItem label="Friends" value={String(0)} color={Colors.purple} />
              <StatItem label="Total split" value="₹—" color={Colors.green} />
            </View>
          </Card>
        </Animated.View>

        {/* Logout */}
        <Animated.View entering={FadeInDown.delay(250)} style={{ marginBottom: 20 }}>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color={Colors.red} />
            <Text style={[Typography.bodyBold, { color: Colors.red }]}>Log out</Text>
          </TouchableOpacity>
        </Animated.View>

        <Text style={[Typography.caption, { textAlign: 'center', color: Colors.textTertiary, marginBottom: 40 }]}>
          SplitSnap v1.0.0 · Made in India 🇮🇳
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatItem({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Text style={[Typography.h3, { color }]}>{value}</Text>
      <Text style={[Typography.caption, { textAlign: 'center' }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  scroll: { paddingHorizontal: Spacing.xl, paddingBottom: 80, paddingTop: Spacing.md, gap: Spacing.md },
  heroWrap: { borderRadius: Radius.xxl, overflow: 'hidden', ...Shadows.sm },
  hero: {
    borderRadius: Radius.xxl, padding: Spacing.xl,
    alignItems: 'center', gap: Spacing.sm, borderWidth: 1, borderColor: Colors.border,
  },
  avatarWrap: { position: 'relative' },
  editAvatarBtn: {
    position: 'absolute', bottom: 0, right: 0,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: Colors.blue, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.bg,
  },
  editForm: { width: '100%', gap: Spacing.sm, marginTop: Spacing.sm },
  editInput: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg, borderWidth: 1,
    borderColor: Colors.border, paddingHorizontal: Spacing.base, paddingVertical: 12,
    color: Colors.text, fontFamily: 'Inter_400Regular', fontSize: 15, textAlign: 'center',
  },
  upiRow: { flexDirection: 'row', gap: Spacing.sm },
  upiChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.greenDim, borderRadius: Radius.full,
    paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: Colors.green + '44',
  },
  addUpiChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.amberDim, borderRadius: Radius.full,
    paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: Colors.amber + '44',
  },
  editBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.blueDim, borderRadius: Radius.full,
    paddingHorizontal: 16, paddingVertical: 7, borderWidth: 1, borderColor: Colors.borderActive,
  },
  upiPresetsCard: { gap: 4 },
  presetsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetBtn: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full,
    backgroundColor: Colors.bgElevated, borderWidth: 1,
  },
  menuCard: { gap: 0 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 4 },
  statsCard: {},
  statsRow: { flexDirection: 'row' },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    backgroundColor: Colors.redDim, borderRadius: Radius.xl, paddingVertical: 16,
    borderWidth: 1, borderColor: Colors.red + '33',
  },
});
