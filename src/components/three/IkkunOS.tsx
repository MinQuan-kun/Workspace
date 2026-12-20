"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ExternalLink,
  Gamepad2,
  Minus,
  Music,
  Palette,
  Play,
  Plus,
  Power,
  Rocket,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Square,
  Swords,
  Trash2,
  User,
  X,
} from "lucide-react";
import { GAME_PROTOTYPES } from "@/data/portfolio";
import { PlayableArcadeGame } from "@/components/three/PlayableArcadeGame";
import {
  ACCENT_PRESETS,
  ALLOW_PERSONAL_CUSTOMIZE,
  type DeskAccessory,
  type RigConfig,
  type ScreenWallpaperMode,
} from "@/components/three/rigConfig";
import { soundEngine } from "@/components/three/soundEngine";

type AppId =
  | "about"
  | "game-dash"
  | "game-platformer"
  | "game-usagimon"
  | "game-mikupix"
  | "games"
  | "rig"
  | "music";

interface CustomRepoGame {
  id: string;
  title: string;
  engine: string;
  playUrl?: string;
  repoUrl: string;
}

interface IkkunOSProps {
  locale: "en" | "vi";
  variant?: "main" | "laptop";
  deviceLabel?: string;
  screenMode?: ScreenWallpaperMode;
  customWallpaper?: string;
  isFocused: boolean;
  rigConfig: RigConfig;
  onUpdateRig: (patch: Partial<RigConfig>) => void;
  onFocusMonitor: () => void;
  onExitMonitor: () => void;
  onToggleLocale: () => void;
}

const CUSTOM_GAMES_KEY = "ikkun-custom-repo-games-v1";
const LAPTOP_MUSIC_KEY = "ikkun-laptop-music-v1";

function resolveMusicSource(raw: string): {
  kind: "audio" | "iframe";
  src: string;
} | null {
  const url = raw.trim();
  if (!url) return null;
  if (/\.(mp3|wav|ogg|m4a|flac)(\?.*)?$/i.test(url)) {
    return { kind: "audio", src: url };
  }
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  if (ytMatch?.[1]) {
    return {
      kind: "iframe",
      src: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1`,
    };
  }
  if (url.includes("open.spotify.com/") && !url.includes("/embed/")) {
    return {
      kind: "iframe",
      src: url.replace("open.spotify.com/", "open.spotify.com/embed/"),
    };
  }
  return { kind: "iframe", src: url };
}

export function IkkunOS({
  locale,
  variant = "main",
  deviceLabel = "IKKUN.OS",
  screenMode,
  customWallpaper,
  isFocused,
  rigConfig,
  onUpdateRig,
  onFocusMonitor,
  onToggleLocale,
}: IkkunOSProps) {
  const [booted, setBooted] = useState(false);
  const [isShutdown, setIsShutdown] = useState(false);
  const [bootNonce, setBootNonce] = useState(0);
  const [activeApp, setActiveApp] = useState<AppId | null>(null);
  const [openTabs, setOpenTabs] = useState<AppId[]>([]);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [aboutReloadKey, setAboutReloadKey] = useState(0);
  const [clock, setClock] = useState("01:40");
  const [dateStr, setDateStr] = useState("");

  // Game Arcade state
  const [selectedGameTab, setSelectedGameTab] = useState<string>("dash");
  const [customGames, setCustomGames] = useState<CustomRepoGame[]>([]);
  const [showAddGame, setShowAddGame] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newEngine, setNewEngine] = useState("Unity / WebGL");
  const [newPlayUrl, setNewPlayUrl] = useState("");
  const [newRepoUrl, setNewRepoUrl] = useState("");

  // Laptop Music Player state
  const [musicInput, setMusicInput] = useState(
    "https://www.youtube.com/watch?v=jfKfPfyJRdk"
  );
  const [activeMusicUrl, setActiveMusicUrl] = useState(
    "https://www.youtube.com/watch?v=jfKfPfyJRdk"
  );

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const savedMusic = localStorage.getItem(LAPTOP_MUSIC_KEY);
        if (savedMusic) {
          setMusicInput(savedMusic);
          setActiveMusicUrl(savedMusic);
        }
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (isShutdown) return;
    const timer = setTimeout(() => {
      setBooted(true);
      soundEngine.playBootChime();
    }, 1150);
    return () => clearTimeout(timer);
  }, [bootNonce, isShutdown]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      );
      setDateStr(
        now.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        })
      );
    };
    updateClock();
    const id = setInterval(updateClock, 15000);
    return () => clearInterval(id);
  }, [locale]);

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const raw = localStorage.getItem(CUSTOM_GAMES_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setCustomGames(parsed);
        }
      } catch {
        // ignore invalid storage
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const saveCustomGames = (next: CustomRepoGame[]) => {
    setCustomGames(next);
    localStorage.setItem(CUSTOM_GAMES_KEY, JSON.stringify(next));
  };

  const handleAddCustomGame = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newRepoUrl.trim()) return;
    const item: CustomRepoGame = {
      id: `custom-${Date.now()}`,
      title: newTitle.trim(),
      engine: newEngine.trim() || "Custom Repo",
      playUrl: newPlayUrl.trim() || undefined,
      repoUrl: newRepoUrl.trim(),
    };
    saveCustomGames([...customGames, item]);
    setSelectedGameTab(item.id);
    setNewTitle("");
    setNewPlayUrl("");
    setNewRepoUrl("");
    setShowAddGame(false);
    soundEngine.playWindowOpen();
  };

  const openApp = (app: AppId) => {
    if (!isFocused) onFocusMonitor();
    if (app === "game-dash") setSelectedGameTab("dash");
    if (app === "game-platformer") setSelectedGameTab("platformer");
    if (app === "game-usagimon") setSelectedGameTab("usagimon");
    if (app === "game-mikupix") setSelectedGameTab("mikupix");
    setOpenTabs((prev) => (prev.includes(app) ? prev : [...prev, app]));
    setActiveApp(app);
    setStartMenuOpen(false);
    soundEngine.playWindowOpen();
  };

  const minimizeApp = () => {
    soundEngine.playClick();
    setActiveApp(null);
  };

  const closeApp = (app: AppId) => {
    soundEngine.playClick();
    setOpenTabs((prev) => prev.filter((id) => id !== app));
    setActiveApp(null);
    setIsMaximized(false);
  };

  const handleRestart = () => {
    soundEngine.playClick();
    setStartMenuOpen(false);
    setActiveApp(null);
    setOpenTabs([]);
    setIsMaximized(false);
    setIsShutdown(false);
    setBooted(false);
    setBootNonce((n) => n + 1);
  };

  const handleShutdown = () => {
    soundEngine.playClick();
    setStartMenuOpen(false);
    setActiveApp(null);
    setOpenTabs([]);
    setIsMaximized(false);
    setBooted(false);
    setIsShutdown(true);
  };

  const handlePowerOn = () => {
    soundEngine.playClick();
    setIsShutdown(false);
    setBooted(false);
    setBootNonce((n) => n + 1);
  };

  const mainDesktopIcons: {
    id: AppId;
    label: string;
    windowTitle: string;
    icon: typeof Gamepad2;
    gradient: string;
  }[] = [
      {
        id: "about",
        label: "About Me",
        windowTitle:
          locale === "vi"
            ? "About Me — Portfolio 2D"
            : "About Me — 2D Portfolio",
        icon: User,
        gradient: "from-[#7856c9] to-[#7dd3fc]",
      },
      {
        id: "game-dash",
        label: "UsagiMon Dash",
        windowTitle: "UsagiMon Dash — Built-in Mini Game",
        icon: Sparkles,
        gradient: "from-[#a855f7] to-[#ec4899]",
      },
      {
        id: "game-platformer",
        label: "Platformer 2D",
        windowTitle: "Basic Platformer — Unity WebGL",
        icon: Rocket,
        gradient: "from-[#3b82f6] to-[#06b6d4]",
      },
      {
        id: "game-usagimon",
        label: "UsagiMon RPG",
        windowTitle: "UsagiMon RPG — C++ OpenGL",
        icon: Swords,
        gradient: "from-[#f59e0b] to-[#ef4444]",
      },
      {
        id: "game-mikupix",
        label: "MikuPix Studio",
        windowTitle: "MikuPix Studio — Web Game",
        icon: Palette,
        gradient: "from-[#14b8a6] to-[#38bdf8]",
      },
      ...(ALLOW_PERSONAL_CUSTOMIZE
        ? [
          {
            id: "games" as AppId,
            label: "Repo Games",
            windowTitle: "Repo Games — Custom Arcade",
            icon: Gamepad2,
            gradient: "from-[#8b5cf6] to-[#6366f1]",
          },
          {
            id: "rig" as AppId,
            label: "RigStudio",
            windowTitle: "RigStudio — 3D Setup",
            icon: Sliders,
            gradient: "from-[#6366f1] to-[#a855f7]",
          },
        ]
        : []),
    ];

  const laptopDesktopIcons: {
    id: AppId;
    label: string;
    windowTitle: string;
    icon: typeof Gamepad2;
    gradient: string;
  }[] = [
      {
        id: "music",
        label: locale === "vi" ? "Mở Nhạc" : "Music Player",
        windowTitle:
          locale === "vi"
            ? "Music Player — Phát nhạc từ Link"
            : "Music Player — Link Stream",
        icon: Music,
        gradient: "from-[#ec4899] to-[#8b5cf6]",
      },
    ];

  const desktopIcons =
    variant === "laptop" ? laptopDesktopIcons : mainDesktopIcons;

  const activeCustomGame = customGames.find((g) => g.id === selectedGameTab);
  const activeWallpaperMode = screenMode ?? rigConfig.monitorScreen;
  const activeCustomImg = customWallpaper ?? rigConfig.monitorCustomImage;

  return (
    <div
      onClick={() => {
        if (!isFocused) onFocusMonitor();
      }}
      className="relative w-[1280px] h-[800px] bg-[#080910] text-[#f5f3ff] overflow-hidden select-none flex flex-col justify-between font-sans"
    >
      {/* Dynamic Wallpaper */}
      {activeWallpaperMode === "custom" && activeCustomImg ? (
        <img
          src={activeCustomImg}
          alt=""
          className="absolute inset-0 w-full h-full object-fill pointer-events-none"
        />
      ) : activeWallpaperMode === "nitro" ? (
        <img
          src="/images/character/avatar.jpg"
          alt=""
          className="absolute inset-0 w-full h-full object-fill pointer-events-none"
        />
      ) : activeWallpaperMode === "hero-art" ? (
        <img
          src="/images/screen/main_screen.jpg"
          alt=""
          className="absolute inset-0 w-full h-full object-fill pointer-events-none"
        />
      ) : activeWallpaperMode === "monday-clock" ? (
        <div className="absolute inset-0 bg-gradient-to-br from-[#1e3a8a] via-[#4c1d95] to-[#0f172a] pointer-events-none" />
      ) : (
        <div className="absolute inset-0 bg-[#050711] pointer-events-none" />
      )}

      {/* Shutdown Overlay */}
      {isShutdown && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-50 bg-[#030408] flex flex-col items-center justify-center gap-5 text-center"
        >
          <div className="h-16 w-16 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-[#94a3b8]">
            <Power className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <div className="font-mono text-sm uppercase tracking-widest text-[#e2e8f0]">
              {deviceLabel} — {locale === "vi" ? "Đã tắt nguồn" : "Shut Down"}
            </div>
            <div className="font-mono text-xs text-[#64748b]">
              {locale === "vi"
                ? "Nhấn nút bên dưới để khởi động lại hệ thống"
                : "Click below to power on the system"}
            </div>
          </div>
          <button
            type="button"
            onClick={handlePowerOn}
            className="inline-flex items-center gap-2 rounded-xl bg-[#7856c9] hover:bg-[#8b6be0] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-white shadow-lg cursor-pointer transition-colors"
          >
            <Power className="h-4 w-4" />
            <span>{locale === "vi" ? "Bật nguồn" : "Power On"}</span>
          </button>
        </div>
      )}

      {/* BIOS Boot Overlay */}
      {!booted && !isShutdown && (
        <div className="absolute inset-0 z-50 bg-[#05060b] p-10 font-mono text-sm text-[#7dd3fc] flex flex-col justify-between">
          <div className="space-y-2">
            <div className="text-lg font-bold text-[#d8c9ff]">
              IKKUN.OS BIOS v3.0 — RESONANCE KERNEL
            </div>
            <div className="text-[#94a3b8]">
              CPU: Neural-Core i9 · GPU: RTX Resonance 3D · Memory: 32768 MB OK
            </div>
            <div className="pt-4 space-y-1 text-xs text-[#a78bfa]">
              <div>[OK] Mounting /dev/portfolio/projects (8 quests found)</div>
              <div>[OK] Mounting /dev/arcade/unity-webgl &amp; opengl-rpg</div>
              <div>[OK] Loading RigStudio 3D hardware profile...</div>
              <div className="animate-pulse text-[#7dd3fc]">
                &gt; Booting IKKUN.OS Desktop...
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setBooted(true);
            }}
            className="self-start rounded-lg border border-[#7dd3fc]/40 px-4 py-2 text-xs text-[#7dd3fc] hover:bg-[#7dd3fc]/10 cursor-pointer"
          >
            [SKIP BOOT]
          </button>
        </div>
      )}

      {/* Room View Prompt */}
      {!isFocused && booted && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/25 hover:bg-black/10 transition-colors cursor-pointer">
          <div
            style={{ borderColor: rigConfig.accentColor }}
            className="rounded-full bg-[#0e1020]/90 border-2 px-7 py-3.5 font-mono text-lg font-semibold tracking-widest uppercase text-white shadow-[0_0_40px_rgba(120,86,201,0.65)]"
          >
            {locale === "vi"
              ? "NHẤN ĐỂ TRUY CẬP MÁY TÍNH IKKUN.OS"
              : "CLICK TO ENTER IKKUN.OS"}
          </div>
        </div>
      )}

      {/* Desktop Workspace */}
      <div
        onClick={() => setStartMenuOpen(false)}
        className={`relative z-10 flex-1 overflow-hidden ${activeApp && isMaximized ? "p-0" : "p-5 flex gap-5"
          }`}
      >
        {/* Windows Desktop Shortcut Icons Grid */}
        {!(activeApp && isMaximized) && (
          <div className="grid grid-flow-col grid-rows-4 gap-3 content-start shrink-0">
            {desktopIcons.map((item) => {
              const Icon = item.icon;
              const selected = activeApp === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openApp(item.id);
                  }}
                  style={
                    selected
                      ? {
                        borderColor: rigConfig.accentColor,
                        backgroundColor: `${rigConfig.accentColor}2e`,
                      }
                      : undefined
                  }
                  className={`w-24 flex flex-col items-center gap-1.5 px-2 py-2.5 rounded-xl transition-all cursor-pointer border ${selected
                      ? "shadow-lg"
                      : "hover:bg-white/10 hover:border-white/20 border-transparent"
                    }`}
                >
                  <div
                    className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${item.gradient} p-[1px] shadow-[0_8px_20px_rgba(0,0,0,0.45)]`}
                  >
                    <div className="h-full w-full rounded-[15px] bg-[#0d1020]/90 flex items-center justify-center">
                      <Icon className="h-6 w-6 text-white drop-shadow" />
                    </div>
                  </div>
                  <span className="font-sans text-[11px] font-medium text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] text-center leading-tight">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active Windows-style Application Window */}
        {activeApp && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex-1 bg-[#0d0f1d]/95 border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden ${isMaximized ? "h-full w-full rounded-none border-0" : "rounded-xl"
              }`}
          >
            {/* Windows Title Bar */}
            <div className="h-10 pl-4 pr-2 bg-[#13172b]/95 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#e2e8f0]">
                {(() => {
                  const meta = desktopIcons.find((d) => d.id === activeApp);
                  const ActiveIcon = meta?.icon || User;
                  return (
                    <>
                      <ActiveIcon className="h-4 w-4 text-[#7dd3fc]" />
                      <span>{meta?.windowTitle}</span>
                    </>
                  );
                })()}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={minimizeApp}
                  title={locale === "vi" ? "Thu nhỏ xuống Taskbar" : "Minimize"}
                  className="h-7 w-8 rounded-md hover:bg-white/10 flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsMaximized((prev) => !prev);
                  }}
                  title={
                    isMaximized
                      ? locale === "vi"
                        ? "Khôi phục kích thước"
                        : "Restore Down"
                      : locale === "vi"
                        ? "Phóng to"
                        : "Maximize"
                  }
                  className="h-7 w-8 rounded-md hover:bg-white/10 flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
                >
                  {isMaximized ? (
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      className="h-3.5 w-3.5"
                    >
                      <rect x="3" y="5" width="8" height="8" rx="1" />
                      <path d="M5 5V3.5A1.5 1.5 0 0 1 6.5 2H12.5A1.5 1.5 0 0 1 14 3.5V9.5A1.5 1.5 0 0 1 12.5 11H11" />
                    </svg>
                  ) : (
                    <Square className="h-3 w-3" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => closeApp(activeApp)}
                  title={locale === "vi" ? "Đóng cửa sổ" : "Close"}
                  className="h-7 w-8 rounded-md hover:bg-rose-500/80 flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* App Content */}
            <div
              className={`flex-1 overflow-y-auto ${activeApp === "about" ? "p-3 flex flex-col" : "p-5"
                }`}
            >
              {/* 1. GAMES (INDIVIDUAL GAME APPS + REPO GAMES) */}
              {(activeApp === "games" ||
                activeApp === "game-dash" ||
                activeApp === "game-platformer" ||
                activeApp === "game-usagimon" ||
                activeApp === "game-mikupix") && (
                  <div className="space-y-4">
                    {activeApp === "games" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setSelectedGameTab("dash");
                            }}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs cursor-pointer ${selectedGameTab === "dash"
                                ? "bg-[#7856c9] text-white"
                                : "bg-white/5 text-[#94a3b8] hover:text-white"
                              }`}
                          >
                            UsagiMon Dash (Playable)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setSelectedGameTab("platformer");
                            }}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs cursor-pointer ${selectedGameTab === "platformer"
                                ? "bg-[#7856c9] text-white"
                                : "bg-white/5 text-[#94a3b8] hover:text-white"
                              }`}
                          >
                            Unity: Basic Platformer
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setSelectedGameTab("usagimon");
                            }}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs cursor-pointer ${selectedGameTab === "usagimon"
                                ? "bg-[#7856c9] text-white"
                                : "bg-white/5 text-[#94a3b8] hover:text-white"
                              }`}
                          >
                            OpenGL: UsagiMon RPG
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setSelectedGameTab("mikupix");
                            }}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs cursor-pointer ${selectedGameTab === "mikupix"
                                ? "bg-[#7856c9] text-white"
                                : "bg-white/5 text-[#94a3b8] hover:text-white"
                              }`}
                          >
                            MikuPix Studio
                          </button>
                          {customGames.map((cg) => (
                            <button
                              key={cg.id}
                              type="button"
                              onClick={() => setSelectedGameTab(cg.id)}
                              className={`px-3 py-1.5 rounded-lg font-mono text-xs cursor-pointer ${selectedGameTab === cg.id
                                  ? "bg-[#7856c9] text-white"
                                  : "bg-white/5 text-[#7dd3fc] hover:text-white"
                                }`}
                            >
                              {cg.title}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowAddGame((p) => !p)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#7dd3fc]/40 bg-[#7dd3fc]/10 px-3 py-1.5 font-mono text-xs text-[#7dd3fc] hover:bg-[#7dd3fc]/20 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>
                            {locale === "vi" ? "Thêm Game Repo" : "Add Repo Game"}
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Add Custom Repo Game Form */}
                    {showAddGame && (
                      <form
                        onSubmit={handleAddCustomGame}
                        className="rounded-xl bg-[#15182d] border border-[#7dd3fc]/30 p-4 grid grid-cols-2 gap-3"
                      >
                        <input
                          type="text"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder={
                            locale === "vi"
                              ? "Tên game (VD: Space Shooter)"
                              : "Game Title..."
                          }
                          className="rounded-lg bg-[#080910] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7dd3fc]"
                          required
                        />
                        <input
                          type="text"
                          value={newEngine}
                          onChange={(e) => setNewEngine(e.target.value)}
                          placeholder="Engine (Unity / Godot / JS)"
                          className="rounded-lg bg-[#080910] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7dd3fc]"
                        />
                        <input
                          type="url"
                          value={newPlayUrl}
                          onChange={(e) => setNewPlayUrl(e.target.value)}
                          placeholder="Playable URL (Netlify / itch.io / GH Pages)"
                          className="rounded-lg bg-[#080910] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7dd3fc]"
                        />
                        <input
                          type="url"
                          value={newRepoUrl}
                          onChange={(e) => setNewRepoUrl(e.target.value)}
                          placeholder="GitHub Repo URL *"
                          className="rounded-lg bg-[#080910] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7dd3fc]"
                          required
                        />
                        <div className="col-span-2 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowAddGame(false)}
                            className="rounded-lg px-3 py-1.5 font-mono text-xs text-[#94a3b8] hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="rounded-lg bg-[#7856c9] px-4 py-1.5 font-mono text-xs text-white cursor-pointer"
                          >
                            {locale === "vi" ? "Lưu vào Máy 3D" : "Save to OS"}
                          </button>
                        </div>
                      </form>
                    )}

                    {selectedGameTab === "dash" && (
                      <PlayableArcadeGame
                        accentColor={rigConfig.accentColor}
                        locale={locale}
                      />
                    )}

                    {selectedGameTab === "platformer" && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-bold text-base text-white">
                              Basic Platformer — Unity WebGL Build
                            </h3>
                            <p className="text-xs text-[#94a3b8]">
                              Repo: minquan-kun/2d_platformer
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <a
                              href="https://gamebeta2d.netlify.app"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-[#7856c9] px-3 py-1.5 font-mono text-xs text-white"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              New Tab
                            </a>
                            <a
                              href="https://github.com/minquan-kun/2d_platformer"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg bg-white/10 px-3 py-1.5 font-mono text-xs text-[#d8c9ff]"
                            >
                              GitHub
                            </a>
                          </div>
                        </div>
                        <iframe
                          src="https://gamebeta2d.netlify.app"
                          title="Basic Platformer WebGL"
                          className="w-full h-[460px] rounded-xl border border-[#a78bfa]/30 bg-black"
                        />
                      </div>
                    )}

                    {selectedGameTab === "usagimon" && (
                      <div className="grid grid-cols-12 gap-5 items-start">
                        <div className="col-span-6">
                          <img
                            src={GAME_PROTOTYPES[1].image}
                            alt="UsagiMon"
                            className="w-full rounded-xl border border-white/15"
                          />
                        </div>
                        <div className="col-span-6 space-y-3">
                          <div className="font-mono text-xs text-[#7dd3fc]">
                            Python · OpenGL · Desktop RPG
                          </div>
                          <h3 className="text-xl font-bold text-white">
                            UsagiMon RPG
                          </h3>
                          <p className="text-sm text-[#cbd5e1] leading-relaxed">
                            {GAME_PROTOTYPES[1].description[locale]}
                          </p>
                          <ul className="space-y-1.5 text-xs text-[#94a3b8]">
                            {GAME_PROTOTYPES[1].mechanics.map((m, i) => (
                              <li key={i}>▸ {m[locale]}</li>
                            ))}
                          </ul>
                          <a
                            href={GAME_PROTOTYPES[1].githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-lg bg-[#7856c9] px-4 py-2 font-mono text-xs text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            GitHub: MinQuan-kun/GamebyOpenGL
                          </a>
                        </div>
                      </div>
                    )}

                    {selectedGameTab === "mikupix" && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-[#7dd3fc]">
                            MikuPix — Interactive Intro Board Creator
                          </span>
                          <a
                            href="https://github.com/minquan-kun/MikuPix"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg bg-white/10 px-3 py-1.5 font-mono text-xs text-[#d8c9ff]"
                          >
                            GitHub
                          </a>
                        </div>
                        <iframe
                          src="https://minquan-kun.github.io/MikuPix/"
                          title="MikuPix"
                          className="w-full h-[460px] rounded-xl border border-[#a78bfa]/30 bg-white"
                        />
                      </div>
                    )}

                    {activeCustomGame && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-bold text-base text-white">
                              {activeCustomGame.title}
                            </h3>
                            <span className="font-mono text-xs text-[#7dd3fc]">
                              {activeCustomGame.engine}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <a
                              href={activeCustomGame.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg bg-white/10 px-3 py-1.5 font-mono text-xs text-[#d8c9ff]"
                            >
                              GitHub Repo
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                saveCustomGames(
                                  customGames.filter(
                                    (g) => g.id !== activeCustomGame.id
                                  )
                                );
                                setSelectedGameTab("dash");
                              }}
                              className="rounded-lg bg-rose-500/20 p-1.5 text-rose-300 hover:bg-rose-500/35 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        {activeCustomGame.playUrl ? (
                          <iframe
                            src={activeCustomGame.playUrl}
                            title={activeCustomGame.title}
                            className="w-full h-[460px] rounded-xl border border-[#a78bfa]/30 bg-black"
                          />
                        ) : (
                          <div className="rounded-xl bg-[#15182d] border border-white/15 p-8 text-center text-sm text-[#94a3b8]">
                            {locale === "vi"
                              ? "Game này chưa có Play URL, hãy mở GitHub Repo ở góc trên."
                              : "No Play URL provided. Open the GitHub Repo above."}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

              {/* 2. ABOUT ME — EMBEDDED 2D PORTFOLIO WINDOW */}
              {activeApp === "about" && (
                <div className="flex-1 flex flex-col gap-2.5 h-full">
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[#15182d] border border-white/10 px-3 py-1.5 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => setAboutReloadKey((k) => k + 1)}
                        title={locale === "vi" ? "Tải lại" : "Reload"}
                        className="h-6 w-6 rounded hover:bg-white/10 flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono text-xs text-[#7dd3fc] truncate">
                        https://minquan-kun.github.io/Portfolio/
                      </span>
                    </div>
                    <a
                      href="https://minquan-kun.github.io/Portfolio/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#7856c9] hover:bg-[#8b6be0] px-2.5 py-1 font-mono text-[11px] text-white shrink-0"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>
                        {locale === "vi" ? "Mở tab mới" : "Open Full Tab"}
                      </span>
                    </a>
                  </div>
                  <iframe
                    key={aboutReloadKey}
                    src="https://minquan-kun.github.io/Portfolio/"
                    title="Ikkun 2D Portfolio"
                    className="w-full flex-1 min-h-[540px] rounded-lg border border-white/15 bg-[#080910]"
                  />
                </div>
              )}

              {/* 4. RIG STUDIO (CUSTOMIZE 3D PC) */}
              {activeApp === "rig" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-white">
                      {locale === "vi"
                        ? "Thiết kế Máy Tính 3D Cá Nhân"
                        : "Personal 3D PC Rig Studio"}
                    </h2>
                    <p className="text-xs text-[#94a3b8] mt-1">
                      {locale === "vi"
                        ? "Thay đổi kiểu màn hình, vỏ case PC, màu đèn RGB và phụ kiện trên bàn ngay lập tức."
                        : "Customize monitor style, PC case, RGB lighting, and desk accessories in real time."}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl bg-[#15182d] border border-white/10 p-4 space-y-2.5">
                      <div className="font-mono text-xs text-[#7dd3fc] uppercase">
                        {locale === "vi"
                          ? "Màn hình chính (VSP)"
                          : "Main Monitor Wallpaper"}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ["hero-art", "Anime World"],
                            ["monday-clock", "Windows Blue"],
                            ["telemetry", "Cyber Dark"],
                            ["nitro", "Avatar"],
                          ] as [ScreenWallpaperMode, string][]
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onUpdateRig({ monitorScreen: id })}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs cursor-pointer ${rigConfig.monitorScreen === id
                                ? "bg-[#7856c9] text-white"
                                : "bg-white/5 text-[#94a3b8]"
                              }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#15182d] border border-white/10 p-4 space-y-2.5">
                      <div className="font-mono text-xs text-[#7dd3fc] uppercase">
                        {locale === "vi"
                          ? "Màn hình Laptop (Nitro V15)"
                          : "Laptop Screen Wallpaper"}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ["monday-clock", "Windows Blue"],
                            ["hero-art", "Anime World"],
                            ["telemetry", "Cyber Dark"],
                            ["nitro", "Avatar"],
                          ] as [ScreenWallpaperMode, string][]
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onUpdateRig({ laptopScreen: id })}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs cursor-pointer ${rigConfig.laptopScreen === id
                                ? "bg-[#7856c9] text-white"
                                : "bg-white/5 text-[#94a3b8]"
                              }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#15182d] border border-white/10 p-4 space-y-2.5">
                      <div className="font-mono text-xs text-[#7dd3fc] uppercase">
                        RGB Accent Color
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {ACCENT_PRESETS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            onClick={() => onUpdateRig({ accentColor: c.hex })}
                            title={c.name}
                            style={{ backgroundColor: c.hex }}
                            className={`h-8 w-8 rounded-full cursor-pointer border-2 ${rigConfig.accentColor === c.hex
                                ? "border-white scale-110"
                                : "border-transparent opacity-75"
                              }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#15182d] border border-white/10 p-4 space-y-2.5">
                      <div className="font-mono text-xs text-[#7dd3fc] uppercase">
                        Desk Accessories
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ["both", "Crystal + Miku"],
                            ["crystal-lamp", "Crystal Only"],
                            ["miku-standee", "Miku Only"],
                          ] as [DeskAccessory, string][]
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onUpdateRig({ deskAccessory: id })}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs cursor-pointer ${rigConfig.deskAccessory === id
                                ? "bg-[#7856c9] text-white"
                                : "bg-white/5 text-[#94a3b8]"
                              }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {/* 5. LAPTOP MUSIC PLAYER */}
              {activeApp === "music" && (() => {
                const resolved = resolveMusicSource(activeMusicUrl);
                return (
                  <div className="space-y-4">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const next = musicInput.trim();
                        if (!next) return;
                        setActiveMusicUrl(next);
                        try {
                          localStorage.setItem(LAPTOP_MUSIC_KEY, next);
                        } catch {
                          // ignore storage errors
                        }
                        soundEngine.playClick();
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="url"
                        value={musicInput}
                        onChange={(e) => setMusicInput(e.target.value)}
                        placeholder={
                          locale === "vi"
                            ? "Nhập link nhạc (YouTube, Spotify, MP3...)..."
                            : "Paste music link (YouTube, Spotify, MP3...)..."
                        }
                        autoComplete="off"
                        className="flex-1 rounded-xl bg-[#0c101c] border border-[#7dd3fc]/30 px-3.5 py-2 font-mono text-xs text-white placeholder:text-[#64748b] focus:outline-none focus:border-[#7dd3fc]"
                        style={{ colorScheme: "dark" }}
                        required
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ec4899] to-[#8b5cf6] px-4 py-2 font-mono text-xs font-semibold text-white cursor-pointer hover:brightness-110 transition"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>{locale === "vi" ? "Phát nhạc" : "Play"}</span>
                      </button>
                    </form>

                    {resolved?.kind === "audio" ? (
                      <div className="rounded-xl bg-[#15182d] border border-white/10 p-6 flex flex-col items-center gap-4">
                        <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#ec4899] to-[#8b5cf6] flex items-center justify-center shadow-lg">
                          <Music className="h-8 w-8 text-white" />
                        </div>
                        <div className="font-mono text-xs text-[#7dd3fc] truncate max-w-full">
                          {resolved.src}
                        </div>
                        <audio
                          key={resolved.src}
                          src={resolved.src}
                          controls
                          autoPlay
                          className="w-full"
                        />
                      </div>
                    ) : resolved?.kind === "iframe" ? (
                      <iframe
                        key={resolved.src}
                        src={resolved.src}
                        title="Laptop Music Player"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                        className="w-full h-[470px] rounded-xl border border-white/15 bg-[#05060b]"
                      />
                    ) : null}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>

      {/* Windows Start Menu */}
      {startMenuOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-14 left-4 z-30 w-[380px] rounded-2xl bg-[#0e1222]/98 border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden"
        >
          <div className="p-4 border-b border-white/10">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#94a3b8] mb-3">
              {locale === "vi" ? "Ứng dụng đã ghim" : "Pinned Apps"}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {desktopIcons.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openApp(item.id)}
                    className="flex flex-col items-center gap-1.5 rounded-xl p-2.5 hover:bg-white/10 transition cursor-pointer"
                  >
                    <div
                      className={`h-10 w-10 rounded-xl bg-gradient-to-br ${item.gradient} p-[1px]`}
                    >
                      <div className="h-full w-full rounded-[11px] bg-[#0d1020]/90 flex items-center justify-center">
                        <Icon className="h-5 w-5 text-white" />
                      </div>
                    </div>
                    <span className="text-[11px] text-[#e2e8f0] font-medium">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="px-4 py-2.5 bg-[#090c17]/90 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img
                src="/images/character/avatar.jpg"
                alt="Ikkun"
                className="h-6 w-6 rounded-full object-cover border border-[#7dd3fc]/50"
              />
              <span className="text-xs font-medium text-[#e2e8f0]">Ikkun</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRestart}
                title={locale === "vi" ? "Khởi động lại" : "Restart"}
                className="inline-flex items-center gap-1 rounded-lg bg-white/5 hover:bg-white/15 px-2.5 py-1 text-[11px] text-[#7dd3fc] cursor-pointer transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{locale === "vi" ? "Restart" : "Restart"}</span>
              </button>
              <button
                type="button"
                onClick={handleShutdown}
                title={locale === "vi" ? "Tắt máy" : "Shut down"}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 px-2.5 py-1 text-[11px] text-rose-300 cursor-pointer transition-colors"
              >
                <Power className="h-3.5 w-3.5" />
                <span>{locale === "vi" ? "Shutdown" : "Shutdown"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Windows 11-style Taskbar */}
      <div className="relative z-20 h-12 px-4 bg-[#0a0d19]/95 border-t border-white/15 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {/* Windows Start Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!isFocused) onFocusMonitor();
              setStartMenuOpen((prev) => !prev);
              soundEngine.playClick();
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${startMenuOpen
                ? "bg-[#7dd3fc]/20 text-white border border-[#7dd3fc]/50"
                : "bg-white/10 hover:bg-white/15 text-white border border-white/10"
              }`}
          >
            <span className="grid grid-cols-2 gap-0.5">
              <span className="h-1.5 w-1.5 rounded-[1px] bg-[#7dd3fc]" />
              <span className="h-1.5 w-1.5 rounded-[1px] bg-[#a78bfa]" />
              <span className="h-1.5 w-1.5 rounded-[1px] bg-[#a78bfa]" />
              <span className="h-1.5 w-1.5 rounded-[1px] bg-[#7dd3fc]" />
            </span>
            <span>Start</span>
          </button>

          {openTabs.length > 0 && <div className="h-5 w-px bg-white/10 mx-1" />}

          <div className="flex items-center gap-1">
            {openTabs.map((tabId) => {
              const item = desktopIcons.find((d) => d.id === tabId);
              if (!item) return null;
              const Icon = item.icon;
              const isActive = activeApp === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isActive) {
                      minimizeApp();
                    } else {
                      openApp(item.id);
                    }
                  }}
                  className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${isActive
                      ? "bg-white/15 text-white"
                      : "bg-white/5 text-[#cbd5e1] hover:text-white hover:bg-white/10"
                    }`}
                >
                  <Icon className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  <span>{item.label}</span>
                  <span
                    className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 h-0.5 rounded-full transition-all ${isActive ? "w-4 bg-[#7dd3fc]" : "w-1.5 bg-[#94a3b8]/70"
                      }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs text-[#cbd5e1]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.playClick();
              onToggleLocale();
            }}
            title={
              locale === "vi"
                ? "Đổi sang Tiếng Anh (EN)"
                : "Switch to Vietnamese (VI)"
            }
            className="rounded-md bg-white/10 hover:bg-[#7856c9]/60 border border-white/15 px-2 py-1 text-[11px] font-semibold text-[#7dd3fc] hover:text-white transition-colors cursor-pointer"
          >
            {locale === "vi" ? "VI" : "EN"}
          </button>
          <div className="text-right leading-tight">
            <div className="text-[11px] font-semibold text-white">{clock}</div>
            {dateStr && (
              <div className="text-[9px] text-[#94a3b8]">{dateStr}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
