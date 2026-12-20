import { Home, MessageCircle, Search, Settings } from "lucide-react";

interface BottomNavProps {
  activeTab: "servers" | "dms" | "search" | "settings";
  onServers: () => void;
  onDms: () => void;
  onSearch: () => void;
  onSettings: () => void;
}

export function BottomNav({
  activeTab,
  onServers,
  onDms,
  onSearch,
  onSettings,
}: BottomNavProps) {
  const itemClass = (active: boolean) =>
    `flex-1 flex flex-col items-center justify-center gap-0.5 py-2 rounded-2xl text-[10.5px] font-semibold transition-colors ${
      active
        ? "text-text-primary bg-elevated/80"
        : "text-text-muted hover:text-text-primary"
    }`;

  return (
    <div className="px-2 pb-1.5 pt-1 bg-rail safe-bottom">
      <nav className="bg-sidebar/95 border border-border-subtle/60 rounded-3xl px-1.5 py-1 flex items-center gap-1 shadow-lg">
        <button
          type="button"
          onClick={onServers}
          className={itemClass(activeTab === "servers")}
        >
          <Home className="w-[18px] h-[18px]" />
          Home
        </button>
        <button
          type="button"
          onClick={onDms}
          className={itemClass(activeTab === "dms")}
        >
          <MessageCircle className="w-[18px] h-[18px]" />
          DMs
        </button>
        <button
          type="button"
          onClick={onSearch}
          className={itemClass(activeTab === "search")}
        >
          <Search className="w-[18px] h-[18px]" />
          Search
        </button>
        <button
          type="button"
          onClick={onSettings}
          className={itemClass(activeTab === "settings")}
        >
          <Settings className="w-[18px] h-[18px]" />
          You
        </button>
      </nav>
    </div>
  );
}
