import workspaceJson from "@/data/workspace-config.json";

export interface CustomAppConfig {
  id: string;
  target?: "main" | "laptop" | "both";
  launchMode?: "embedded" | "external";
  label: string;
  windowTitle: string;
  engine: string;
  icon: string;
  playUrl?: string;
  repoUrl: string;
  gradient?: string;
}

export interface MusicTrackConfig {
  id: string;
  title: string;
  cover: string;
  src: string;
}

export interface BuiltinAppOverride {
  label?: string;
  engine?: string;
  playUrl?: string;
  repoUrl?: string;
}

export interface LaptopEgg {
  enabled: boolean;
  trigger: "visit" | "time" | "combined";
  probability: number;
  minutes: number;
  react: boolean;
  fade: boolean;
}

export interface WorkspaceConfig {
  accentColor: string;
  christmasEvent: boolean;
  newYearEvent?: boolean;
  tetEvent?: boolean;
  mainWallpaper: string;
  laptopWallpaper: string;
  secretWallpaper: string;
  laptopEgg: LaptopEgg;
  wallPosterLeft: string;
  wallPosterRight: string;
  roomPhotos?: string[];
  musicPlaylist: MusicTrackConfig[];
  hiddenApps: string[];
  appIcons: Record<string, string>;
  builtinApps?: Record<string, BuiltinAppOverride>;
  customApps: CustomAppConfig[];
}

export interface RigConfig extends WorkspaceConfig {
  soundEnabled: boolean;
  soundVolume: number;
}

export const INITIAL_WORKSPACE_CONFIG: WorkspaceConfig =
  workspaceJson as WorkspaceConfig;

export const DEFAULT_RIG_CONFIG: RigConfig = {
  ...INITIAL_WORKSPACE_CONFIG,
  soundEnabled: true,
  soundVolume: 60,
};

export const ACCENT_PRESETS = [
  { name: "Resonance Violet", hex: "#7856c9" },
  { name: "Spectral Cyan", hex: "#7dd3fc" },
  { name: "Miku Teal", hex: "#39c5bb" },
  { name: "Crimson Pulse", hex: "#f43f5e" },
  { name: "Solar Amber", hex: "#f59e0b" },
];

export const RIG_STORAGE_KEY = "ikkun-3d-sound-v1";

export const liveWallpapers = ["/images/screen/moon-gate.mp4", "/images/screen/last-train.mp4"];
export const mitaWallpapers = ["/images/screen/mita-menu.mp4", "/images/screen/mita-crazy.mp4"];
export const isVideo = (src: string) => /\.(mp4|webm|m4v)(?:[?#]|$)/i.test(src);
const winter = "/images/screen/miside-mita-winter-wallsflow-com.mp4";
const crazy = "/images/screen/YTSave.to_YouTube_Media_fXsPGWQYuWM_Crazy-Mita-Wallpaper-MiSide_001_1080p.mp4";
export function lightweightWallpaper(src: string) {
  if (src === winter) return "/images/screen/mita-winter-720.mp4";
  if (src === crazy) return "/images/screen/mita-crazy.mp4";
  return src;
}
export function wallpaperPoster(src: string, laptop: boolean) {
  if (src === winter || src === "/images/screen/mita-winter-720.mp4") return "/images/screen/mita-winter.jpg";
  if (src === crazy) return "/images/screen/mita-crazy.jpg";
  if (mitaWallpapers.includes(src)) return src.replace(/\.mp4$/, ".jpg");
  if (liveWallpapers.includes(src)) return src.replace(/\.mp4$/, ".png");
  return laptop ? "/images/screen/laptop_screen.jpg" : "/images/screen/main_screen.jpg";
}

// Only true in `npm run dev` (never shown on production builds)
export const IS_DEV_MODE = process.env.NODE_ENV === "development";

export const ALLOW_PERSONAL_CUSTOMIZE = IS_DEV_MODE;

/** Extracts clean URL if user pasted a full `<iframe src="...">` snippet. */
export function normalizePlayUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.includes("<iframe")) {
    const srcMatch = trimmed.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    const src = srcMatch?.[1]?.trim() ?? "";
    if (/^https?:\/\/itch\.io\/embed\/[0-9]+/i.test(src)) {
      const pageHref = trimmed.match(
        /https?:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9_-]+/i
      );
      if (pageHref?.[0]) return pageHref[0];
    }
    if (src) return src;
  }
  return trimmed;
}

/** Converts itch.io page / embed-upload URLs into official playable embed-upload URLs. */
export function toPlayableIframeSrc(raw?: string): string {
  const clean = normalizePlayUrlInput(raw ?? "");
  if (!clean) return "";
  const pageMatch = clean.match(
    /^https?:\/\/([a-z0-9-]+)\.itch\.io\/([a-z0-9_-]+)(?:\/)?(?:\?.*)?$/i
  );
  if (pageMatch) {
    const canonical = `https://${pageMatch[1].toLowerCase()}.itch.io/${pageMatch[2]}`;
    return `/api/itch-embed?url=${encodeURIComponent(canonical)}`;
  }
  const embedUploadMatch = clean.match(
    /^https?:\/\/itch\.io\/embed-upload\/([0-9]+)(?:\?.*)?$/i
  );
  if (embedUploadMatch) {
    return `https://itch.io/embed-upload/${embedUploadMatch[1]}?color=0b0d18`;
  }
  return clean;
}
