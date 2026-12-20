import { useState } from "react";
import { motion } from "framer-motion";
import { MessageCircle } from "lucide-react";
import { useGuildStore } from "../../store/useGuildStore";
import { getGuildIconUrl, getGuildMonogram } from "../../lib/formatters";
import { useSettingsStore } from "../../store/useSettingsStore";

interface ServerRailProps {
  onSelectGuild?: (guildId: string) => void;
}

function GuildAvatar({
  id,
  name,
  icon,
}: {
  id: string;
  name: string;
  icon?: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const iconUrl = !failed ? getGuildIconUrl(id, icon, 128) : null;

  if (iconUrl) {
    return (
      <img
        src={iconUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
        loading="lazy"
      />
    );
  }
  return <span className="text-[13px] font-bold">{getGuildMonogram(name)}</span>;
}

export function ServerRail({ onSelectGuild }: ServerRailProps) {
  const { guilds, activeGuildId, selectGuild } = useGuildStore();
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);

  const handlePick = (id: string) => {
    selectGuild(id);
    onSelectGuild?.(id);
  };

  const isDm = activeGuildId === "DM";

  return (
    <aside className="w-[68px] shrink-0 bg-rail flex flex-col items-center py-3 gap-2 overflow-y-auto safe-top">
      {/* Direct Messages Button */}
      <div className="relative flex items-center justify-center w-full">
        {isDm && (
          <motion.span
            layoutId={reducedMotion ? undefined : "rail-pill"}
            className="absolute left-0 w-1 h-9 rounded-r-full bg-text-primary"
            transition={{ type: "spring", stiffness: 500, damping: 35 }}
          />
        )}
        <button
          type="button"
          onClick={() => handlePick("DM")}
          aria-label="Direct Messages"
          className={`w-12 h-12 flex items-center justify-center transition-all duration-150 ${
            isDm
              ? "rounded-[16px] bg-accent text-white"
              : "rounded-full bg-elevated text-text-primary hover:rounded-[16px] hover:bg-accent"
          }`}
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      </div>

      <div className="w-8 h-[2px] rounded-full bg-border-subtle/80 my-0.5" />

      {/* Guild Icons */}
      {guilds.map((guild) => {
        const active = activeGuildId === guild.id;
        return (
          <div
            key={guild.id}
            className="relative flex items-center justify-center w-full"
          >
            {active && (
              <motion.span
                layoutId={reducedMotion ? undefined : "rail-pill"}
                className="absolute left-0 w-1 h-9 rounded-r-full bg-text-primary"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
              />
            )}
            <button
              type="button"
              onClick={() => handlePick(guild.id)}
              title={guild.name}
              aria-label={guild.name}
              className={`w-12 h-12 overflow-hidden flex items-center justify-center transition-all duration-150 ${
                active
                  ? "rounded-[16px] bg-accent text-white"
                  : "rounded-full bg-elevated text-text-primary hover:rounded-[16px] hover:bg-accent"
              }`}
            >
              <GuildAvatar id={guild.id} name={guild.name} icon={guild.icon} />
            </button>
          </div>
        );
      })}
    </aside>
  );
}
