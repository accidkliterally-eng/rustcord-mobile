import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Hash,
  Megaphone,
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
    loadingChannels,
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
    if (channel.type === 2 || channel.type === 13) return; // read-only voice badge
    selectChannel(channel.id);
    onSelectChannel(channel.id);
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
        className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-colors ${
          active
            ? "bg-elevated text-text-primary font-medium"
            : isVoice
            ? "text-text-muted/65 cursor-default"
            : "text-text-muted hover:bg-elevated/60 hover:text-text-primary"
        }`}
      >
        {isVoice ? (
          <Volume2 className="w-4 h-4 shrink-0 opacity-70" />
        ) : isAnnouncement ? (
          <Megaphone className="w-4 h-4 shrink-0 opacity-80" />
        ) : (
          <Hash className="w-4 h-4 shrink-0 opacity-80" />
        )}
        <span className="truncate text-[14px]">{getChannelDisplayName(ch)}</span>
        {isVoice && (
          <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-rail text-text-muted/80 uppercase tracking-wide">
            Voice
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex-1 min-w-0 bg-sidebar flex flex-col safe-top">
      {/* Header */}
      <div className="px-4 pt-3 pb-2.5 border-b border-border-subtle/70">
        <h2 className="text-[16px] font-bold text-text-primary truncate">
          {isDmMode ? "Direct Messages" : activeGuild?.name ?? "Servers"}
        </h2>
        <div className="mt-2.5 relative">
          <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isDmMode ? "Find conversation..." : "Search channels..."}
            className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-rail border border-border-subtle/60 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Channel / DM List */}
      <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-3">
        {isDmMode ? (
          filteredDms.length === 0 ? (
            <p className="text-xs text-text-muted px-3 py-6 text-center">
              No direct messages found.
            </p>
          ) : (
            <div className="space-y-0.5">
              {filteredDms.map((dm) => {
                const active = activeChannelId === dm.id;
                const avatar = getDmAvatar(dm);
                return (
                  <button
                    key={dm.id}
                    type="button"
                    onClick={() => {
                      selectChannel(dm.id);
                      onSelectChannel(dm.id);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                      active
                        ? "bg-elevated text-text-primary font-medium"
                        : "text-text-muted hover:bg-elevated/60 hover:text-text-primary"
                    }`}
                  >
                    {avatar ? (
                      <img
                        src={avatar}
                        alt=""
                        className="w-8 h-8 rounded-full object-cover shrink-0 bg-elevated"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-accent/30 flex items-center justify-center text-xs font-semibold text-accent shrink-0">
                        {getChannelDisplayName(dm).slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] truncate">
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
        ) : loadingChannels ? (
          <div className="space-y-2 px-2 py-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-7 rounded-lg bg-elevated/60 animate-pulse"
              />
            ))}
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
                    className="w-full flex items-center gap-1 px-1.5 py-1 text-[11px] font-bold uppercase tracking-wider text-text-muted hover:text-text-primary"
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
      <div className="px-3 py-2.5 bg-rail/80 border-t border-border-subtle/70 flex items-center gap-2.5">
        <div className="relative shrink-0">
          <img
            src={getAvatarUrl(user, 96)}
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
          className="p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-elevated transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
