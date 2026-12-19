import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';
import { refreshAccessToken } from './api';

const SIGNAL_URL = import.meta.env.VITE_SIGNAL_URL || 'http://localhost:4000';

class SocketService {
  private socket: Socket | null = null;

  connect(): Socket {
    if (this.socket?.connected) {
      return this.socket;
    }

    if (this.socket) {
      this.socket.connect();
      return this.socket;
    }

    this.socket = io(SIGNAL_URL, {
      auth: (cb: (data: { token?: string | null }) => void) => {
        cb({ token: useAuthStore.getState().token });
      },
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });

    this.socket.on('connect', () => {
      // Connection established
    });

    this.socket.on('disconnect', () => {
      // Disconnected
    });

    this.socket.on('auth-error', async (data: { reason?: string; error: string }) => {
      if (import.meta.env.DEV) {
        console.warn('[SocketService] Auth check:', data.reason || 'reauth');
      }
      if (data.reason === 'token-expired') {
        const newToken = await refreshAccessToken();
        if (newToken && this.socket) {
          this.socket.connect();
        }
      }
    });

    return this.socket;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export const socketService = new SocketService();

// Subscribe to the auth store inside socket.ts:
// Disconnect on logout or user change, recreate on login
let currentUserId: string | null = useAuthStore.getState().user?.id || null;

useAuthStore.subscribe((state) => {
  const newUserId = state.user?.id || null;

  if (newUserId !== currentUserId) {
    if (!newUserId) {
      // User logged out
      socketService.disconnect();
    } else if (currentUserId && newUserId !== currentUserId) {
      // User switched account
      socketService.disconnect();
      socketService.connect();
    } else if (!currentUserId && newUserId) {
      // Logged in
      socketService.connect();
    }
    currentUserId = newUserId;
  }
});
