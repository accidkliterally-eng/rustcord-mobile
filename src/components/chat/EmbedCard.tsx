import { intColorToHex } from "../../lib/formatters";
import type { DiscordEmbed } from "../../types/discord";

interface EmbedCardProps {
  embed: DiscordEmbed;
  autoLoadImages: boolean;
  onImageClick: (url: string, alt: string) => void;
}

export function EmbedCard({
  embed,
  autoLoadImages,
  onImageClick,
}: EmbedCardProps) {
  const accentColor = intColorToHex(embed.color);
  const imageUrl = embed.image?.url || embed.image?.proxy_url;
  const thumbUrl = embed.thumbnail?.url || embed.thumbnail?.proxy_url;

  return (
    <div
      className="mt-1.5 max-w-full sm:max-w-md rounded-lg bg-sidebar border border-border-subtle/80 overflow-hidden flex"
      style={{ borderLeft: `4px solid ${accentColor}` }}
    >
      <div className="p-3 min-w-0 flex-1 space-y-1.5">
        {embed.author?.name && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
            {embed.author.icon_url && (
              <img
                src={embed.author.icon_url}
                alt=""
                className="w-4 h-4 rounded-full object-cover"
              />
            )}
            <span className="truncate">{embed.author.name}</span>
          </div>
        )}

        {embed.title &&
          (embed.url ? (
            <a
              href={embed.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-sm font-bold text-[#5ea5ff] hover:underline break-words"
            >
              {embed.title}
            </a>
          ) : (
            <p className="text-sm font-bold text-text-primary break-words">
              {embed.title}
            </p>
          ))}

        {embed.description && (
          <p className="text-xs text-text-primary/90 whitespace-pre-wrap break-words leading-relaxed allow-select">
            {embed.description}
          </p>
        )}

        {embed.fields && embed.fields.length > 0 && (
          <div className="grid grid-cols-12 gap-2 pt-1">
            {embed.fields.map((field, idx) => (
              <div
                key={idx}
                className={field.inline ? "col-span-6" : "col-span-12"}
              >
                <p className="text-[11px] font-bold text-text-primary break-words">
                  {field.name}
                </p>
                <p className="text-[11px] text-text-muted whitespace-pre-wrap break-words allow-select">
                  {field.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {imageUrl && autoLoadImages && (
          <button
            type="button"
            onClick={() => onImageClick(imageUrl, embed.title || "Embed image")}
            className="block mt-2 rounded-lg overflow-hidden bg-rail max-w-full"
          >
            <img
              src={imageUrl}
              alt={embed.title || "Embed image"}
              className="max-h-64 w-auto max-w-full object-contain rounded-lg"
              loading="lazy"
            />
          </button>
        )}

        {embed.footer?.text && (
          <div className="flex items-center gap-1.5 pt-1 text-[10px] text-text-muted">
            {embed.footer.icon_url && (
              <img
                src={embed.footer.icon_url}
                alt=""
                className="w-3.5 h-3.5 rounded-full object-cover"
              />
            )}
            <span className="truncate">{embed.footer.text}</span>
          </div>
        )}
      </div>

      {thumbUrl && autoLoadImages && (
        <button
          type="button"
          onClick={() => onImageClick(thumbUrl, embed.title || "Thumbnail")}
          className="p-3 pl-0 shrink-0 self-start"
        >
          <img
            src={thumbUrl}
            alt=""
            className="w-16 h-16 rounded-md object-cover bg-rail"
            loading="lazy"
          />
        </button>
      )}
    </div>
  );
}
