import { intColorToHex } from "../../lib/formatters";
import type { DiscordEmbed } from "../../types/discord";

interface EmbedCardProps {
  embed: DiscordEmbed;
  autoLoadImages: boolean;
  onImageClick: (url: string, alt: string, isVideo?: boolean) => void;
}

export function EmbedCard({
  embed,
  autoLoadImages,
  onImageClick,
}: EmbedCardProps) {
  const accentColor = intColorToHex(embed.color);
  const imageUrl = embed.image?.url || embed.image?.proxy_url;
  const thumbUrl = embed.thumbnail?.url || embed.thumbnail?.proxy_url;
  const videoUrl = embed.video?.proxy_url || embed.video?.url;
  const isGifv = embed.type === "gifv";

  // Discord Tenor / Giphy GIF embeds render cleanly as borderless looping rounded videos
  if (isGifv && (videoUrl || thumbUrl || imageUrl)) {
    if (!autoLoadImages) return null;
    if (videoUrl) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onImageClick(videoUrl, embed.title || "GIF", true);
          }}
          className="block mt-1.5 rounded-2xl overflow-hidden bg-rail max-w-[280px] relative"
        >
          <video
            src={videoUrl}
            poster={thumbUrl || undefined}
            autoPlay
            loop
            muted
            playsInline
            className="max-h-72 w-auto max-w-full rounded-2xl block"
          />
          <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-md bg-black/70 text-[10px] font-bold text-white tracking-wide">
            GIF
          </span>
        </button>
      );
    }
    const fallbackGif = imageUrl || thumbUrl!;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onImageClick(fallbackGif, embed.title || "GIF", false);
        }}
        className="block mt-1.5 rounded-2xl overflow-hidden bg-rail max-w-[280px]"
      >
        <img
          src={fallbackGif}
          alt={embed.title || "GIF"}
          referrerPolicy="no-referrer"
          className="max-h-72 w-auto max-w-full object-contain rounded-2xl"
          loading="lazy"
        />
      </button>
    );
  }

  // Pure image embed (e.g. direct link to .gif / .png / .webp)
  if (
    embed.type === "image" &&
    !embed.title &&
    !embed.description &&
    (thumbUrl || imageUrl)
  ) {
    if (!autoLoadImages) return null;
    const directUrl = imageUrl || thumbUrl!;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onImageClick(directUrl, "Image", false);
        }}
        className="block mt-1.5 rounded-2xl overflow-hidden bg-rail max-w-[290px]"
      >
        <img
          src={directUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="max-h-72 w-auto max-w-full object-contain rounded-2xl"
          loading="lazy"
        />
      </button>
    );
  }

  return (
    <div
      className="mt-1.5 max-w-full sm:max-w-md rounded-2xl bg-sidebar/95 border border-border-subtle/70 overflow-hidden flex"
      style={{ borderLeft: `4px solid ${accentColor}` }}
    >
      <div className="p-3 min-w-0 flex-1 space-y-1.5">
        {embed.author?.name && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
            {embed.author.icon_url && (
              <img
                src={embed.author.icon_url}
                alt=""
                referrerPolicy="no-referrer"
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

        {videoUrl && autoLoadImages && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onImageClick(videoUrl, embed.title || "Video", true);
            }}
            className="block mt-2 rounded-xl overflow-hidden bg-black max-w-full"
          >
            <video
              src={videoUrl}
              poster={thumbUrl || undefined}
              controls
              playsInline
              className="max-h-64 max-w-full rounded-xl"
            />
          </button>
        )}

        {imageUrl && autoLoadImages && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onImageClick(imageUrl, embed.title || "Embed image", false);
            }}
            className="block mt-2 rounded-xl overflow-hidden bg-rail max-w-full"
          >
            <img
              src={imageUrl}
              alt={embed.title || "Embed image"}
              referrerPolicy="no-referrer"
              className="max-h-64 w-auto max-w-full object-contain rounded-xl"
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
                referrerPolicy="no-referrer"
                className="w-3.5 h-3.5 rounded-full object-cover"
              />
            )}
            <span className="truncate">{embed.footer.text}</span>
          </div>
        )}
      </div>

      {thumbUrl && autoLoadImages && !videoUrl && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onImageClick(thumbUrl, embed.title || "Thumbnail", false);
          }}
          className="p-3 pl-0 shrink-0 self-start"
        >
          <img
            src={thumbUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover bg-rail"
            loading="lazy"
          />
        </button>
      )}
    </div>
  );
}
