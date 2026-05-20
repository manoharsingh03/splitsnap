import React from 'react';
import {
  TouchableOpacity, View, Text, StyleSheet, ActivityIndicator,
  ViewStyle, TextStyle, ImageStyle, Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Colors, Spacing, Radius, Typography, Shadows } from '../constants/theme';

// ── BUTTON ─────────────────────────────────────────────────────────────────

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

export function Button({ title, onPress, variant = 'primary', size = 'md', loading, disabled, icon, style }: ButtonProps) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = async () => {
    if (disabled || loading) return;
    scale.value = withSpring(0.96, { damping: 20 }, () => { scale.value = withSpring(1); });
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const heights = { sm: 38, md: 52, lg: 60 };
  const fontSizes = { sm: 13, md: 15, lg: 17 };

  const variantStyles: Record<string, any> = {
    primary: { bg: [Colors.blue, '#2563EB'], text: '#fff', usesGrad: true },
    secondary: { bg: Colors.bgElevated, text: Colors.text, border: Colors.border },
    ghost: { bg: 'transparent', text: Colors.blue },
    danger: { bg: [Colors.red, '#C41230'], text: '#fff', usesGrad: true },
  };

  const vs = variantStyles[variant];

  const inner = (
    <View style={[styles.btnInner, { height: heights[size], opacity: disabled ? 0.5 : 1 }, style]}>
      {icon && <View style={{ marginRight: 8 }}>{icon}</View>}
      {loading
        ? <ActivityIndicator color={variant === 'secondary' ? Colors.blue : '#fff'} />
        : <Text style={[Typography.bodyBold, { fontSize: fontSizes[size], color: vs.text }]}>{title}</Text>}
    </View>
  );

  return (
    <Animated.View style={animStyle}>
      <TouchableOpacity onPress={handlePress} activeOpacity={0.85}>
        {vs.usesGrad
          ? <LinearGradient colors={vs.bg} start={[0, 0]} end={[1, 0]} style={[styles.btnBase, { borderRadius: Radius.xl }]}>
              {inner}
            </LinearGradient>
          : <View style={[styles.btnBase, { backgroundColor: vs.bg, borderRadius: Radius.xl, borderWidth: vs.border ? 1 : 0, borderColor: vs.border }]}>
              {inner}
            </View>
        }
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── CARD ───────────────────────────────────────────────────────────────────

export function Card({ children, style, onPress, glow }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void; glow?: boolean }) {
  const content = (
    <View style={[styles.card, glow && styles.cardGlow, style]}>
      {children}
    </View>
  );
  if (onPress) return <TouchableOpacity onPress={onPress} activeOpacity={0.8}>{content}</TouchableOpacity>;
  return content;
}

// ── AVATAR ─────────────────────────────────────────────────────────────────

export function Avatar({ uri, name, size = 44, color }: { uri?: string; name?: string; size?: number; color?: string }) {
  const initials = name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';
  const bgColors = [Colors.blue, Colors.purple, Colors.green, Colors.amber, Colors.red];
  const bg = color || bgColors[(name?.charCodeAt(0) || 0) % bgColors.length];

  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      {uri
        ? <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
        : <Text style={{ color: '#fff', fontSize: size * 0.38, fontFamily: 'SpaceGrotesk_700Bold' }}>{initials}</Text>}
    </View>
  );
}

// ── BADGE ──────────────────────────────────────────────────────────────────

export function Badge({ label, color = Colors.blue }: { label: string; color?: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '22', borderColor: color + '44' }]}>
      <Text style={[Typography.captionBold, { color, fontSize: 11 }]}>{label}</Text>
    </View>
  );
}

// ── STATUS BADGE ───────────────────────────────────────────────────────────

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { color: string; label: string }> = {
    paid: { color: Colors.green, label: '✓ Paid' },
    pending: { color: Colors.amber, label: '⏳ Pending' },
    failed: { color: Colors.red, label: '✕ Failed' },
    cancelled: { color: Colors.textSecondary, label: 'Cancelled' },
  };
  const { color, label } = map[status] || { color: Colors.textSecondary, label: status };
  return <Badge label={label} color={color} />;
}

// ── DIVIDER ────────────────────────────────────────────────────────────────

export function Divider({ style }: { style?: ViewStyle }) {
  return <View style={[{ height: 1, backgroundColor: Colors.border }, style]} />;
}

// ── AMOUNT DISPLAY ─────────────────────────────────────────────────────────

export function AmountDisplay({ amount, size = 'lg', color }: { amount: number; size?: 'sm' | 'md' | 'lg'; color?: string }) {
  const sizes = { sm: { symbol: 14, amount: 22 }, md: { symbol: 18, amount: 32 }, lg: { symbol: 22, amount: 44 } };
  const s = sizes[size];
  const c = color || Colors.text;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      <Text style={{ fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: s.symbol, color: c, marginTop: 6 }}>₹</Text>
      <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', fontSize: s.amount, color: c, lineHeight: s.amount * 1.2 }}>
        {amount.toFixed(2)}
      </Text>
    </View>
  );
}

// ── SKELETON ───────────────────────────────────────────────────────────────

export function Skeleton({ width, height, radius = 8, style }: { width?: number | string; height: number; radius?: number; style?: ViewStyle }) {
  const opacity = useSharedValue(0.3);
  React.useEffect(() => {
    const animate = () => {
      opacity.value = withTiming(0.7, { duration: 800 }, () => {
        opacity.value = withTiming(0.3, { duration: 800 }, animate);
      });
    };
    animate();
  }, []);
  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={[{ width, height, backgroundColor: Colors.bgElevated, borderRadius: radius }, animStyle, style]} />
  );
}

const styles = StyleSheet.create({
  btnBase: { overflow: 'hidden' },
  btnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  card: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.border, padding: Spacing.base,
    ...Shadows.sm,
  },
  cardGlow: { borderColor: Colors.borderActive, ...Shadows.blue },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1 },
});
