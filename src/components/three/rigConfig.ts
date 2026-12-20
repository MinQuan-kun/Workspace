export type MonitorStyle = "cyber-ultrawide" | "retro-crt" | "dual-studio";
export type CaseStyle = "cyber-glass" | "stealth-matte" | "retro-beige";
export type DeskAccessory = "both" | "crystal-lamp" | "miku-standee";
export type ScreenWallpaperMode =
  | "monday-clock"
  | "hero-art"
  | "telemetry"
  | "nitro"
  | "custom";
export type LaptopScreenMode = ScreenWallpaperMode;

export interface RigConfig {
  monitorStyle: MonitorStyle;
  caseStyle: CaseStyle;
  accentColor: string;
  deskAccessory: DeskAccessory;
  monitorScreen: ScreenWallpaperMode;
  monitorCustomImage?: string;
  laptopScreen: ScreenWallpaperMode;
  laptopCustomImage?: string;
  lampOn: boolean;
  soundEnabled: boolean;
  christmasEvent: boolean;
}

export const DEFAULT_RIG_CONFIG: RigConfig = {
  monitorStyle: "dual-studio",
  caseStyle: "cyber-glass",
  accentColor: "#7856c9",
  deskAccessory: "both",
  monitorScreen: "custom",
  monitorCustomImage: "/images/screen/main_screen.jpg",
  laptopScreen: "custom",
  laptopCustomImage: "/images/screen/laptop_screen.jpg",
  lampOn: true,
  soundEnabled: false,
  christmasEvent: true,
};

export const ACCENT_PRESETS = [
  { name: "Resonance Violet", hex: "#7856c9" },
  { name: "Spectral Cyan", hex: "#7dd3fc" },
  { name: "Miku Teal", hex: "#39c5bb" },
  { name: "Crimson Pulse", hex: "#f43f5e" },
  { name: "Solar Amber", hex: "#f59e0b" },
];

export const RIG_STORAGE_KEY = "ikkun-3d-rig-v3";

// Disabled on public/GitHub/production builds unless NEXT_PUBLIC_ENABLE_CUSTOMIZE=true in .env.local
export const ALLOW_PERSONAL_CUSTOMIZE =
  process.env.NEXT_PUBLIC_ENABLE_CUSTOMIZE === "true";
