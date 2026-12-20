import { create } from "zustand";
import { tauriApi } from "../lib/tauriApi";
import { formatEmojiApiKey, getErrorMessage } from "../lib/formatters";
import type {
  DiscordEmoji,
  DiscordMessage,
  TypingUser,
} from "../types/discord";

interface ChatState {
  messagesByChannel: Record<string, DiscordMessage[]>;
  hasMoreByChannel: Record<string, boolean>;
  loadingByChannel: Record<string, boolean>;
  loadingOlderByChannel: Record<string, boolean>;
  pinsByChannel: Record<string, DiscordMessage[]>;
  typingByChannel: Record<string, TypingUser[]>;
  replyToMessage: DiscordMessage | null;
  editingMessage: DiscordMessage | null;
  error: string | null;

  loadMessages: (channelId: string) => Promise<void>;
  loadOlderMessages: (channelId: string) => Promise<number>;
  loadPins: (channelId: string) => Promise<void>;
  sendMessage: (channelId: string, content: string) => Promise<boolean>;
  editMessage: (
    channelId: string,
    messageId: string,
    content: string
  ) => Promise<boolean>;
  deleteMessage: (channelId: string, messageId: string) => Promise<void>;
  toggleReaction: (
    channelId: string,
    messageId: string,
    emoji: DiscordEmoji
  ) => Promise<void>;
  triggerTyping: (channelId: string) => void;

  upsertMessage: (msg: DiscordMessage) => void;
  patchMessage: (
    channelId: string,
    messageId: string,
    patch: Partial<DiscordMessage>
  ) => void;
  removeMessage: (channelId: string, messageId: string) => void;
  applyReactionEvent: (
    channelId: string,
    messageId: string,
    emoji: DiscordEmoji,
    action: "add" | "remove",
    isSelf: boolean
  ) => void;
  setTypingUser: (channelId: string, userId: string, username: string) => void;
  clearTypingUser: (channelId: string, userId: string) => void;
  pruneExpiredTyping: () => void;

  setReplyTo: (msg: DiscordMessage | null) => void;
  setEditingMessage: (msg: DiscordMessage | null) => void;
  clearCache: () => void;
  clearError: () => void;
}

const sameEmoji = (a: DiscordEmoji, b: DiscordEmoji) =>
  (a.id ?? null) === (b.id ?? null) && (a.name ?? null) === (b.name ?? null);

let lastTypingSentAt = 0;

export const useChatStore = create<ChatState>((set, get) => ({
  messagesByChannel: {},
  hasMoreByChannel: {},
  loadingByChannel: {},
  loadingOlderByChannel: {},
  pinsByChannel: {},
  typingByChannel: {},
  replyToMessage: null,
  editingMessage: null,
  error: null,

  loadMessages: async (channelId) => {
    set((s) => ({
      loadingByChannel: { ...s.loadingByChannel, [channelId]: true },
      error: null,
    }));
    try {
      const msgs = await tauriApi.fetchMessages(channelId);
      set((s) => ({
        messagesByChannel: { ...s.messagesByChannel, [channelId]: msgs },
        hasMoreByChannel: {
          ...s.hasMoreByChannel,
          [channelId]: msgs.length >= 50,
        },
        loadingByChannel: { ...s.loadingByChannel, [channelId]: false },
      }));
    } catch (err) {
      set((s) => ({
        error: getErrorMessage(err),
        loadingByChannel: { ...s.loadingByChannel, [channelId]: false },
      }));
    }
  },

  loadOlderMessages: async (channelId) => {
    const existing = get().messagesByChannel[channelId] ?? [];
    if (
      existing.length === 0 ||
      get().loadingOlderByChannel[channelId] ||
      get().hasMoreByChannel[channelId] === false
    ) {
      return 0;
    }

    const oldestId = existing[0].id;
    set((s) => ({
      loadingOlderByChannel: { ...s.loadingOlderByChannel, [channelId]: true },
    }));

    try {
      const older = await tauriApi.fetchMessages(channelId, oldestId);
      const existingIds = new Set(existing.map((m) => m.id));
      const uniqueOlder = older.filter((m) => !existingIds.has(m.id));
      set((s) => ({
        messagesByChannel: {
          ...s.messagesByChannel,
          [channelId]: [...uniqueOlder, ...(s.messagesByChannel[channelId] ?? [])],
        },
        hasMoreByChannel: {
          ...s.hasMoreByChannel,
          [channelId]: older.length >= 50,
        },
        loadingOlderByChannel: {
          ...s.loadingOlderByChannel,
          [channelId]: false,
        },
      }));
      return uniqueOlder.length;
    } catch (err) {
      set((s) => ({
        error: getErrorMessage(err),
        loadingOlderByChannel: {
          ...s.loadingOlderByChannel,
          [channelId]: false,
        },
      }));
      return 0;
    }
  },

  loadPins: async (channelId) => {
    try {
      const pins = await tauriApi.fetchPins(channelId);
      set((s) => ({
        pinsByChannel: { ...s.pinsByChannel, [channelId]: pins },
      }));
    } catch {
      // ignore if user lacks pin permission
    }
  },

  sendMessage: async (channelId, content) => {
    const replyId = get().replyToMessage?.id ?? null;
    try {
      const created = await tauriApi.sendMessage(channelId, content, replyId);
      get().upsertMessage(created);
      set({ replyToMessage: null, error: null });
      return true;
    } catch (err) {
      set({ error: getErrorMessage(err) });
      return false;
    }
  },

  editMessage: async (channelId, messageId, content) => {
    try {
      const updated = await tauriApi.editMessage(channelId, messageId, content);
      get().upsertMessage(updated);
      set({ editingMessage: null, error: null });
      return true;
    } catch (err) {
      set({ error: getErrorMessage(err) });
      return false;
    }
  },

  deleteMessage: async (channelId, messageId) => {
    try {
      await tauriApi.deleteMessage(channelId, messageId);
      get().removeMessage(channelId, messageId);
    } catch (err) {
      set({ error: getErrorMessage(err) });
    }
  },

  toggleReaction: async (channelId, messageId, emoji) => {
    const msgs = get().messagesByChannel[channelId] ?? [];
    const target = msgs.find((m) => m.id === messageId);
    const existing = target?.reactions?.find((r) => sameEmoji(r.emoji, emoji));
    const apiEmoji = formatEmojiApiKey(emoji);

    try {
      if (existing?.me) {
        await tauriApi.removeReaction(channelId, messageId, apiEmoji);
        get().applyReactionEvent(channelId, messageId, emoji, "remove", true);
      } else {
        await tauriApi.addReaction(channelId, messageId, apiEmoji);
        get().applyReactionEvent(channelId, messageId, emoji, "add", true);
      }
    } catch (err) {
      set({ error: getErrorMessage(err) });
    }
  },

  triggerTyping: (channelId) => {
    const now = Date.now();
    if (now - lastTypingSentAt < 5000) return;
    lastTypingSentAt = now;
    tauriApi.triggerTyping(channelId).catch(() => {});
  },

  upsertMessage: (msg) =>
    set((s) => {
      const list = s.messagesByChannel[msg.channel_id] ?? [];
      const idx = list.findIndex((m) => m.id === msg.id);
      const next =
        idx >= 0
          ? list.map((m, i) => (i === idx ? { ...m, ...msg } : m))
          : [...list, msg];
      return {
        messagesByChannel: { ...s.messagesByChannel, [msg.channel_id]: next },
      };
    }),

  patchMessage: (channelId, messageId, patch) =>
    set((s) => {
      const list = s.messagesByChannel[channelId];
      if (!list) return s;
      const next = list.map((m) => (m.id === messageId ? { ...m, ...patch } : m));
      return {
        messagesByChannel: { ...s.messagesByChannel, [channelId]: next },
      };
    }),

  removeMessage: (channelId, messageId) =>
    set((s) => {
      const list = s.messagesByChannel[channelId];
      if (!list) return s;
      return {
        messagesByChannel: {
          ...s.messagesByChannel,
          [channelId]: list.filter((m) => m.id !== messageId),
        },
      };
    }),

  applyReactionEvent: (channelId, messageId, emoji, action, isSelf) =>
    set((s) => {
      const list = s.messagesByChannel[channelId];
      if (!list) return s;

      const next = list.map((m) => {
        if (m.id !== messageId) return m;
        const reactions = [...(m.reactions ?? [])];
        const idx = reactions.findIndex((r) => sameEmoji(r.emoji, emoji));

        if (action === "add") {
          if (idx >= 0) {
            const cur = reactions[idx];
            // Avoid double-increment if optimistic update already set me=true
            if (isSelf && cur.me) return m;
            reactions[idx] = {
              ...cur,
              count: cur.count + 1,
              me: cur.me || isSelf,
            };
          } else {
            reactions.push({ count: 1, me: isSelf, emoji });
          }
        } else if (idx >= 0) {
          const cur = reactions[idx];
          if (isSelf && !cur.me) return m;
          const nextCount = Math.max(0, cur.count - 1);
          if (nextCount === 0) {
            reactions.splice(idx, 1);
          } else {
            reactions[idx] = {
              ...cur,
              count: nextCount,
              me: isSelf ? false : cur.me,
            };
          }
        }

        return { ...m, reactions };
      });

      return {
        messagesByChannel: { ...s.messagesByChannel, [channelId]: next },
      };
    }),

  setTypingUser: (channelId, userId, username) =>
    set((s) => {
      const current = (s.typingByChannel[channelId] ?? []).filter(
        (u) => u.userId !== userId && u.expiresAt > Date.now()
      );
      return {
        typingByChannel: {
          ...s.typingByChannel,
          [channelId]: [
            ...current,
            { userId, username, expiresAt: Date.now() + 8000 },
          ],
        },
      };
    }),

  clearTypingUser: (channelId, userId) =>
    set((s) => {
      const current = s.typingByChannel[channelId];
      if (!current) return s;
      return {
        typingByChannel: {
          ...s.typingByChannel,
          [channelId]: current.filter((u) => u.userId !== userId),
        },
      };
    }),

  pruneExpiredTyping: () =>
    set((s) => {
      const now = Date.now();
      let changed = false;
      const next: Record<string, TypingUser[]> = {};
      for (const [cid, users] of Object.entries(s.typingByChannel)) {
        const alive = users.filter((u) => u.expiresAt > now);
        if (alive.length !== users.length) changed = true;
        if (alive.length > 0) next[cid] = alive;
      }
      return changed ? { typingByChannel: next } : s;
    }),

  setReplyTo: (msg) => set({ replyToMessage: msg, editingMessage: null }),
  setEditingMessage: (msg) => set({ editingMessage: msg, replyToMessage: null }),
  clearCache: () =>
    set({
      messagesByChannel: {},
      hasMoreByChannel: {},
      pinsByChannel: {},
      replyToMessage: null,
      editingMessage: null,
    }),
  clearError: () => set({ error: null }),
}));
