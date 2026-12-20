import { AnimatePresence, motion } from "framer-motion";
import { Copy, Pencil, Reply, Trash2 } from "lucide-react";
import type { DiscordMessage } from "../../types/discord";
import { useSettingsStore } from "../../store/useSettingsStore";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "🔥", "👀"];

interface MessageActionSheetProps {
  message: DiscordMessage | null;
  isOwn: boolean;
  onClose: () => void;
  onReply: (msg: DiscordMessage) => void;
  onQuickReact: (msg: DiscordMessage, emoji: string) => void;
  onCopy: (msg: DiscordMessage) => void;
  onEdit: (msg: DiscordMessage) => void;
  onDelete: (msg: DiscordMessage) => void;
}

export function MessageActionSheet({
  message,
  isOwn,
  onClose,
  onReply,
  onQuickReact,
  onCopy,
  onEdit,
  onDelete,
}: MessageActionSheetProps) {
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);

  return (
    <AnimatePresence>
      {message && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 z-[55]"
          />
          <motion.div
            initial={reducedMotion ? false : { y: "100%" }}
            animate={{ y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { y: "100%" }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 420, damping: 38 }
            }
            className="fixed left-0 right-0 bottom-0 z-[60] bg-sidebar border-t border-border-subtle rounded-t-2xl p-4 pb-6 safe-bottom shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-border-subtle mx-auto mb-4" />

            {/* Quick React Row */}
            <div className="flex items-center justify-between gap-2 mb-4">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onQuickReact(message, emoji);
                    onClose();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-elevated hover:bg-border-subtle text-xl transition-transform active:scale-90"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Action List */}
            <div className="bg-canvas border border-border-subtle rounded-2xl overflow-hidden divide-y divide-border-subtle">
              <button
                type="button"
                onClick={() => {
                  onReply(message);
                  onClose();
                }}
                className="w-full px-4 py-3 flex items-center gap-3 text-sm text-text-primary hover:bg-elevated/70"
              >
                <Reply className="w-4 h-4 text-text-muted" />
                Reply
              </button>

              <button
                type="button"
                onClick={() => {
                  onCopy(message);
                  onClose();
                }}
                className="w-full px-4 py-3 flex items-center gap-3 text-sm text-text-primary hover:bg-elevated/70"
              >
                <Copy className="w-4 h-4 text-text-muted" />
                Copy Text
              </button>

              {isOwn && (
                <button
                  type="button"
                  onClick={() => {
                    onEdit(message);
                    onClose();
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 text-sm text-text-primary hover:bg-elevated/70"
                >
                  <Pencil className="w-4 h-4 text-text-muted" />
                  Edit Message
                </button>
              )}

              {isOwn && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(message);
                    onClose();
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 text-sm text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Message
                </button>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
