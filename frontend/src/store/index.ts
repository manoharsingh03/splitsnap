import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { authApi } from '../services/api';

interface User {
  id: string;
  phone: string;
  name: string;
  avatar_url?: string;
  upi_id?: string;
}

interface BillItem {
  id?: string;
  name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface Bill {
  id?: string;
  title?: string;
  merchant_name?: string;
  subtotal: number;
  tax: number;
  service_charge: number;
  discount: number;
  total: number;
  image_url?: string;
  items: BillItem[];
  ocr_confidence?: number;
}

interface Participant {
  id?: string;
  user_id?: string;
  guest_name?: string;
  guest_phone?: string;
  name?: string;
  phone?: string;
  avatar_url?: string;
  upi_id?: string;
  amount?: number;
  status?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  setUser: (user: User, token: string) => void;
  logout: () => void;
  loadAuth: () => Promise<void>;
}

interface BillState {
  currentBill: Bill | null;
  currentSplitId: string | null;
  selectedParticipants: Participant[];
  itemAssignments: Record<string, Participant[]>;
  setBill: (bill: Bill) => void;
  updateBillItem: (index: number, item: BillItem) => void;
  addBillItem: (item: BillItem) => void;
  removeBillItem: (index: number) => void;
  setSplitId: (id: string) => void;
  setParticipants: (p: Participant[]) => void;
  addParticipant: (p: Participant) => void;
  removeParticipant: (id: string) => void;
  setItemAssignment: (itemId: string, participants: Participant[]) => void;
  clearBill: () => void;
}

interface FeedState {
  recentSplits: any[];
  frequentFriends: any[];
  setRecentSplits: (s: any[]) => void;
  setFrequentFriends: (f: any[]) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,
  setUser: async (user, token) => {
    await SecureStore.setItemAsync('auth_token', token);
    await SecureStore.setItemAsync('user_data', JSON.stringify(user));
    set({ user, token, isLoading: false });
  },
  logout: async () => {
    await SecureStore.deleteItemAsync('auth_token');
    await SecureStore.deleteItemAsync('user_data');
    set({ user: null, token: null });
  },
  loadAuth: async () => {
    try {
      const token = await SecureStore.getItemAsync('auth_token');
      const userData = await SecureStore.getItemAsync('user_data');
      if (token && userData) {
        const user = JSON.parse(userData);
        set({ user, token, isLoading: false });
        // Refresh from server
        try {
          const res: any = await authApi.getProfile();
          set({ user: res.user });
        } catch {}
      } else {
        set({ isLoading: false });
      }
    } catch {
      set({ isLoading: false });
    }
  },
}));

export const useBillStore = create<BillState>((set) => ({
  currentBill: null,
  currentSplitId: null,
  selectedParticipants: [],
  itemAssignments: {},
  setBill: (bill) => set({ currentBill: bill }),
  updateBillItem: (index, item) => set((state) => {
    if (!state.currentBill) return state;
    const items = [...state.currentBill.items];
    items[index] = item;
    return { currentBill: { ...state.currentBill, items } };
  }),
  addBillItem: (item) => set((state) => {
    if (!state.currentBill) return state;
    return { currentBill: { ...state.currentBill, items: [...state.currentBill.items, item] } };
  }),
  removeBillItem: (index) => set((state) => {
    if (!state.currentBill) return state;
    const items = state.currentBill.items.filter((_, i) => i !== index);
    return { currentBill: { ...state.currentBill, items } };
  }),
  setSplitId: (id) => set({ currentSplitId: id }),
  setParticipants: (selectedParticipants) => set({ selectedParticipants }),
  addParticipant: (p) => set((state) => ({ selectedParticipants: [...state.selectedParticipants, p] })),
  removeParticipant: (id) => set((state) => ({
    selectedParticipants: state.selectedParticipants.filter((p) => (p.user_id || p.guest_phone || p.guest_name) !== id),
  })),
  setItemAssignment: (itemId, participants) => set((state) => ({
    itemAssignments: { ...state.itemAssignments, [itemId]: participants },
  })),
  clearBill: () => set({ currentBill: null, currentSplitId: null, selectedParticipants: [], itemAssignments: {} }),
}));

export const useFeedStore = create<FeedState>((set) => ({
  recentSplits: [],
  frequentFriends: [],
  setRecentSplits: (recentSplits) => set({ recentSplits }),
  setFrequentFriends: (frequentFriends) => set({ frequentFriends }),
}));
