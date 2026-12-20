import { create } from "zustand";
import { tauriApi } from "../lib/tauriApi";
import { getErrorMessage } from "../lib/formatters";
import type {
  DiscordUser,
  GatewayLogEntry,
  GatewayStatus,
} from "../types/discord";

interface AuthState {
  user: DiscordUser | null;
  initializing: boolean;
  loading: boolean;
  error: string | null;
  mfaTicket: string | null;
  captchaMessage: string | null;
  gatewayStatus: GatewayStatus;
  gatewayPingMs: number | null;
  gatewayLogs: GatewayLogEntry[];

  restoreSession: () => Promise<void>;
  loginWithToken: (
    token: string,
    isBot: boolean,
    remember: boolean
  ) => Promise<boolean>;
  loginWithCredentials: (email: string, password: string) => Promise<boolean>;
  submitMfa: (code: string, remember: boolean) => Promise<boolean>;
  logout: () => Promise<void>;
  reconnectGateway: () => Promise<void>;
  setGatewayStatus: (status: GatewayStatus, pingMs?: number) => void;
  setGatewayPing: (pingMs: number) => void;
  pushGatewayLog: (event: string, detail: string) => void;
  clearError: () => void;
  resetMfa: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  initializing: true,
  loading: false,
  error: null,
  mfaTicket: null,
  captchaMessage: null,
  gatewayStatus: "disconnected",
  gatewayPingMs: null,
  gatewayLogs: [],

  restoreSession: async () => {
    set({ initializing: true, error: null });
    try {
      const user = await tauriApi.restoreSession();
      set({ user, initializing: false });
    } catch {
      set({ user: null, initializing: false });
    }
  },

  loginWithToken: async (token, isBot, remember) => {
    set({ loading: true, error: null, captchaMessage: null });
    try {
      const user = await tauriApi.loginWithToken(token, isBot, remember);
      set({ user, loading: false, mfaTicket: null });
      return true;
    } catch (err) {
      set({ error: getErrorMessage(err), loading: false });
      return false;
    }
  },

  loginWithCredentials: async (email, password) => {
    set({ loading: true, error: null, captchaMessage: null, mfaTicket: null });
    try {
      const outcome = await tauriApi.loginWithCredentials(email, password);
      if (outcome.status === "authenticated") {
        set({ user: outcome.user, loading: false });
        return true;
      }
      if (outcome.status === "mfa_required") {
        set({ mfaTicket: outcome.ticket, loading: false });
        return false;
      }
      if (outcome.status === "captcha_required") {
        set({ captchaMessage: outcome.message, loading: false });
        return false;
      }
      set({ loading: false });
      return false;
    } catch (err) {
      set({ error: getErrorMessage(err), loading: false });
      return false;
    }
  },

  submitMfa: async (code, remember) => {
    const ticket = get().mfaTicket;
    if (!ticket) return false;
    set({ loading: true, error: null });
    try {
      const user = await tauriApi.submitMfa(ticket, code, remember);
      set({ user, loading: false, mfaTicket: null });
      return true;
    } catch (err) {
      set({ error: getErrorMessage(err), loading: false });
      return false;
    }
  },

  logout: async () => {
    try {
      await tauriApi.logout();
    } finally {
      set({
        user: null,
        mfaTicket: null,
        captchaMessage: null,
        error: null,
        gatewayStatus: "disconnected",
        gatewayPingMs: null,
        gatewayLogs: [],
      });
    }
  },

  reconnectGateway: async () => {
    try {
      await tauriApi.reconnectGateway();
    } catch (err) {
      set({ error: getErrorMessage(err) });
    }
  },

  setGatewayStatus: (status, pingMs) =>
    set((state) => ({
      gatewayStatus: status,
      gatewayPingMs: pingMs !== undefined ? pingMs : state.gatewayPingMs,
    })),

  setGatewayPing: (pingMs) => set({ gatewayPingMs: pingMs }),

  pushGatewayLog: (event, detail) =>
    set((state) => {
      const entry: GatewayLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        event,
        detail,
      };
      return {
        gatewayLogs: [entry, ...state.gatewayLogs].slice(0, 50),
      };
    }),

  clearError: () => set({ error: null, captchaMessage: null }),
  resetMfa: () => set({ mfaTicket: null, error: null }),
}));
