import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Hash, Info, Pin, X } from "lucide-react";
import { useGuildStore } from "../../store/useGuildStore";
import { useChatStore } from "../../store/useChatStore";
import { useSettingsStore } from "../../store/useSettingsStore";
import {
  formatTimestamp,
  getAvatarUrl,
  getChannelDisplayName,
  getDefaultAvatarUrl,
  getDisplayName,
} from "../../lib/formatters";

interface MemberDrawerProps {
  open: boolean;
  onClose: () => void;
}

type DrawerTab = "info" | "pins";

export function MemberDrawer({ open, onClose }: MemberDrawerProps) {
  const { getActiveChannel, getActiveGuild } = useGuildStore();
  const { pinsByChannel, loadPins } = useChatStore();
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const [tab, setTab] = useState<DrawerTab>("info");

  const channel = getActiveChannel();
  const guild = getActiveGuild();
  const pins = channel ? pinsByChannel[channel.id] ?? [] : [];

  useEffect(() => {
    if (open && channel && tab === "pins") {
      loadPins(channel.id);
    }
  }, [open, channel, tab, loadPins]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 z-40"
          />
          <motion.aside
            initial={reducedMotion ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { x: "100%" }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 380, damping: 36, mass: 0.9 }
            }
            className="fixed top-0 right-0 bottom-0 w-[80vw] max-w-sm bg-sidebar border-l border-border-subtle z-50 flex flex-col safe-top safe-bottom shadow-2xl"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Hash className="w-4 h-4 text-text-muted shrink-0" />
                <span className="font-bold text-sm text-text-primary truncate">
                  {channel ? getChannelDisplayName(channel) : "Details"}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-elevated"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 gap-1 p-2 border-b border-border-subtle">
              <button
                type="button"
                onClick={() => setTab("info")}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  tab === "info"
                    ? "bg-elevated text-text-primary"
                    : "text-text-muted hover:text-text-primary"
                }`}
              >
                <Info className="w-3.5 h-3.5" />
                Channel Info
              </button>
              <button
                type="button"
                onClick={() => setTab("pins")}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  tab === "pins"
                    ? "bg-elevated text-text-primary"
                    : "text-text-muted hover:text-text-primary"
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                Pinned ({pins.length})
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {tab === "info" ? (
                <>
                  <div className="bg-canvas border border-border-subtle rounded-xl p-3.5 space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                      Topic
                    </p>
                    <p className="text-sm text-text-primary whitespace-pre-wrap break-words allow-select">
                      {channel?.topic?.trim() || "No channel topic set."}
                    </p>
                  </div>

                  <div className="bg-canvas border border-border-subtle rounded-xl p-3.5 space-y-2.5 text-xs">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                      Metadata
                    </p>
                    {guild && (
                      <div className="flex justify-between gap-2">
                        <span className="text-text-muted">Server</span>
                        <span className="text-text-primary font-medium truncate">
                          {guild.name}
                        </span>
                      </div>
                    )}
                    {channel && (
                      <>
                        <div className="flex justify-between gap-2">
                          <span className="text-text-muted">Channel ID</span>
                          <span className="text-text-primary font-mono text-[11px] allow-select">
                            {channel.id}
                          </span>
                        </div>
                        {channel.nsfw && (
                          <div className="flex justify-between gap-2">
                            <span className="text-text-muted">Content</span>
                            <span className="text-rose-400 font-semibold">
                              Age-restricted
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </>
              ) : pins.length === 0 ? (
                <div className="py-12 text-center text-text-muted text-xs">
                  <Pin className="w-7 h-7 mx-auto mb-2 opacity-40" />
                  No pinned messages in this channel.
                </div>
              ) : (
                <div className="space-y-3">
                  {pins.map((msg) => (
                    <div
                      key={msg.id}
                      className="bg-canvas border border-border-subtle rounded-xl p-3 space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <img
                          src={getAvatarUrl(msg.author, 64)}
                          onError={(e) => {
                            e.currentTarget.src = getDefaultAvatarUrl(msg.author);
                          }}
                          referrerPolicy="no-referrer"
                          alt=""
                          className="w-6 h-6 rounded-full object-cover bg-elevated"
                        />
                        <span className="text-xs font-semibold text-text-primary truncate">
                          {getDisplayName(msg.author)}
                        </span>
                        <span className="text-[10px] text-text-muted ml-auto shrink-0">
                          {formatTimestamp(msg.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-text-primary/90 whitespace-pre-wrap break-words allow-select">
                        {msg.content ||
                          (msg.attachments.length > 0
                            ? `${msg.attachments.length} attachment(s)`
                            : "(embed)")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
