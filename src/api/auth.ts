import { create } from 'zustand';
import { ApiError, api } from './http';

export interface User {
  id: string;
  username: string;
}

type AuthState =
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'setup' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: User };

interface AuthStore {
  state: AuthState;
  refresh: () => Promise<void>;
  setUp: (username: string, password: string) => Promise<void>;
  logIn: (username: string, password: string) => Promise<void>;
  logOut: () => Promise<void>;
  expire: () => void;
}

export const useAuth = create<AuthStore>((set) => ({
  state: { status: 'loading' },
  refresh: async () => {
    try {
      const result = await api<{ setupRequired: boolean; user: User | null }>('/api/auth/state');
      set({ state: result.user ? { status: 'signedIn', user: result.user } : result.setupRequired ? { status: 'setup' } : { status: 'signedOut' } });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      set({ state: { status: 'offline' } });
    }
  },
  setUp: async (username, password) => {
    const { user } = await api<{ user: User }>('/api/auth/setup', { method: 'POST', body: { username, password } });
    set({ state: { status: 'signedIn', user } });
  },
  logIn: async (username, password) => {
    const { user } = await api<{ user: User }>('/api/auth/login', { method: 'POST', body: { username, password } });
    set({ state: { status: 'signedIn', user } });
  },
  logOut: async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    set({ state: { status: 'signedOut' } });
  },
  expire: () => set({ state: { status: 'signedOut' } }),
}));

export function changePassword(currentPassword: string, newPassword: string): Promise<unknown> {
  return api('/api/auth/password', { method: 'POST', body: { currentPassword, newPassword } });
}
