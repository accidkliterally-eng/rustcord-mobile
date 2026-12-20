import { create } from "zustand";
import { tauriApi } from "../lib/tauriApi";
import type { UserPreferences } from "../types/discord";

const DEFAULT_PREFS: UserPreferences = {
  theme: "classic-dark",
  density: "cozy",
  fontSize: 15,
  reducedMotion: false,
  showEmbeds: true,
  autoLoadImages: true,
  sendOnEnter: false,
};

function applyThemeToDom(prefs: UserPreferences) {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", prefs.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        "content",
        prefs.theme === "amoled" ? "#000000" : "#0E0E10"
      );
    }
  }
}

interface SettingsState extends UserPreferences {
  loaded: boolean;
  loadPreferences: () => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...DEFAULT_PREFS,
  loaded: false,

  loadPreferences: async () => {
    try {
      const saved = await tauriApi.loadPreferences();
      const merged: UserPreferences = { ...DEFAULT_PREFS, ...(saved ?? {}) };
      applyThemeToDom(merged);
      set({ ...merged, loaded: true });
    } catch {
      applyThemeToDom(DEFAULT_PREFS);
      set({ ...DEFAULT_PREFS, loaded: true });
    }
  },

  updatePreferences: async (patch) => {
    const current = get();
    const next: UserPreferences = {
      theme: patch.theme ?? current.theme,
      density: patch.density ?? current.density,
      fontSize: patch.fontSize ?? current.fontSize,
      reducedMotion: patch.reducedMotion ?? current.reducedMotion,
      showEmbeds: patch.showEmbeds ?? current.showEmbeds,
      autoLoadImages: patch.autoLoadImages ?? current.autoLoadImages,
      sendOnEnter: patch.sendOnEnter ?? current.sendOnEnter,
    };
    applyThemeToDom(next);
    set(next);
    try {
      await tauriApi.savePreferences(next);
    } catch {
      // ignore persistence errors silently on UI toggle
    }
  },
}));
