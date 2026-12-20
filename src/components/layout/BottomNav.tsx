import { Hash, MessageCircle, Search, Settings } from "lucide-react";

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
    `flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
      active ? "text-text-primary" : "text-text-muted hover:text-text-primary"
    }`;

  return (
    <nav className="bg-rail border-t border-border-subtle flex items-center safe-bottom">
      <button
        type="button"
        onClick={onServers}
        className={itemClass(activeTab === "servers")}
      >
        <Hash className="w-5 h-5" />
        Servers
      </button>
      <button
        type="button"
        onClick={onDms}
        className={itemClass(activeTab === "dms")}
      >
        <MessageCircle className="w-5 h-5" />
        DMs
      </button>
      <button
        type="button"
        onClick={onSearch}
        className={itemClass(activeTab === "search")}
      >
        <Search className="w-5 h-5" />
        Search
      </button>
      <button
        type="button"
        onClick={onSettings}
        className={itemClass(activeTab === "settings")}
      >
        <Settings className="w-5 h-5" />
        Settings
      </button>
    </nav>
  );
}
