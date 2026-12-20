import type { DiscordChannel, DiscordEmoji, DiscordUser } from "../types/discord";

export function getDisplayName(user?: DiscordUser | null): string {
  if (!user) return "Unknown";
  return user.global_name || user.username || "Unknown";
}

export function getDefaultAvatarUrl(user?: DiscordUser | null): string {
  try {
    if (user?.discriminator && user.discriminator !== "0") {
      const idx = Number(user.discriminator) % 5;
      return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
    }
    if (user?.id) {
      const idx = Number((BigInt(user.id) >> BigInt(22)) % BigInt(6));
      return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
    }
  } catch {
    // ignore malformed snowflake
  }
  return "https://cdn.discordapp.com/embed/avatars/0.png";
}

export function getAvatarUrl(user?: DiscordUser | null, size = 128): string {
  if (!user || !user.avatar) {
    return getDefaultAvatarUrl(user);
  }
  const ext = user.avatar.startsWith("a_") ? "gif" : "webp";
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=${size}`;
}

export function getStickerUrl(id: string, formatType: number): string {
  if (formatType === 4) {
    return `https://cdn.discordapp.com/stickers/${id}.gif`;
  }
  return `https://cdn.discordapp.com/stickers/${id}.png?size=160`;
}

export function getGuildIconUrl(
  guildId: string,
  icon?: string | null,
  size = 128
): string | null {
  if (!icon) return null;
  const ext = icon.startsWith("a_") ? "gif" : "webp";
  return `https://cdn.discordapp.com/icons/${guildId}/${icon}.${ext}?size=${size}`;
}

export function getGuildMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function getChannelDisplayName(channel: DiscordChannel): string {
  if (channel.name && channel.name.trim().length > 0) {
    return channel.name;
  }
  if (channel.recipients && channel.recipients.length > 0) {
    return channel.recipients.map((r) => getDisplayName(r)).join(", ");
  }
  return "unnamed-channel";
}

export function getDmAvatar(channel: DiscordChannel): string | null {
  if (channel.icon) {
    return `https://cdn.discordapp.com/channel-icons/${channel.id}/${channel.icon}.webp?size=128`;
  }
  if (channel.recipients && channel.recipients.length > 0) {
    return getAvatarUrl(channel.recipients[0], 128);
  }
  return null;
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  const time = date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (isToday) return `Today at ${time}`;
  if (isYesterday) return `Yesterday at ${time}`;
  return `${date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  })} ${time}`;
}

export function formatCompactTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isWithinMinutes(aIso: string, bIso: string, mins = 5): boolean {
  const a = new Date(aIso).getTime();
  const b = new Date(bIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  return Math.abs(b - a) <= mins * 60 * 1000;
}

export function formatEmojiApiKey(emoji: DiscordEmoji): string {
  if (emoji.id && emoji.name) {
    return `${emoji.name}:${emoji.id}`;
  }
  return emoji.name || "👍";
}

export function intColorToHex(color?: number | null): string {
  if (color == null) return "#5865F2";
  return `#${color.toString(16).padStart(6, "0")}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getErrorMessage(err: unknown): string {
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message;
  try {
    return JSON.stringify(err);
  } catch {
    return "An unexpected error occurred.";
  }
}
