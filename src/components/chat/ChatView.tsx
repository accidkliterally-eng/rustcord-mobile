import { useEffect, useState } from "react";
import { Hash, Menu, Users, X } from "lucide-react";
import { useGuildStore } from "../../store/useGuildStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useChatStore } from "../../store/useChatStore";
import { getChannelDisplayName } from "../../lib/formatters";
import type { DiscordMessage } from "../../types/discord";
import { MessageList } from "./MessageList";
import { TypingBar } from "./TypingBar";
import { MessageComposer } from "./MessageComposer";
import { MessageActionSheet } from "./MessageActionSheet";
import { AttachmentModal, type AttachmentPreview } from "./AttachmentModal";

interface ChatViewProps {
  onOpenLeftDrawer: () => void;
  onOpenRightDrawer: () => void;
}

export function ChatView({
  onOpenLeftDrawer,
  onOpenRightDrawer,
}: ChatViewProps) {
  const { activeChannelId, getActiveChannel } = useGuildStore();
  const { user, gatewayStatus } = useAuthStore();
  const {
    loadMessages,
    error,
    clearError,
    setReplyTo,
    setEditingMessage,
    deleteMessage,
    toggleReaction,
  } = useChatStore();

  const [selectedMsg, setSelectedMsg] = useState<DiscordMessage | null>(null);
  const [preview, setPreview] = useState<AttachmentPreview | null>(null);

  const channel = getActiveChannel();
  const channelName = channel ? getChannelDisplayName(channel) : "VeloCord";

  useEffect(() => {
    if (activeChannelId) {
      loadMessages(activeChannelId);
    }
  }, [activeChannelId, loadMessages]);

  const statusDot =
    gatewayStatus === "connected"
      ? "bg-status-online"
      : gatewayStatus === "connecting" || gatewayStatus === "reconnecting"
      ? "bg-status-idle"
      : "bg-status-dnd";

  const handleCopy = (msg: DiscordMessage) => {
    if (msg.content && navigator.clipboard) {
      navigator.clipboard.writeText(msg.content).catch(() => {});
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-canvas">
      {/* Sticky Top Header */}
      <header className="shrink-0 bg-canvas border-b border-border-subtle/80 safe-top">
        <div className="h-12 px-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenLeftDrawer}
            aria-label="Open servers and channels"
            className="p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-elevated"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0 flex items-center gap-1.5">
            <Hash className="w-4 h-4 text-text-muted shrink-0" />
            <h1 className="text-[15px] font-bold text-text-primary truncate">
              {channelName}
            </h1>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ml-1 ${statusDot}`}
              title={`Gateway: ${gatewayStatus}`}
            />
          </div>

          <button
            type="button"
            onClick={onOpenRightDrawer}
            aria-label="Open channel info and pins"
            className="p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-elevated"
          >
            <Users className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Inline Chat Error Toast */}
      {error && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-2">
          <span className="truncate">{error}</span>
          <button type="button" onClick={clearError} className="shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Body */}
      {activeChannelId ? (
        <>
          <MessageList
            channelId={activeChannelId}
            onOpenActions={setSelectedMsg}
            onImageClick={(url, alt, isVideo) =>
              setPreview({ url, alt, isVideo })
            }
          />
          <TypingBar channelId={activeChannelId} />
          <MessageComposer
            channelId={activeChannelId}
            channelName={channelName}
          />
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center text-text-muted">
          <p className="text-base font-bold text-text-primary">
            Welcome to VeloCord
          </p>
          <p className="text-xs mt-1.5 max-w-xs">
            Open the menu or swipe right to pick a server channel or direct
            message.
          </p>
        </div>
      )}

      {/* Action Bottom Sheet */}
      <MessageActionSheet
        message={selectedMsg}
        isOwn={!!selectedMsg && selectedMsg.author.id === user?.id}
        onClose={() => setSelectedMsg(null)}
        onReply={setReplyTo}
        onQuickReact={(msg, emoji) =>
          toggleReaction(msg.channel_id, msg.id, { name: emoji })
        }
        onCopy={handleCopy}
        onEdit={setEditingMessage}
        onDelete={(msg) => deleteMessage(msg.channel_id, msg.id)}
      />

      {/* Fullscreen Attachment Modal */}
      <AttachmentModal preview={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
