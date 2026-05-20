import { Linking } from 'react-native';
import * as Haptics from 'expo-haptics';

export interface UPIParams {
  upiId: string;
  name: string;
  amount: number;
  note?: string;
  referenceId?: string;
}

export function buildUPILink(params: UPIParams): string {
  const { upiId, name, amount, note, referenceId } = params;
  const amt = Math.round(amount * 100) / 100;
  let url = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(name)}&am=${amt}&cu=INR`;
  if (note) url += `&tn=${encodeURIComponent(note)}`;
  if (referenceId) url += `&tr=${encodeURIComponent(referenceId)}`;
  return url;
}

export function buildGPayLink(params: UPIParams): string {
  return `intent://upi/pay?pa=${encodeURIComponent(params.upiId)}&pn=${encodeURIComponent(params.name)}&am=${params.amount}&cu=INR&tn=${encodeURIComponent(params.note || 'Bill split')}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`;
}

export function buildPhonePeLink(params: UPIParams): string {
  return `intent://upi/pay?pa=${encodeURIComponent(params.upiId)}&pn=${encodeURIComponent(params.name)}&am=${params.amount}&cu=INR#Intent;scheme=upi;package=com.phonepe.app;end`;
}

export function buildPaytmLink(params: UPIParams): string {
  return `intent://upi/pay?pa=${encodeURIComponent(params.upiId)}&pn=${encodeURIComponent(params.name)}&am=${params.amount}&cu=INR#Intent;scheme=upi;package=net.one97.paytm;end`;
}

export async function openPaymentApp(link: string, appName: string): Promise<boolean> {
  try {
    const canOpen = await Linking.canOpenURL(link);
    if (canOpen) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await Linking.openURL(link);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function openBestPaymentApp(links: {
  gpay_link?: string;
  phonepe_link?: string;
  paytm_link?: string;
  upi_deep_link?: string;
}): Promise<string | null> {
  const order = [
    { key: 'gpay_link', name: 'GPay' },
    { key: 'phonepe_link', name: 'PhonePe' },
    { key: 'paytm_link', name: 'Paytm' },
    { key: 'upi_deep_link', name: 'UPI' },
  ];

  for (const app of order) {
    const link = links[app.key as keyof typeof links];
    if (link) {
      const opened = await openPaymentApp(link, app.name);
      if (opened) return app.name;
    }
  }
  return null;
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

export function formatCurrencyCompact(amount: number): string {
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}k`;
  return `₹${Math.round(amount)}`;
}
