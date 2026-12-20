import { memo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { FileText, MoreHorizontal } from "lucide-react";
import type { DiscordEmoji, DiscordMessage } from "../../types/discord";
import {
  formatCompactTime,
  formatFileSize,
  formatTimestamp,
  getAvatarUrl,
  getDisplayName,
} from "../../lib/formatters";
import { EmbedCard } from "./EmbedCard";

interface MessageItemProps {
  message: DiscordMessage;
  grouped: boolean;
  density: "cozy" | "compact";
  fontSize: number;
  showEmbeds: boolean;
  autoLoadImages: boolean;
  onOpenActions: (msg: DiscordMessage) => void;
  onToggleReaction: (msg: DiscordMessage, emoji: DiscordEmoji) => void;
  onImageClick: (url: string, alt: string, isVideo?: boolean) => void;
}

function SpoilerChip({ text }: { text: string }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((r) => !r);
      }}
      className={`px-1 rounded transition-colors ${
        revealed
          ? "bg-elevated text-text-primary"
          : "bg-[#202225] text-transparent hover:bg-[#2b2d31]"
      }`}
    >
      {text}
    </button>
  );
}

function RichContent({ content, fontSize }: { content: string; fontSize: number }) {
  // Split out ||spoiler|| segments safely while rendering Markdown inside normal segments
  const parts = content.split(/(\|\|[^|]+?\|\|)/g);

  return (
    <div
      className="discord-markdown text-text-primary leading-snug allow-select"
      style={{ fontSize }}
    >
      {parts.map((part, idx) => {
        if (part.startsWith("||") && part.endsWith("||") && part.length > 4) {
          return <SpoilerChip key={idx} text={part.slice(2, -2)} />;
        }
        if (!part) return null;
        return (
          <ReactMarkdown
            key={idx}
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ href, children }) => (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                >
                  {children}
                </a>
              ),
            }}
          >
            {part}
          </ReactMarkdown>
        );
      })}
    </div>
  );
}

function MessageItemInner({
  message,
  grouped,
  density,
  fontSize,
  showEmbeds,
  autoLoadImages,
  onOpenActions,
  onToggleReaction,
  onImageClick,
}: MessageItemProps) {
  const pressTimerRef = useRef<number | null>(null);
  const startPress = () => {
    if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
    pressTimerRef.current = window.setTimeout(() => {
      onOpenActions(message);
    }, 450);
  };
  const cancelPress = () => {
    if (pressTimerRef.current) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  const isCompactMode = density === "compact";
  const reply = message.referenced_message;

  return (
    <article
      onTouchStart={startPress}
      onTouchEnd={cancelPress}
      onTouchMove={cancelPress}
      onTouchCancel={cancelPress}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenActions(message);
      }}
      className={`group relative px-4 hover:bg-elevated/35 active:bg-elevated/50 transition-colors ${
        grouped || isCompactMode ? "py-0.5" : "pt-3 pb-1"
      }`}
    >
      {/* Reply preview connector */}
      {reply && (
        <div className="flex items-center gap-1.5 pl-5 mb-1 text-[11px] text-text-muted min-w-0">
          <span className="w-5 h-2.5 border-l-2 border-t-2 border-border-subtle rounded-tl-md shrink-0 -mb-1" />
          <img
            src={getAvatarUrl(reply.author, 32)}
            alt=""
            className="w-4 h-4 rounded-full shrink-0"
          />
          <span className="font-semibold text-text-primary/85 shrink-0">
            @{getDisplayName(reply.author)}
          </span>
          <span className="truncate opacity-85">
            {reply.content || "Attachment"}
          </span>
        </div>
      )}

      <div className="flex items-start gap-3 min-w-0">
        {/* Avatar or Compact Timestamp Gutter */}
        {!isCompactMode ? (
          grouped && !reply ? (
            <div className="w-10 shrink-0 text-[10px] text-text-muted/0 group-hover:text-text-muted/70 text-right pt-0.5 select-none">
              {formatCompactTime(message.timestamp)}
            </div>
          ) : (
            <img
              src={getAvatarUrl(message.author, 96)}
              alt={message.author.username}
              className="w-10 h-10 rounded-full object-cover shrink-0 bg-elevated mt-0.5"
              loading="lazy"
            />
          )
        ) : (
          <span className="w-11 shrink-0 text-[10px] text-text-muted pt-1 font-mono">
            {formatCompactTime(message.timestamp)}
          </span>
        )}

        {/* Body */}
        <div className="flex-1 min-w-0">
          {(!grouped || reply || isCompactMode) && (
            <div className="flex items-baseline gap-2 mb-0.5">
              <span className="font-semibold text-[14px] text-text-primary truncate">
                {getDisplayName(message.author)}
              </span>
              {message.author.bot && (
                <span className="px-1 py-0.2 rounded text-[9px] font-bold uppercase bg-accent text-white leading-tight">
                  BOT
                </span>
              )}
              {!isCompactMode && (
                <span className="text-[11px] text-text-muted shrink-0">
                  {formatTimestamp(message.timestamp)}
                </span>
              )}
            </div>
          )}

          {message.content && (
            <RichContent content={message.content} fontSize={fontSize} />
          )}

          {message.edited_timestamp && (
            <span className="text-[10px] text-text-muted ml-1">(edited)</span>
          )}

          {/* Attachments */}
          {message.attachments.length > 0 && (
            <div className="mt-1.5 flex flex-col gap-1.5">
              {message.attachments.map((att) => {
                const ct = att.content_type ?? "";
                const isImage =
                  ct.startsWith("image/") ||
                  /\.(png|jpe?g|gif|webp)$/i.test(att.filename);
                const isVideo =
                  ct.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(att.filename);

                if (isImage && autoLoadImages) {
                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onImageClick(att.url, att.filename, false);
                      }}
                      className="self-start rounded-lg overflow-hidden bg-rail border border-border-subtle/50 max-w-full"
                    >
                      <img
                        src={att.proxy_url || att.url}
                        alt={att.filename}
                        className="max-h-72 max-w-full w-auto object-contain"
                        loading="lazy"
                      />
                    </button>
                  );
                }

                if (isVideo && autoLoadImages) {
                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onImageClick(att.url, att.filename, true);
                      }}
                      className="self-start relative rounded-lg overflow-hidden bg-black border border-border-subtle/70 max-w-xs"
                    >
                      <video
                        src={att.url}
                        preload="metadata"
                        className="max-h-60 max-w-full"
                      />
                      <span className="absolute bottom-2 right-2 text-[10px] px-2 py-0.5 rounded bg-black/75 text-white">
                        Tap to play
                      </span>
                    </button>
                  );
                }

                return (
                  <a
                    key={att.id}
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-2.5 p-2.5 rounded-lg bg-sidebar border border-border-subtle max-w-xs hover:bg-elevated"
                  >
                    <FileText className="w-5 h-5 text-accent shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#5ea5ff] truncate">
                        {att.filename}
                      </p>
                      <p className="text-[10px] text-text-muted">
                        {formatFileSize(att.size)}
                      </p>
                    </div>
                  </a>
                );
              })}
            </div>
          )}

          {/* Embeds */}
          {showEmbeds &&
            message.embeds.map((embed, i) => (
              <EmbedCard
                key={i}
                embed={embed}
                autoLoadImages={autoLoadImages}
                onImageClick={(url, alt) => onImageClick(url, alt, false)}
              />
            ))}

          {/* Reactions */}
          {message.reactions && message.reactions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {message.reactions.map((r, i) => {
                const emojiKey = `${r.emoji.id ?? "u"}-${r.emoji.name ?? i}`;
                return (
                  <button
                    key={emojiKey}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleReaction(message, r.emoji);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs transition-colors active:scale-95 ${
                      r.me
                        ? "bg-accent/20 border-accent text-text-primary"
                        : "bg-elevated/80 border-border-subtle text-text-muted hover:border-text-muted/50"
                    }`}
                  >
                    {r.emoji.id ? (
                      <img
                        src={`https://cdn.discordapp.com/emojis/${r.emoji.id}.${
                          r.emoji.animated ? "gif" : "webp"
                        }?size=40`}
                        alt={r.emoji.name ?? "emoji"}
                        className="w-4 h-4 object-contain"
                      />
                    ) : (
                      <span>{r.emoji.name}</span>
                    )}
                    <span className="font-semibold text-[11px]">{r.count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Tap action button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenActions(message);
          }}
          aria-label="Message actions"
          className="p-1 rounded-md text-text-muted/50 hover:text-text-primary hover:bg-elevated shrink-0"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
}

export const MessageItem = memo(MessageItemInner);
