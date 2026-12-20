import { invoke } from "@tauri-apps/api/core";
import type {
  DiscordChannel,
  DiscordGuild,
  DiscordMessage,
  DiscordUser,
  LoginOutcome,
  UserPreferences,
} from "../types/discord";

export const tauriApi = {
  loginWithToken: (token: string, isBot: boolean, remember: boolean) =>
    invoke<DiscordUser>("login_with_token", {
      token,
      isBot,
      remember,
    }),

  loginWithCredentials: (email: string, password: string) =>
    invoke<LoginOutcome>("login_with_credentials", { email, password }),

  submitMfa: (ticket: string, code: string, remember: boolean) =>
    invoke<DiscordUser>("submit_mfa", { ticket, code, remember }),

  restoreSession: () => invoke<DiscordUser | null>("restore_session"),

  logout: () => invoke<void>("logout"),

  reconnectGateway: () => invoke<void>("reconnect_gateway"),

  fetchGuilds: () => invoke<DiscordGuild[]>("fetch_guilds"),

  fetchChannels: (guildId: string) =>
    invoke<DiscordChannel[]>("fetch_channels", { guildId }),

  fetchDmChannels: () => invoke<DiscordChannel[]>("fetch_dm_channels"),

  fetchPins: (channelId: string) =>
    invoke<DiscordMessage[]>("fetch_pins", { channelId }),

  fetchMessages: (channelId: string, before?: string | null) =>
    invoke<DiscordMessage[]>("fetch_messages", {
      channelId,
      before: before ?? null,
    }),

  sendMessage: (
    channelId: string,
    content: string,
    replyToMessageId?: string | null
  ) =>
    invoke<DiscordMessage>("send_message", {
      channelId,
      content,
      replyToMessageId: replyToMessageId ?? null,
    }),

  editMessage: (channelId: string, messageId: string, content: string) =>
    invoke<DiscordMessage>("edit_message", { channelId, messageId, content }),

  deleteMessage: (channelId: string, messageId: string) =>
    invoke<void>("delete_message", { channelId, messageId }),

  addReaction: (channelId: string, messageId: string, emoji: string) =>
    invoke<void>("add_reaction", { channelId, messageId, emoji }),

  removeReaction: (channelId: string, messageId: string, emoji: string) =>
    invoke<void>("remove_reaction", { channelId, messageId, emoji }),

  triggerTyping: (channelId: string) =>
    invoke<void>("trigger_typing", { channelId }),

  savePreferences: (prefs: UserPreferences) =>
    invoke<void>("save_preferences", { prefs }),

  loadPreferences: () => invoke<UserPreferences | null>("load_preferences"),
};
