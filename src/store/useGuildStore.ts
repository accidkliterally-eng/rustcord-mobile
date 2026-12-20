import { create } from "zustand";
import { tauriApi } from "../lib/tauriApi";
import { getErrorMessage } from "../lib/formatters";
import type { DiscordChannel, DiscordGuild } from "../types/discord";

interface GuildState {
  guilds: DiscordGuild[];
  channelsByGuild: Record<string, DiscordChannel[]>;
  dmChannels: DiscordChannel[];
  activeGuildId: string | null; // "DM" or guild snowflake string
  activeChannelId: string | null;
  loadingGuilds: boolean;
  loadingChannels: boolean;
  error: string | null;

  loadGuilds: () => Promise<void>;
  loadDmChannels: () => Promise<void>;
  loadChannels: (guildId: string) => Promise<void>;
  seedFromReady: (payload: Record<string, unknown>) => void;
  selectGuild: (guildId: string) => Promise<void>;
  selectChannel: (channelId: string) => void;
  getActiveChannel: () => DiscordChannel | null;
  getActiveGuild: () => DiscordGuild | null;
  reset: () => void;
}

export const useGuildStore = create<GuildState>((set, get) => ({
  guilds: [],
  channelsByGuild: {},
  dmChannels: [],
  activeGuildId: null,
  activeChannelId: null,
  loadingGuilds: false,
  loadingChannels: false,
  error: null,

  loadGuilds: async () => {
    set({ loadingGuilds: true, error: null });
    try {
      const guilds = await tauriApi.fetchGuilds();
      set({ guilds, loadingGuilds: false });

      if (!get().activeGuildId) {
        if (guilds.length > 0) {
          await get().selectGuild(guilds[0].id);
        } else {
          set({ activeGuildId: "DM" });
        }
      }
    } catch (err) {
      set({ error: getErrorMessage(err), loadingGuilds: false });
    }
  },

  loadDmChannels: async () => {
    try {
      const dms = await tauriApi.fetchDmChannels();
      dms.sort((a, b) => {
        const aId = a.last_message_id ?? "0";
        const bId = b.last_message_id ?? "0";
        return bId.localeCompare(aId);
      });
      set({ dmChannels: dms });
    } catch (err) {
      if (get().dmChannels.length === 0) {
        set({ error: getErrorMessage(err) });
      }
    }
  },

  seedFromReady: (payload) => {
    const rawGuilds = Array.isArray(payload.guilds) ? payload.guilds : [];
    const parsedGuilds: DiscordGuild[] = [];
    const channelsMap: Record<string, DiscordChannel[]> = {};

    for (const entry of rawGuilds) {
      if (!entry || typeof entry !== "object") continue;
      const g = entry as Record<string, unknown>;
      const props = (g.properties as Record<string, unknown> | undefined) ?? g;
      const id = typeof g.id === "string" ? g.id : null;
      const name =
        typeof props.name === "string"
          ? props.name
          : typeof g.name === "string"
          ? g.name
          : null;
      if (!id || !name) continue;
      const icon =
        typeof props.icon === "string"
          ? props.icon
          : typeof g.icon === "string"
          ? g.icon
          : null;
      parsedGuilds.push({ id, name, icon });

      if (Array.isArray(g.channels) && g.channels.length > 0) {
        const chs = (g.channels as DiscordChannel[])
          .filter((c) => c && typeof c.id === "string")
          .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
        channelsMap[id] = chs;
      }
    }

    const rawDms = Array.isArray(payload.private_channels)
      ? (payload.private_channels as DiscordChannel[]).filter(
          (c) => c && typeof c.id === "string"
        )
      : [];
    rawDms.sort((a, b) =>
      (b.last_message_id ?? "0").localeCompare(a.last_message_id ?? "0")
    );

    set((state) => ({
      guilds: parsedGuilds.length > 0 ? parsedGuilds : state.guilds,
      channelsByGuild:
        Object.keys(channelsMap).length > 0
          ? { ...state.channelsByGuild, ...channelsMap }
          : state.channelsByGuild,
      dmChannels: rawDms.length > 0 ? rawDms : state.dmChannels,
      activeGuildId:
        state.activeGuildId ?? (parsedGuilds[0]?.id ?? (rawDms.length > 0 ? "DM" : null)),
    }));
  },

  loadChannels: async (guildId) => {
    set({ loadingChannels: true, error: null });
    try {
      const channels = await tauriApi.fetchChannels(guildId);
      channels.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
      set((state) => ({
        channelsByGuild: {
          ...state.channelsByGuild,
          [guildId]: channels,
        },
        loadingChannels: false,
      }));
    } catch (err) {
      set({ error: getErrorMessage(err), loadingChannels: false });
    }
  },

  selectGuild: async (guildId) => {
    set({ activeGuildId: guildId });
    if (guildId === "DM") {
      await get().loadDmChannels();
      const firstDm = get().dmChannels[0];
      if (firstDm && !get().activeChannelId) {
        set({ activeChannelId: firstDm.id });
      }
      return;
    }

    if (!get().channelsByGuild[guildId]) {
      await get().loadChannels(guildId);
    }

    const list = get().channelsByGuild[guildId] ?? [];
    const currentInGuild = list.find((c) => c.id === get().activeChannelId);
    if (!currentInGuild) {
      const firstText = list.find((c) => c.type === 0 || c.type === 5);
      if (firstText) {
        set({ activeChannelId: firstText.id });
      }
    }
  },

  selectChannel: (channelId) => set({ activeChannelId: channelId }),

  getActiveChannel: () => {
    const { activeGuildId, activeChannelId, dmChannels, channelsByGuild } =
      get();
    if (!activeChannelId) return null;
    if (activeGuildId === "DM") {
      return dmChannels.find((c) => c.id === activeChannelId) ?? null;
    }
    if (activeGuildId) {
      return (
        channelsByGuild[activeGuildId]?.find((c) => c.id === activeChannelId) ??
        null
      );
    }
    // fallback search
    const fromDm = dmChannels.find((c) => c.id === activeChannelId);
    if (fromDm) return fromDm;
    for (const list of Object.values(channelsByGuild)) {
      const found = list.find((c) => c.id === activeChannelId);
      if (found) return found;
    }
    return null;
  },

  getActiveGuild: () => {
    const { activeGuildId, guilds } = get();
    if (!activeGuildId || activeGuildId === "DM") return null;
    return guilds.find((g) => g.id === activeGuildId) ?? null;
  },

  reset: () =>
    set({
      guilds: [],
      channelsByGuild: {},
      dmChannels: [],
      activeGuildId: null,
      activeChannelId: null,
      loadingGuilds: false,
      loadingChannels: false,
      error: null,
    }),
}));
