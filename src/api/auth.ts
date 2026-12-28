import { create } from 'zustand';
import { ApiError, api } from './http';

export interface User {
  id: string;
  username: string;
  role: 'owner' | 'admin' | 'member';
}

export type SignupMode = 'invite' | 'open';

type AuthState =
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'setup'; codeRequired: boolean }
  | { status: 'signedOut'; signup: SignupMode }
  | { status: 'signedIn'; user: User };

interface AuthStore {
  state: AuthState;
  refresh: () => Promise<void>;
  setUp: (username: string, password: string, setupCode?: string) => Promise<void>;
  signUp: (username: string, password: string, token: string | null) => Promise<void>;
  logIn: (username: string, password: string, code?: string) => Promise<void>;
  logOut: () => Promise<void>;
  expire: () => void;
}

interface StateReply {
  setupRequired: boolean;
  setupCodeRequired: boolean;
  signup: SignupMode;
  user: User | null;
}

export const useAuth = create<AuthStore>((set, get) => {
  const enter = async (path: string, body: unknown) => {
    const { user } = await api<{ user: User }>(path, { method: 'POST', body });
    set({ state: { status: 'signedIn', user } });
  };
  return {
    state: { status: 'loading' },
    refresh: async () => {
      try {
        const { user, setupRequired, setupCodeRequired, signup } = await api<StateReply>('/api/auth/state');
        if (user) set({ state: { status: 'signedIn', user } });
        else set({ state: setupRequired ? { status: 'setup', codeRequired: setupCodeRequired } : { status: 'signedOut', signup } });
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        set({ state: { status: 'offline' } });
      }
    },
    setUp: (username, password, setupCode) => enter('/api/auth/setup', { username, password, setupCode }),
    signUp: (username, password, token) => enter('/api/auth/signup', { username, password, ...(token ? { token } : {}) }),
    logIn: (username, password, code) => enter('/api/auth/login', { username, password, code }),
    logOut: async () => {
      await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
      get().expire();
    },
    expire: () => {
      set({ state: { status: 'signedOut', signup: 'invite' } });
      // Asks again because the server may accept new accounts.
      void get().refresh();
    },
  };
});

export function changePassword(currentPassword: string, newPassword: string, code?: string): Promise<unknown> {
  return api('/api/auth/password', { method: 'POST', body: { currentPassword, newPassword, code } });
}

export function resetPassword(token: string, password: string): Promise<unknown> {
  return api('/api/auth/reset', { method: 'POST', body: { token, password } });
}
