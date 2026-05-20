import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, Layout } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Radius, Typography } from '../src/constants/theme';
import { Button, Card, Divider } from '../src/components/ui';
import { useBillStore } from '../src/store';
import { billsApi } from '../src/services/api';

export default function BillReviewScreen() {
  const { currentBill, setBill, updateBillItem, addBillItem, removeBillItem } = useBillStore();
  const [saving, setSaving] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);

  if (!currentBill) { router.replace('/'); return null; }

  const confidenceColor = currentBill.ocr_confidence! > 0.7 ? Colors.green : currentBill.ocr_confidence! > 0.4 ? Colors.amber : Colors.red;
  const confidenceLabel = currentBill.ocr_confidence! > 0.7 ? 'High confidence' : currentBill.ocr_confidence! > 0.4 ? 'Medium confidence' : 'Low confidence — please verify';

  const handleAddItem = () => {
    addBillItem({ name: 'New Item', quantity: 1, unit_price: 0, total_price: 0 });
    setEditingIdx(currentBill.items.length);
  };

  const handleSave = async () => {
    if (!currentBill.items.length) {
      Alert.alert('No items', 'Please add at least one item');
      return;
    }
    setSaving(true);
    try {
      const subtotal = currentBill.items.reduce((s, i) => s + i.total_price, 0);
      const total = subtotal + currentBill.tax + currentBill.service_charge - currentBill.discount;

      const res: any = await billsApi.create({
        ...currentBill,
        subtotal,
        total,
        items: currentBill.items,
      });

      setBill({ ...currentBill, id: res.bill.id, subtotal, total });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push('/split-type');
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const total = currentBill.items.reduce((s, i) => s + i.total_price, 0) + currentBill.tax + currentBill.service_charge - currentBill.discount;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={Typography.h2}>Review Bill</Text>
        <View style={[styles.confBadge, { backgroundColor: confidenceColor + '22' }]}>
          <Text style={{ color: confidenceColor, fontSize: 11, fontFamily: 'Inter_500Medium' }}>
            {Math.round((currentBill.ocr_confidence || 0) * 100)}%
          </Text>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Merchant & Confidence */}
        <Animated.View entering={FadeInDown.duration(400)}>
          <Card style={styles.merchantCard}>
            <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'center' }}>
              {currentBill.image_url && (
                <Image source={{ uri: currentBill.image_url }} style={styles.billThumb} />
              )}
              <View style={{ flex: 1 }}>
                <TextInput
                  style={[Typography.h3, styles.merchantInput]}
                  value={currentBill.merchant_name}
                  onChangeText={(v) => setBill({ ...currentBill, merchant_name: v })}
                  placeholder="Restaurant / Merchant"
                  placeholderTextColor={Colors.textTertiary}
                />
                <Text style={[Typography.caption, { color: confidenceColor, marginTop: 4 }]}>{confidenceLabel}</Text>
              </View>
            </View>
          </Card>
        </Animated.View>

        {/* Items */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={Typography.h3}>Items ({currentBill.items.length})</Text>
            <TouchableOpacity onPress={handleAddItem} style={styles.addBtn}>
              <Ionicons name="add" size={18} color={Colors.blue} />
              <Text style={[Typography.captionBold, { color: Colors.blue }]}>Add item</Text>
            </TouchableOpacity>
          </View>

          {currentBill.items.map((item, idx) => (
            <Animated.View key={idx} entering={FadeInDown.delay(idx * 40)} layout={Layout.springify()}>
              {editingIdx === idx
                ? <ItemEditor
                    item={item}
                    onChange={(updated) => updateBillItem(idx, updated)}
                    onDone={() => setEditingIdx(null)}
                    onDelete={() => { removeBillItem(idx); setEditingIdx(null); }}
                  />
                : <ItemRow item={item} onEdit={() => setEditingIdx(idx)} />
              }
            </Animated.View>
          ))}
        </View>

        {/* Totals */}
        <Animated.View entering={FadeInDown.delay(200)}>
          <Card style={styles.totalsCard}>
            <TotalsRow
              label="Subtotal"
              value={currentBill.items.reduce((s, i) => s + i.total_price, 0)}
              editable={false}
            />
            <Divider style={{ marginVertical: 8 }} />
            <TotalsRow label="Tax / GST" value={currentBill.tax}
              onChange={(v) => setBill({ ...currentBill, tax: v })} />
            <TotalsRow label="Service charge" value={currentBill.service_charge}
              onChange={(v) => setBill({ ...currentBill, service_charge: v })} />
            <TotalsRow label="Discount" value={-currentBill.discount}
              onChange={(v) => setBill({ ...currentBill, discount: Math.abs(v) })} color={Colors.green} />
            <Divider style={{ marginVertical: 8 }} />
            <View style={styles.totalRow}>
              <Text style={[Typography.h3, { color: Colors.text }]}>Total</Text>
              <Text style={[Typography.h2, { color: Colors.blue }]}>₹{total.toFixed(2)}</Text>
            </View>
          </Card>
        </Animated.View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title={saving ? 'Saving…' : 'Continue to Split →'}
          onPress={handleSave}
          loading={saving}
          size="lg"
          style={{ flex: 1 }}
        />
      </View>
    </SafeAreaView>
  );
}

function ItemRow({ item, onEdit }: { item: any; onEdit: () => void }) {
  return (
    <TouchableOpacity style={styles.itemRow} onPress={onEdit} activeOpacity={0.75}>
      <View style={{ flex: 1 }}>
        <Text style={Typography.bodyMd} numberOfLines={1}>{item.name}</Text>
        {item.quantity > 1 && (
          <Text style={Typography.caption}>{item.quantity}x @ ₹{item.unit_price}</Text>
        )}
      </View>
      <Text style={[Typography.bodyBold, { color: Colors.text }]}>₹{parseFloat(item.total_price).toFixed(2)}</Text>
      <Ionicons name="pencil-outline" size={16} color={Colors.textTertiary} style={{ marginLeft: 8 }} />
    </TouchableOpacity>
  );
}

function ItemEditor({ item, onChange, onDone, onDelete }: any) {
  return (
    <View style={styles.itemEditor}>
      <TextInput
        style={[styles.editorInput, { flex: 2 }]}
        value={item.name}
        onChangeText={(v) => onChange({ ...item, name: v })}
        placeholder="Item name"
        placeholderTextColor={Colors.textTertiary}
      />
      <TextInput
        style={[styles.editorInput, { width: 80 }]}
        value={item.total_price.toString()}
        onChangeText={(v) => onChange({ ...item, total_price: parseFloat(v) || 0, unit_price: parseFloat(v) || 0 })}
        keyboardType="decimal-pad"
        placeholder="₹"
        placeholderTextColor={Colors.textTertiary}
      />
      <TouchableOpacity onPress={onDone} style={styles.editorDone}>
        <Ionicons name="checkmark" size={20} color={Colors.green} />
      </TouchableOpacity>
      <TouchableOpacity onPress={onDelete} style={styles.editorDone}>
        <Ionicons name="trash-outline" size={18} color={Colors.red} />
      </TouchableOpacity>
    </View>
  );
}

function TotalsRow({ label, value, onChange, color, editable = true }: any) {
  return (
    <View style={styles.totalRow}>
      <Text style={[Typography.body, { color: Colors.textSecondary }]}>{label}</Text>
      {editable && onChange
        ? <TextInput
            style={[Typography.bodyBold, { color: color || Colors.text, textAlign: 'right', minWidth: 80 }]}
            value={Math.abs(value).toString()}
            onChangeText={(v) => onChange(parseFloat(v) || 0)}
            keyboardType="decimal-pad"
          />
        : <Text style={[Typography.bodyBold, { color: color || Colors.text }]}>₹{Math.abs(value).toFixed(2)}</Text>
      }
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  confBadge: { borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  scroll: { paddingHorizontal: Spacing.xl, paddingBottom: 120 },
  merchantCard: { marginBottom: Spacing.xl },
  billThumb: { width: 60, height: 60, borderRadius: 10, backgroundColor: Colors.bgElevated },
  merchantInput: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingBottom: 4 },
  section: { marginBottom: Spacing.xl },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.blueDim, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full },
  itemRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: Spacing.base,
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg, marginBottom: 6,
    borderWidth: 1, borderColor: Colors.border,
  },
  itemEditor: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6,
    backgroundColor: Colors.bgElevated, borderRadius: Radius.lg, padding: Spacing.sm,
    borderWidth: 1, borderColor: Colors.borderActive,
  },
  editorInput: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.md, paddingHorizontal: 10, paddingVertical: 8,
    color: Colors.text, fontFamily: 'Inter_400Regular', fontSize: 14, borderWidth: 1, borderColor: Colors.border,
  },
  editorDone: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  totalsCard: { gap: 4 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  footer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: Spacing.xl, paddingBottom: 32, backgroundColor: Colors.bg,
    borderTopWidth: 1, borderTopColor: Colors.border,
  },
});
