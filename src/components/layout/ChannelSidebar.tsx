import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Hash,
  Megaphone,
  RefreshCw,
  Search,
  Settings,
  Volume2,
  X,
} from "lucide-react";
import { useGuildStore } from "../../store/useGuildStore";
import { useAuthStore } from "../../store/useAuthStore";
import {
  getAvatarUrl,
  getChannelDisplayName,
  getDefaultAvatarUrl,
  getDisplayName,
  getDmAvatar,
} from "../../lib/formatters";
import type { DiscordChannel } from "../../types/discord";

interface ChannelSidebarProps {
  onSelectChannel: (channelId: string) => void;
  onOpenSettings: () => void;
  searchFocusSignal?: number;
}

export function ChannelSidebar({
  onSelectChannel,
  onOpenSettings,
}: ChannelSidebarProps) {
  const {
    guilds,
    channelsByGuild,
    dmChannels,
    activeGuildId,
    activeChannelId,
    loadingGuilds,
    loadingChannels,
    error,
    loadGuilds,
    loadDmChannels,
    loadChannels,
    selectChannel,
  } = useGuildStore();
  const { user, gatewayStatus } = useAuthStore();

  const [query, setQuery] = useState("");
  const [collapsedCategories, setCollapsedCategories] = useState<
    Record<string, boolean>
  >({});

  const activeGuild = useMemo(
    () =>
      activeGuildId && activeGuildId !== "DM"
        ? guilds.find((g) => g.id === activeGuildId) ?? null
        : null,
    [guilds, activeGuildId]
  );

  const isDmMode = activeGuildId === "DM";
  const normalizedQuery = query.trim().toLowerCase();

  const { uncategorized, categories, childrenByParent } = useMemo(() => {
    const raw = (activeGuildId && channelsByGuild[activeGuildId]) || [];
    const cats = raw
      .filter((c) => c.type === 4)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const nonCats = raw
      .filter((c) => c.type !== 4)
      .filter((c) =>
        normalizedQuery
          ? getChannelDisplayName(c).toLowerCase().includes(normalizedQuery)
          : true
      )
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

    const map: Record<string, DiscordChannel[]> = {};
    const top: DiscordChannel[] = [];
    const catIds = new Set(cats.map((c) => c.id));

    for (const ch of nonCats) {
      if (ch.parent_id && catIds.has(ch.parent_id)) {
        if (!map[ch.parent_id]) map[ch.parent_id] = [];
        map[ch.parent_id].push(ch);
      } else {
        top.push(ch);
      }
    }

    return {
      uncategorized: top,
      categories: cats,
      childrenByParent: map,
    };
  }, [activeGuildId, channelsByGuild, normalizedQuery]);

  const filteredDms = useMemo(() => {
    if (!normalizedQuery) return dmChannels;
    return dmChannels.filter((dm) =>
      getChannelDisplayName(dm).toLowerCase().includes(normalizedQuery)
    );
  }, [dmChannels, normalizedQuery]);

  const toggleCategory = (catId: string) =>
    setCollapsedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));

  const handlePickChannel = (channel: DiscordChannel) => {
    if (channel.type === 2 || channel.type === 13) return;
    selectChannel(channel.id);
    onSelectChannel(channel.id);
  };

  const handleRefresh = () => {
    loadGuilds();
    loadDmChannels();
    if (activeGuildId && activeGuildId !== "DM") {
      loadChannels(activeGuildId);
    }
  };

  const statusColor =
    gatewayStatus === "connected"
      ? "bg-status-online"
      : gatewayStatus === "connecting" || gatewayStatus === "reconnecting"
      ? "bg-status-idle"
      : "bg-status-dnd";

  const renderChannelRow = (ch: DiscordChannel) => {
    const active = activeChannelId === ch.id;
    const isVoice = ch.type === 2 || ch.type === 13;
    const isAnnouncement = ch.type === 5;
    return (
      <button
        key={ch.id}
        type="button"
        onClick={() => handlePickChannel(ch)}
        disabled={isVoice}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition-colors ${
          active
            ? "bg-elevated text-text-primary font-semibold"
            : isVoice
            ? "text-text-muted/60 cursor-default"
            : "text-text-muted hover:bg-elevated/60 hover:text-text-primary"
        }`}
      >
        {isVoice ? (
          <Volume2 className="w-[18px] h-[18px] shrink-0 opacity-70" />
        ) : isAnnouncement ? (
          <Megaphone className="w-[18px] h-[18px] shrink-0 opacity-80" />
        ) : (
          <Hash className="w-[18px] h-[18px] shrink-0 opacity-75" />
        )}
        <span className="truncate text-[14.5px]">
          {getChannelDisplayName(ch)}
        </span>
        {isVoice && (
          <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-rail text-text-muted/80 font-medium">
            Voice
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex-1 min-w-0 bg-sidebar rounded-tl-[22px] mt-1.5 mr-1 flex flex-col overflow-hidden border-t border-l border-border-subtle/50 safe-top">
      {/* Header */}
      <div className="px-4 pt-3.5 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-bold text-text-primary truncate">
            {isDmMode ? "Messages" : activeGuild?.name ?? "Servers"}
          </h2>
          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh servers and messages"
            className="p-1.5 rounded-full text-text-muted hover:text-text-primary hover:bg-elevated transition-colors"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                loadingGuilds || loadingChannels ? "animate-spin" : ""
              }`}
            />
          </button>
        </div>

        <div className="mt-2.5 relative">
          <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isDmMode ? "Search" : "Search channels"}
            className="w-full pl-9 pr-8 py-2 rounded-full bg-rail text-[13.5px] text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-accent"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Error Banner */}
      {error && (
        <div className="mx-3 mb-2 p-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex flex-col gap-1.5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words">{error}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="self-start px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-200 font-semibold text-[11px]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Scrollable Channel / DM List */}
      <div className="flex-1 overflow-y-auto px-2 py-1.5 space-y-3">
        {isDmMode ? (
          filteredDms.length === 0 ? (
            <div className="text-xs text-text-muted px-4 py-8 text-center space-y-2">
              <p>
                {loadingGuilds
                  ? "Loading direct messages..."
                  : "No direct messages loaded yet."}
              </p>
              {!loadingGuilds && (
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="px-3.5 py-1.5 rounded-full bg-elevated text-text-primary font-semibold"
                >
                  Reload DMs
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-0.5">
              {filteredDms.map((dm) => {
                const active = activeChannelId === dm.id;
                const avatar = getDmAvatar(dm);
                const fallbackUser = dm.recipients?.[0];
                return (
                  <button
                    key={dm.id}
                    type="button"
                    onClick={() => {
                      selectChannel(dm.id);
                      onSelectChannel(dm.id);
                    }}
                    className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left transition-colors ${
                      active
                        ? "bg-elevated text-text-primary font-semibold"
                        : "text-text-muted hover:bg-elevated/60 hover:text-text-primary"
                    }`}
                  >
                    <div className="relative shrink-0">
                      {avatar ? (
                        <img
                          src={avatar}
                          onError={(e) => {
                            e.currentTarget.src =
                              getDefaultAvatarUrl(fallbackUser);
                          }}
                          referrerPolicy="no-referrer"
                          alt=""
                          className="w-9 h-9 rounded-full object-cover bg-elevated"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-accent/30 flex items-center justify-center text-xs font-bold text-accent">
                          {getChannelDisplayName(dm).slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] truncate text-text-primary/95">
                        {getChannelDisplayName(dm)}
                      </p>
                      {dm.type === 3 && dm.recipients && (
                        <p className="text-[11px] text-text-muted truncate">
                          {dm.recipients.length + 1} members
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : loadingGuilds || loadingChannels ? (
          <div className="space-y-2 px-2 py-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-8 rounded-xl bg-elevated/60 animate-pulse"
              />
            ))}
          </div>
        ) : guilds.length === 0 ? (
          <div className="text-xs text-text-muted px-4 py-8 text-center space-y-2">
            <p>No servers loaded yet.</p>
            <button
              type="button"
              onClick={handleRefresh}
              className="px-3.5 py-1.5 rounded-full bg-elevated text-text-primary font-semibold"
            >
              Load Servers
            </button>
          </div>
        ) : (
          <>
            {uncategorized.length > 0 && (
              <div className="space-y-0.5">
                {uncategorized.map(renderChannelRow)}
              </div>
            )}

            {categories.map((cat) => {
              const children = childrenByParent[cat.id] ?? [];
              if (normalizedQuery && children.length === 0) return null;
              const collapsed = !!collapsedCategories[cat.id];
              return (
                <div key={cat.id}>
                  <button
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className="w-full flex items-center gap-1 px-2 py-1 text-[11.5px] font-bold text-text-muted hover:text-text-primary"
                  >
                    {collapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{cat.name}</span>
                  </button>
                  {!collapsed && (
                    <div className="mt-0.5 space-y-0.5">
                      {children.map(renderChannelRow)}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* User Profile Bar */}
      <div className="mx-2 mb-2 px-2.5 py-2 rounded-2xl bg-rail/90 flex items-center gap-2.5">
        <div className="relative shrink-0">
          <img
            src={getAvatarUrl(user, 96)}
            onError={(e) => {
              e.currentTarget.src = getDefaultAvatarUrl(user);
            }}
            referrerPolicy="no-referrer"
            alt={user?.username ?? "User"}
            className="w-9 h-9 rounded-full object-cover bg-elevated"
          />
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-rail ${statusColor}`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-text-primary truncate">
            {getDisplayName(user)}
          </p>
          <p className="text-[11px] text-text-muted truncate capitalize">
            {gatewayStatus}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open Settings"
          className="p-2 rounded-full text-text-muted hover:text-text-primary hover:bg-elevated transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
