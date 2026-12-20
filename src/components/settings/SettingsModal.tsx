import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Copy,
  LogOut,
  RefreshCw,
  Trash2,
  Wifi,
  X,
} from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";
import { useSettingsStore } from "../../store/useSettingsStore";
import { useChatStore } from "../../store/useChatStore";
import { useGuildStore } from "../../store/useGuildStore";
import { getAvatarUrl, getDefaultAvatarUrl, getDisplayName } from "../../lib/formatters";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const {
    user,
    gatewayStatus,
    gatewayPingMs,
    gatewayLogs,
    logout,
    reconnectGateway,
  } = useAuthStore();
  const {
    theme,
    density,
    fontSize,
    reducedMotion,
    showEmbeds,
    autoLoadImages,
    sendOnEnter,
    updatePreferences,
  } = useSettingsStore();
  const clearCache = useChatStore((s) => s.clearCache);
  const resetGuilds = useGuildStore((s) => s.reset);

  const [copiedId, setCopiedId] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);

  const handleCopyId = () => {
    if (!user?.id) return;
    navigator.clipboard?.writeText(user.id).catch(() => {});
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleClearCache = () => {
    clearCache();
    setCacheCleared(true);
    window.setTimeout(() => setCacheCleared(false), 1800);
  };

  const handleLogout = async () => {
    await logout();
    clearCache();
    resetGuilds();
    onClose();
  };

  const statusColor =
    gatewayStatus === "connected"
      ? "text-status-online"
      : gatewayStatus === "connecting" || gatewayStatus === "reconnecting"
      ? "text-status-idle"
      : "text-status-dnd";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={reducedMotion ? false : { y: "100%", opacity: 0.8 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { y: "100%", opacity: 0.8 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 360, damping: 36 }
          }
          className="fixed inset-0 z-[65] bg-rail flex flex-col safe-top safe-bottom"
        >
          {/* Header */}
          <header className="px-4 h-14 border-b border-border-subtle flex items-center justify-between bg-sidebar shrink-0">
            <h2 className="text-base font-bold text-text-primary">Settings</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="p-2 rounded-full bg-elevated text-text-muted hover:text-text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          {/* Scrollable Cards */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
            {/* ACCOUNT */}
            <section className="space-y-2">
              <h3 className="px-1 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Account
              </h3>
              <div className="bg-canvas border border-border-subtle rounded-2xl p-4 space-y-4">
                <div className="flex items-center gap-3">
                  <img
                    src={getAvatarUrl(user, 128)}
                    onError={(e) => {
                      e.currentTarget.src = getDefaultAvatarUrl(user);
                    }}
                    referrerPolicy="no-referrer"
                    alt=""
                    className="w-12 h-12 rounded-full object-cover bg-elevated"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-text-primary truncate">
                      {getDisplayName(user)}
                    </p>
                    <p className="text-xs text-text-muted truncate">
                      @{user?.username}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="px-2.5 py-1.5 rounded-lg bg-elevated text-[11px] font-semibold text-text-primary flex items-center gap-1"
                  >
                    {copiedId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-status-online" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        ID
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border-subtle text-xs">
                  <div className="flex items-center gap-2">
                    <Wifi className={`w-4 h-4 ${statusColor}`} />
                    <span className="capitalize font-medium text-text-primary">
                      {gatewayStatus}
                    </span>
                    {gatewayPingMs != null && (
                      <span className="text-text-muted font-mono">
                        ({gatewayPingMs} ms)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={reconnectGateway}
                    className="px-2.5 py-1.5 rounded-lg bg-elevated hover:bg-border-subtle text-xs font-medium text-text-primary flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Reconnect
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Log Out
                </button>
              </div>
            </section>

            {/* APPEARANCE */}
            <section className="space-y-2">
              <h3 className="px-1 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Appearance
              </h3>
              <div className="bg-canvas border border-border-subtle rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-text-primary">Theme</span>
                  <div className="grid grid-cols-2 bg-sidebar p-0.5 rounded-lg border border-border-subtle">
                    <button
                      type="button"
                      onClick={() => updatePreferences({ theme: "classic-dark" })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold ${
                        theme === "classic-dark"
                          ? "bg-elevated text-text-primary"
                          : "text-text-muted"
                      }`}
                    >
                      Classic Dark
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePreferences({ theme: "amoled" })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold ${
                        theme === "amoled"
                          ? "bg-elevated text-text-primary"
                          : "text-text-muted"
                      }`}
                    >
                      AMOLED
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-border-subtle">
                  <span className="text-sm text-text-primary">
                    Message Density
                  </span>
                  <div className="grid grid-cols-2 bg-sidebar p-0.5 rounded-lg border border-border-subtle">
                    <button
                      type="button"
                      onClick={() => updatePreferences({ density: "cozy" })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold ${
                        density === "cozy"
                          ? "bg-elevated text-text-primary"
                          : "text-text-muted"
                      }`}
                    >
                      Cozy
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePreferences({ density: "compact" })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold ${
                        density === "compact"
                          ? "bg-elevated text-text-primary"
                          : "text-text-muted"
                      }`}
                    >
                      Compact
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-border-subtle space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-text-primary">Font Size</span>
                    <span className="text-xs font-mono text-text-muted">
                      {fontSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={13}
                    max={18}
                    step={1}
                    value={fontSize}
                    onChange={(e) =>
                      updatePreferences({ fontSize: Number(e.target.value) })
                    }
                    className="w-full accent-[#5865F2]"
                  />
                </div>

                <label className="flex items-center justify-between pt-3 border-t border-border-subtle text-sm cursor-pointer">
                  <span className="text-text-primary">Reduced Motion</span>
                  <input
                    type="checkbox"
                    checked={reducedMotion}
                    onChange={(e) =>
                      updatePreferences({ reducedMotion: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#5865F2]"
                  />
                </label>
              </div>
            </section>

            {/* CHAT & MEDIA */}
            <section className="space-y-2">
              <h3 className="px-1 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Chat & Media
              </h3>
              <div className="bg-canvas border border-border-subtle rounded-2xl p-4 space-y-3.5 text-sm">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-text-primary">Show Link Embeds</span>
                  <input
                    type="checkbox"
                    checked={showEmbeds}
                    onChange={(e) =>
                      updatePreferences({ showEmbeds: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#5865F2]"
                  />
                </label>
                <label className="flex items-center justify-between pt-3 border-t border-border-subtle cursor-pointer">
                  <span className="text-text-primary">Auto-Load Images</span>
                  <input
                    type="checkbox"
                    checked={autoLoadImages}
                    onChange={(e) =>
                      updatePreferences({ autoLoadImages: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#5865F2]"
                  />
                </label>
                <label className="flex items-center justify-between pt-3 border-t border-border-subtle cursor-pointer">
                  <span className="text-text-primary">Send on Enter</span>
                  <input
                    type="checkbox"
                    checked={sendOnEnter}
                    onChange={(e) =>
                      updatePreferences({ sendOnEnter: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#5865F2]"
                  />
                </label>
              </div>
            </section>

            {/* DEBUG & STORAGE */}
            <section className="space-y-2">
              <h3 className="px-1 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Debug & Storage
              </h3>
              <div className="bg-canvas border border-border-subtle rounded-2xl p-4 space-y-3">
                <button
                  type="button"
                  onClick={handleClearCache}
                  className="w-full py-2 rounded-xl bg-elevated hover:bg-border-subtle text-xs font-semibold text-text-primary flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {cacheCleared
                    ? "Local message cache cleared"
                    : "Clear Local Message Cache"}
                </button>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-text-muted">
                    Gateway Event Log (last 50)
                  </p>
                  <div className="h-44 overflow-y-auto rounded-xl bg-rail border border-border-subtle p-2.5 font-mono text-[10px] space-y-1 allow-select">
                    {gatewayLogs.length === 0 ? (
                      <p className="text-text-muted/60">No events logged yet.</p>
                    ) : (
                      gatewayLogs.map((log) => (
                        <div key={log.id} className="flex gap-2">
                          <span className="text-text-muted shrink-0">
                            {log.timestamp}
                          </span>
                          <span className="text-accent shrink-0 font-bold">
                            {log.event}
                          </span>
                          <span className="text-text-primary/85 truncate">
                            {log.detail}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-xs text-text-muted">
                  <span>App Version</span>
                  <span className="font-mono text-text-primary">
                    VeloCord v0.1.0
                  </span>
                </div>
              </div>
            </section>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
