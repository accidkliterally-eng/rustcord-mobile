export interface DiscordUser {
  id: string;
  username: string;
  discriminator?: string | null;
  global_name?: string | null;
  avatar?: string | null;
  bot?: boolean | null;
  email?: string | null;
}

export interface DiscordGuild {
  id: string;
  name: string;
  icon?: string | null;
  owner?: boolean | null;
  permissions?: string | null;
}

export interface DiscordChannel {
  id: string;
  type: number; // 0 text, 1 DM, 2 voice, 3 group DM, 4 category, 5 announcement
  guild_id?: string | null;
  position?: number | null;
  name?: string | null;
  topic?: string | null;
  parent_id?: string | null;
  last_message_id?: string | null;
  recipients?: DiscordUser[] | null;
  icon?: string | null;
  nsfw?: boolean | null;
}

export interface DiscordAttachment {
  id: string;
  filename: string;
  content_type?: string | null;
  size: number;
  url: string;
  proxy_url?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean | null;
}

export interface DiscordEmbedMedia {
  url?: string | null;
  proxy_url?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface DiscordEmbedVideo {
  url?: string | null;
  proxy_url?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface DiscordStickerItem {
  id: string;
  name: string;
  format_type: number; // 1 PNG, 2 APNG, 3 Lottie, 4 GIF
}

export interface DiscordEmbed {
  type?: string | null;
  title?: string | null;
  description?: string | null;
  url?: string | null;
  color?: number | null;
  author?: {
    name?: string | null;
    url?: string | null;
    icon_url?: string | null;
  } | null;
  footer?: {
    text: string;
    icon_url?: string | null;
  } | null;
  image?: DiscordEmbedMedia | null;
  thumbnail?: DiscordEmbedMedia | null;
  video?: DiscordEmbedVideo | null;
  fields?: DiscordEmbedField[] | null;
}

export interface DiscordEmoji {
  id?: string | null;
  name?: string | null;
  animated?: boolean | null;
}

export interface DiscordReaction {
  count: number;
  me: boolean;
  emoji: DiscordEmoji;
}

export interface DiscordReferencedMessage {
  id: string;
  channel_id: string;
  content: string;
  author?: DiscordUser | null;
}

export interface DiscordMessage {
  id: string;
  channel_id: string;
  guild_id?: string | null;
  author: DiscordUser;
  content: string;
  timestamp: string;
  edited_timestamp?: string | null;
  pinned?: boolean | null;
  attachments: DiscordAttachment[];
  embeds: DiscordEmbed[];
  sticker_items?: DiscordStickerItem[];
  reactions?: DiscordReaction[] | null;
  referenced_message?: DiscordReferencedMessage | null;
  type?: number | null;
}

export type LoginOutcome =
  | {
      status: "authenticated";
      user: DiscordUser;
      token_type: string;
    }
  | {
      status: "mfa_required";
      ticket: string;
    }
  | {
      status: "captcha_required";
      message: string;
    };

export type GatewayStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting";

export interface GatewayStatusEvent {
  status: GatewayStatus;
  ping_ms?: number | null;
  message?: string | null;
}

export interface GatewayLogEntry {
  id: string;
  timestamp: string;
  event: string;
  detail: string;
}

export interface TypingUser {
  userId: string;
  username: string;
  expiresAt: number;
}

export type ThemeMode = "classic-dark" | "amoled";
export type MessageDensity = "cozy" | "compact";

export interface UserPreferences {
  theme: ThemeMode;
  density: MessageDensity;
  fontSize: number;
  reducedMotion: boolean;
  showEmbeds: boolean;
  autoLoadImages: boolean;
  sendOnEnter: boolean;
}

declare global {
  interface Window {
    VeloCordNative?: {
      isAvailable?: () => boolean;
      openDiscordLogin?: () => void;
      saveSession?: (json: string) => boolean;
      loadSession?: () => string;
      clearSession?: () => boolean;
    };
    __velocordOnNativeLogin?: (token: string) => void;
    __velocordOnNativeLoginCancel?: () => void;
  }
}
