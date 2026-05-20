import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';
import { useAuthStore } from '../store';

const SOCKET_URL = process.env.EXPO_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:3000';

let globalSocket: Socket | null = null;

export function useSocket() {
  const { user } = useAuthStore();
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!user?.id) return;

    if (!globalSocket || !globalSocket.connected) {
      globalSocket = io(SOCKET_URL, {
        query: { userId: user.id },
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      });
    }

    socketRef.current = globalSocket;

    return () => {
      // Don't disconnect on unmount — keep persistent socket
    };
  }, [user?.id]);

  const joinSplit = useCallback((splitId: string) => {
    socketRef.current?.emit('join_split', splitId);
  }, []);

  const leaveSplit = useCallback((splitId: string) => {
    socketRef.current?.emit('leave_split', splitId);
  }, []);

  const onPaymentUpdate = useCallback((cb: (data: any) => void) => {
    socketRef.current?.on('payment_update', cb);
    return () => socketRef.current?.off('payment_update', cb);
  }, []);

  const onSplitUpdate = useCallback((cb: (data: any) => void) => {
    socketRef.current?.on('split_update', cb);
    return () => socketRef.current?.off('split_update', cb);
  }, []);

  return { joinSplit, leaveSplit, onPaymentUpdate, onSplitUpdate, socket: socketRef.current };
}

// Hook for live payment status on a split
export function useLivePaymentStatus(splitId: string | null, onUpdate?: (data: any) => void) {
  const { joinSplit, leaveSplit, onPaymentUpdate } = useSocket();

  useEffect(() => {
    if (!splitId) return;
    joinSplit(splitId);
    const cleanup = onPaymentUpdate((data) => {
      onUpdate?.(data);
    });
    return () => {
      leaveSplit(splitId);
      cleanup?.();
    };
  }, [splitId]);
}
