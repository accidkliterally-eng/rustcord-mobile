import { useCallback, useEffect, useRef, useState } from "react";
import { Virtuoso, type VirtuosoHandle } from "react-virtuoso";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, Loader2 } from "lucide-react";
import { useChatStore } from "../../store/useChatStore";
import { useSettingsStore } from "../../store/useSettingsStore";
import { isWithinMinutes } from "../../lib/formatters";
import type { DiscordEmoji, DiscordMessage } from "../../types/discord";
import { MessageItem } from "./MessageItem";

const EMPTY_MESSAGES: DiscordMessage[] = [];

interface MessageListProps {
  channelId: string;
  onOpenActions: (msg: DiscordMessage) => void;
  onImageClick: (url: string, alt: string, isVideo?: boolean) => void;
}

export function MessageList({
  channelId,
  onOpenActions,
  onImageClick,
}: MessageListProps) {
  const messages = useChatStore(
    (s) => s.messagesByChannel[channelId] ?? EMPTY_MESSAGES
  );
  const loading = useChatStore((s) => s.loadingByChannel[channelId] ?? false);
  const loadingOlder = useChatStore(
    (s) => s.loadingOlderByChannel[channelId] ?? false
  );
  const hasMore = useChatStore((s) => s.hasMoreByChannel[channelId] ?? false);
  const loadOlderMessages = useChatStore((s) => s.loadOlderMessages);
  const toggleReaction = useChatStore((s) => s.toggleReaction);

  const { density, fontSize, showEmbeds, autoLoadImages, reducedMotion } =
    useSettingsStore();

  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [newMsgCount, setNewMsgCount] = useState(0);
  const [firstItemIndex, setFirstItemIndex] = useState(100_000);
  const prevLenRef = useRef(0);

  // Reset jump pill & index offset when switching channels
  useEffect(() => {
    setNewMsgCount(0);
    setAtBottom(true);
    setFirstItemIndex(100_000);
    prevLenRef.current = messages.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId]);

  useEffect(() => {
    const diff = messages.length - prevLenRef.current;
    if (diff > 0 && prevLenRef.current > 0 && !atBottom) {
      setNewMsgCount((c) => c + diff);
    }
    prevLenRef.current = messages.length;
  }, [messages.length, atBottom]);

  const handleStartReached = useCallback(async () => {
    if (!hasMore || loadingOlder) return;
    const prepended = await loadOlderMessages(channelId);
    if (prepended > 0) {
      setFirstItemIndex((idx) => idx - prepended);
    }
  }, [channelId, hasMore, loadingOlder, loadOlderMessages]);

  const handleToggleReaction = useCallback(
    (msg: DiscordMessage, emoji: DiscordEmoji) => {
      toggleReaction(msg.channel_id, msg.id, emoji);
    },
    [toggleReaction]
  );

  const scrollToBottom = () => {
    setNewMsgCount(0);
    virtuosoRef.current?.scrollToIndex({
      index: messages.length - 1,
      align: "end",
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  if (loading && messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-2 text-text-muted">
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
        <p className="text-xs">Loading messages...</p>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center text-text-muted">
        <p className="text-sm font-semibold text-text-primary">
          Quiet in here...
        </p>
        <p className="text-xs mt-1">Send the first message to start chatting.</p>
      </div>
    );
  }

  return (
    <div className="relative flex-1 min-h-0">
      <Virtuoso
        ref={virtuosoRef}
        data={messages}
        firstItemIndex={firstItemIndex}
        initialTopMostItemIndex={Math.max(0, messages.length - 1)}
        followOutput={(isAtBottom) => (isAtBottom ? "smooth" : false)}
        atBottomStateChange={(bottom) => {
          setAtBottom(bottom);
          if (bottom) setNewMsgCount(0);
        }}
        atBottomThreshold={100}
        startReached={handleStartReached}
        increaseViewportBy={{ top: 400, bottom: 200 }}
        components={{
          Header: () =>
            loadingOlder ? (
              <div className="py-3 flex items-center justify-center gap-2 text-xs text-text-muted">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading earlier messages...
              </div>
            ) : !hasMore ? (
              <div className="px-4 pt-6 pb-3 text-xs text-text-muted">
                This is the beginning of this channel history.
              </div>
            ) : null,
          Footer: () => <div className="h-2" />,
        }}
        itemContent={(index, msg) => {
          const arrayIdx = index - firstItemIndex;
          const prev = arrayIdx > 0 ? messages[arrayIdx - 1] : null;
          const grouped =
            !!prev &&
            prev.author.id === msg.author.id &&
            !msg.referenced_message &&
            isWithinMinutes(prev.timestamp, msg.timestamp, 5);

          return (
            <MessageItem
              message={msg}
              grouped={grouped}
              density={density}
              fontSize={fontSize}
              showEmbeds={showEmbeds}
              autoLoadImages={autoLoadImages}
              onOpenActions={onOpenActions}
              onToggleReaction={handleToggleReaction}
              onImageClick={onImageClick}
            />
          );
        }}
      />

      {/* New Messages Jump Pill */}
      <AnimatePresence>
        {!atBottom && newMsgCount > 0 && (
          <motion.button
            type="button"
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            onClick={scrollToBottom}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-accent text-white text-xs font-semibold shadow-lg flex items-center gap-1.5"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            {newMsgCount} new {newMsgCount === 1 ? "message" : "messages"}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
