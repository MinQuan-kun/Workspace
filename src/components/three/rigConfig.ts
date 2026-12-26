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

export interface WorkspaceConfig {
  accentColor: string;
  christmasEvent: boolean;
  newYearEvent?: boolean;
  mainWallpaper: string;
  laptopWallpaper: string;
  wallPosterLeft: string;
  wallPosterRight: string;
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

// Only true in `npm run dev` (never shown on production builds)
export const IS_DEV_MODE = process.env.NODE_ENV === "development";

export const ALLOW_PERSONAL_CUSTOMIZE = IS_DEV_MODE;
