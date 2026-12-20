export interface RigConfig {
  accentColor: string;
  soundEnabled: boolean;
  christmasEvent: boolean;
}

export const DEFAULT_RIG_CONFIG: RigConfig = {
  accentColor: "#7856c9",
  soundEnabled: false,
  christmasEvent: true,
};

export const RIG_STORAGE_KEY = "ikkun-3d-rig-v4";

// Disabled on public/GitHub/production builds unless NEXT_PUBLIC_ENABLE_CUSTOMIZE=true in .env.local
export const ALLOW_PERSONAL_CUSTOMIZE =
  process.env.NEXT_PUBLIC_ENABLE_CUSTOMIZE === "true";
