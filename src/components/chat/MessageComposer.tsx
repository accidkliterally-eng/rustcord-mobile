import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SendHorizontal, Smile, X } from "lucide-react";
import { useChatStore } from "../../store/useChatStore";
import { useSettingsStore } from "../../store/useSettingsStore";
import { getDisplayName } from "../../lib/formatters";

const EMOJI_TRAY = [
  "😀",
  "😂",
  "😍",
  "🥰",
  "😎",
  "🤔",
  "😭",
  "🙏",
  "👍",
  "👎",
  "❤️",
  "🔥",
  "✨",
  "🎉",
  "👀",
  "💯",
];

interface MessageComposerProps {
  channelId: string;
  channelName: string;
}

export function MessageComposer({
  channelId,
  channelName,
}: MessageComposerProps) {
  const {
    replyToMessage,
    editingMessage,
    setReplyTo,
    setEditingMessage,
    sendMessage,
    editMessage,
    triggerTyping,
  } = useChatStore();
  const sendOnEnter = useSettingsStore((s) => s.sendOnEnter);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.content);
      textareaRef.current?.focus();
    }
  }, [editingMessage]);

  useEffect(() => {
    if (replyToMessage) {
      textareaRef.current?.focus();
    }
  }, [replyToMessage]);

  // Auto-grow textarea height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text]);

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      const ok = editingMessage
        ? await editMessage(channelId, editingMessage.id, trimmed)
        : await sendMessage(channelId, trimmed);
      if (ok) {
        setText("");
        setEmojiOpen(false);
      }
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (sendOnEnter && e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="bg-canvas border-t border-border-subtle/70 px-3 pt-1.5 pb-2 safe-bottom">
      {/* Reply or Edit Banner */}
      <AnimatePresence>
        {(replyToMessage || editingMessage) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-1.5"
          >
            <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-sidebar border border-border-subtle text-xs">
              <span className="text-text-muted truncate">
                {editingMessage ? (
                  <span className="text-amber-300 font-semibold">
                    Editing message
                  </span>
                ) : (
                  <>
                    Replying to{" "}
                    <span className="text-text-primary font-semibold">
                      @{getDisplayName(replyToMessage?.author)}
                    </span>
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (editingMessage) {
                    setEditingMessage(null);
                    setText("");
                  } else {
                    setReplyTo(null);
                  }
                }}
                className="p-0.5 text-text-muted hover:text-text-primary"
                aria-label="Cancel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Emoji Tray */}
      <AnimatePresence>
        {emojiOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-2"
          >
            <div className="grid grid-cols-8 gap-1 p-2 rounded-xl bg-sidebar border border-border-subtle">
              {EMOJI_TRAY.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setText((prev) => prev + emoji)}
                  className="py-1.5 text-lg rounded-lg hover:bg-elevated active:scale-90 transition-transform"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input Row */}
      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => setEmojiOpen((o) => !o)}
          aria-label="Toggle emoji tray"
          className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center transition-colors ${
            emojiOpen
              ? "bg-accent text-white"
              : "bg-elevated text-text-muted hover:text-text-primary"
          }`}
        >
          <Smile className="w-5 h-5" />
        </button>

        <div className="flex-1 bg-elevated rounded-full px-4 py-2.5 flex items-center border border-border-subtle/50">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value.trim().length > 0 && !editingMessage) {
                triggerTyping(channelId);
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              editingMessage
                ? "Edit your message..."
                : `Message #${channelName}`
            }
            className="w-full bg-transparent text-[14.5px] text-text-primary placeholder:text-text-muted resize-none focus:outline-none max-h-32 leading-snug"
          />
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={handleSubmit}
          disabled={!text.trim() || sending}
          aria-label="Send message"
          className="w-10 h-10 shrink-0 rounded-full bg-accent hover:bg-accent-hover disabled:opacity-40 text-white flex items-center justify-center transition-colors shadow-md"
        >
          <SendHorizontal className="w-4 h-4" />
        </motion.button>
      </div>
    </div>
  );
}
