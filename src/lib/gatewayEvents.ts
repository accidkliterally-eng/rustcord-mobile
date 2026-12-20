import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  DiscordEmoji,
  DiscordMessage,
  GatewayStatusEvent,
} from "../types/discord";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";
import { useGuildStore } from "../store/useGuildStore";

let unlisteners: UnlistenFn[] = [];
let guildSyncTimer: number | null = null;

export async function attachGatewayListeners(): Promise<void> {
  detachGatewayListeners();

  const auth = () => useAuthStore.getState();
  const chat = () => useChatStore.getState();
  const guild = () => useGuildStore.getState();

  const addLog = (event: string, detail: string) => {
    auth().pushGatewayLog(event, detail);
  };

  unlisteners = await Promise.all([
    listen<GatewayStatusEvent>("discord:status", (e) => {
      auth().setGatewayStatus(e.payload.status, e.payload.ping_ms ?? undefined);
      addLog(
        "STATUS",
        `${e.payload.status}${e.payload.message ? ` (${e.payload.message})` : ""}`
      );
    }),

    listen<number>("discord:ping", (e) => {
      auth().setGatewayPing(e.payload);
      addLog("PING", `${e.payload} ms`);
    }),

    listen<Record<string, unknown>>("discord:ready", (e) => {
      const userObj = e.payload?.user as { username?: string } | undefined;
      addLog("READY", `Connected as ${userObj?.username ?? "user"}`);
      if (e.payload) {
        guild().seedFromReady(e.payload);
      }
      guild().loadGuilds();
      guild().loadDmChannels();
    }),

    listen<DiscordMessage>("discord:message_create", (e) => {
      const msg = e.payload;
      if (!msg?.channel_id || !msg?.id || !msg?.author?.id) return;
      chat().upsertMessage({
        ...msg,
        attachments: Array.isArray(msg.attachments) ? msg.attachments : [],
        embeds: Array.isArray(msg.embeds) ? msg.embeds : [],
        sticker_items: Array.isArray(msg.sticker_items) ? msg.sticker_items : [],
      });
      chat().clearTypingUser(msg.channel_id, msg.author.id);
      addLog("MESSAGE_CREATE", `#${msg.channel_id.slice(-4)} ${msg.author.username ?? "?"}`);
    }),

    listen<Partial<DiscordMessage> & { id: string; channel_id: string }>(
      "discord:message_update",
      (e) => {
        const patch = e.payload;
        if (!patch?.channel_id || !patch?.id) return;
        chat().patchMessage(patch.channel_id, patch.id, patch);
        addLog("MESSAGE_UPDATE", `${patch.id.slice(-6)}`);
      }
    ),

    listen<{ id: string; channel_id: string }>("discord:message_delete", (e) => {
      const { id, channel_id } = e.payload ?? {};
      if (!id || !channel_id) return;
      chat().removeMessage(channel_id, id);
      addLog("MESSAGE_DELETE", `${id.slice(-6)}`);
    }),

    listen<{
      action: "add" | "remove";
      data: {
        channel_id: string;
        message_id: string;
        user_id: string;
        emoji: DiscordEmoji;
      };
    }>("discord:reaction_update", (e) => {
      const { action, data } = e.payload ?? {};
      if (!data?.channel_id || !data?.message_id || !data?.emoji) return;
      const myId = auth().user?.id;
      chat().applyReactionEvent(
        data.channel_id,
        data.message_id,
        data.emoji,
        action,
        data.user_id === myId
      );
      addLog(
        action === "add" ? "REACTION_ADD" : "REACTION_REMOVE",
        `${data.emoji.name ?? "?"}`
      );
    }),

    listen<{
      channel_id: string;
      user_id: string;
      member?: { user?: { username?: string; global_name?: string } };
    }>("discord:typing_start", (e) => {
      const data = e.payload;
      if (!data?.channel_id || !data?.user_id) return;
      if (data.user_id === auth().user?.id) return;
      const username =
        data.member?.user?.global_name ||
        data.member?.user?.username ||
        "Someone";
      chat().setTypingUser(data.channel_id, data.user_id, username);
    }),

    listen<{ user?: { id?: string }; status?: string }>(
      "discord:presence_update",
      (e) => {
        const uid = e.payload?.user?.id;
        const status = e.payload?.status;
        if (uid && status) {
          addLog("PRESENCE", `${uid.slice(-4)} -> ${status}`);
        }
      }
    ),

    listen<{ event: string; id?: string }>("discord:guild_sync", (e) => {
      const evt = e.payload?.event;
      addLog("GUILD_SYNC", evt ?? "update");
      if (guildSyncTimer) window.clearTimeout(guildSyncTimer);
      guildSyncTimer = window.setTimeout(() => {
        guildSyncTimer = null;
        if (evt === "GUILD_CREATE") {
          guild().loadGuilds();
        } else if (
          evt === "CHANNEL_CREATE" ||
          evt === "CHANNEL_UPDATE" ||
          evt === "CHANNEL_DELETE"
        ) {
          const activeGuildId = guild().activeGuildId;
          if (activeGuildId === "DM") {
            guild().loadDmChannels();
          } else if (activeGuildId) {
            guild().loadChannels(activeGuildId);
          }
        }
      }, 600);
    }),
  ]);
}

export function detachGatewayListeners(): void {
  if (guildSyncTimer) {
    window.clearTimeout(guildSyncTimer);
    guildSyncTimer = null;
  }
  for (const fn of unlisteners) {
    try {
      fn();
    } catch {
      // ignore teardown errors
    }
  }
  unlisteners = [];
}
