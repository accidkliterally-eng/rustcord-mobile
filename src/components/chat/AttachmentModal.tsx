import { AnimatePresence, motion } from "framer-motion";
import { Download, X } from "lucide-react";
import { useSettingsStore } from "../../store/useSettingsStore";

export interface AttachmentPreview {
  url: string;
  alt: string;
  isVideo?: boolean;
}

interface AttachmentModalProps {
  preview: AttachmentPreview | null;
  onClose: () => void;
}

export function AttachmentModal({ preview, onClose }: AttachmentModalProps) {
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);

  return (
    <AnimatePresence>
      {preview && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[70] bg-black/92 flex flex-col items-center justify-center p-4 safe-top safe-bottom"
        >
          <div
            className="w-full flex items-center justify-between mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs text-white/80 truncate pr-3">{preview.alt}</p>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={preview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
                aria-label="Open original"
              >
                <Download className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <motion.div
            initial={reducedMotion ? false : { scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { scale: 0.94, opacity: 0 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 360, damping: 32 }
            }
            onClick={(e) => e.stopPropagation()}
            className="flex-1 w-full flex items-center justify-center overflow-auto"
          >
            {preview.isVideo ? (
              <video
                src={preview.url}
                controls
                autoPlay
                loop
                playsInline
                className="max-h-full max-w-full rounded-2xl"
              />
            ) : (
              <img
                src={preview.url}
                alt={preview.alt}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain rounded-2xl touch-pinch-zoom"
              />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
