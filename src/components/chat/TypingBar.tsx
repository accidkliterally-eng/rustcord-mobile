import { useEffect } from "react";
import { useChatStore } from "../../store/useChatStore";

interface TypingBarProps {
  channelId: string;
}

export function TypingBar({ channelId }: TypingBarProps) {
  const typingUsers = useChatStore((s) => s.typingByChannel[channelId]);
  const pruneExpiredTyping = useChatStore((s) => s.pruneExpiredTyping);

  useEffect(() => {
    const id = window.setInterval(() => pruneExpiredTyping(), 1000);
    return () => window.clearInterval(id);
  }, [pruneExpiredTyping]);

  if (!typingUsers || typingUsers.length === 0) {
    return <div className="h-5 px-4" />;
  }

  const label =
    typingUsers.length === 1
      ? `${typingUsers[0].username} is typing...`
      : typingUsers.length === 2
      ? `${typingUsers[0].username} and ${typingUsers[1].username} are typing...`
      : "Several people are typing...";

  return (
    <div className="h-5 px-4 flex items-center gap-2 text-[11px] text-text-muted">
      <span className="inline-flex items-center gap-0.5">
        <span className="w-1.5 h-1.5 rounded-full bg-text-primary typing-dot" />
        <span className="w-1.5 h-1.5 rounded-full bg-text-primary typing-dot" />
        <span className="w-1.5 h-1.5 rounded-full bg-text-primary typing-dot" />
      </span>
      <span className="truncate font-medium">{label}</span>
    </div>
  );
}
