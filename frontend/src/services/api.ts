import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('auth_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const message = err.response?.data?.error || err.message || 'Something went wrong';
    return Promise.reject(new Error(message));
  }
);

// Auth
export const authApi = {
  verifyOTP: (idToken: string, phone: string, name?: string) =>
    api.post('/auth/verify-otp', { idToken, phone, name }),
  getProfile: () => api.get('/auth/me'),
  updateProfile: (data: any) => api.put('/auth/profile', data),
  searchUsers: (phone: string) => api.get('/auth/search', { params: { phone } }),
};

// OCR
export const ocrApi = {
  processImage: (formData: FormData) =>
    api.post('/ocr/process', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    }),
};

// Bills
export const billsApi = {
  create: (data: any) => api.post('/bills', data),
  get: (billId: string) => api.get(`/bills/${billId}`),
  list: (limit = 20, offset = 0) => api.get('/bills', { params: { limit, offset } }),
  updateItems: (billId: string, items: any[]) => api.put(`/bills/${billId}/items`, { items }),
  delete: (billId: string) => api.delete(`/bills/${billId}`),
};

// Splits
export const splitsApi = {
  createEqual: (data: any) => api.post('/splits/equal', data),
  createItemwise: (data: any) => api.post('/splits/itemwise', data),
  get: (splitId: string) => api.get(`/splits/${splitId}`),
  list: (limit = 20) => api.get('/splits', { params: { limit } }),
};

// Payments
export const paymentsApi = {
  generate: (splitId: string) => api.post(`/payments/generate/${splitId}`),
  getByToken: (token: string) => api.get(`/payments/token/${token}`),
  getStatus: (splitId: string) => api.get(`/payments/split/${splitId}`),
  updateStatus: (prId: string, status: string, metadata?: any) =>
    api.post(`/payments/status/${prId}`, { status, metadata }),
  remind: (participantId: string) => api.post(`/payments/remind/${participantId}`),
};

// Friends
export const friendsApi = {
  list: () => api.get('/friends'),
  frequent: () => api.get('/friends/frequent'),
  add: (friend_id: string, nickname?: string) => api.post('/friends', { friend_id, nickname }),
  remove: (friendId: string) => api.delete(`/friends/${friendId}`),
};

// Groups
export const groupsApi = {
  list: () => api.get('/groups'),
  create: (data: any) => api.post('/groups', data),
  get: (groupId: string) => api.get(`/groups/${groupId}`),
  addMembers: (groupId: string, user_ids: string[]) => api.post(`/groups/${groupId}/members`, { user_ids }),
  removeMember: (groupId: string, userId: string) => api.delete(`/groups/${groupId}/members/${userId}`),
};

export default api;
