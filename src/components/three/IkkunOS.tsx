"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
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
  ALLOW_PERSONAL_CUSTOMIZE,
  type RigConfig,
} from "@/components/three/rigConfig";
import { soundEngine } from "@/components/three/soundEngine";

type AppId = string;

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
  isFocused: boolean;
  mobileMode?: boolean;
  rigConfig: RigConfig;
  onFocusMonitor: () => void;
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
      src: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&enablejsapi=1`,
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
  isFocused,
  mobileMode = false,
  rigConfig,
  onFocusMonitor,
  onToggleLocale,
}: IkkunOSProps) {
  const [booted, setBooted] = useState(mobileMode);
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const musicIframeRef = useRef<HTMLIFrameElement | null>(null);

  const syncMusicMute = () => {
    const muted = !rigConfig.soundEnabled;
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
    const win = musicIframeRef.current?.contentWindow;
    if (win) {
      win.postMessage(
        JSON.stringify({
          event: "command",
          func: muted ? "mute" : "unMute",
          args: [],
        }),
        "*"
      );
    }
  };

  useEffect(() => {
    syncMusicMute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rigConfig.soundEnabled, activeMusicUrl]);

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

  const baseMainDesktopIcons: {
    id: AppId;
    label: string;
    windowTitle: string;
    icon: typeof Gamepad2 | string;
    iconImage?: string;
    gradient: string;
  }[] = [
      {
        id: "about",
        label: "About Me",
        windowTitle:
          locale === "vi"
            ? "About Me — Portfolio 2D"
            : "About Me — 2D Portfolio",
        icon: "/images/icons/about.jpg",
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
        ]
        : []),
      ...rigConfig.customApps.map((ca) => ({
        id: ca.id,
        label: ca.label,
        windowTitle: ca.windowTitle || `${ca.label} — ${ca.engine}`,
        icon: ca.icon || Gamepad2,
        gradient: ca.gradient || "from-[#7856c9] to-[#7dd3fc]",
      })),
    ];

  const mainDesktopIcons = baseMainDesktopIcons.map((item) => ({
    ...item,
    iconImage: rigConfig.appIcons[item.id] ?? item.iconImage,
  }));

  const laptopDesktopIcons: {
    id: AppId;
    label: string;
    windowTitle: string;
    icon: typeof Gamepad2 | string;
    iconImage?: string;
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
        iconImage: rigConfig.appIcons["music"],
        gradient: "from-[#ec4899] to-[#8b5cf6]",
      },
    ];

  const desktopIcons = (
    variant === "laptop" ? laptopDesktopIcons : mainDesktopIcons
  ).filter((item) => !rigConfig.hiddenApps.includes(item.id));

  const activeCustomGame = customGames.find((g) => g.id === selectedGameTab);
  const activeProjectCustomApp = rigConfig.customApps.find(
    (a) => a.id === activeApp
  );

  return (
    <div
      onClick={() => {
        if (!isFocused) onFocusMonitor();
      }}
      className="relative w-full h-full bg-[#080910] text-[#f5f3ff] overflow-hidden select-none flex flex-col justify-between font-sans"
    >
      {/* Configurable Wallpaper (Synced from workspace-config.json) */}
      <img
        src={
          variant === "laptop"
            ? rigConfig.laptopWallpaper
            : rigConfig.mainWallpaper
        }
        alt=""
        className={`absolute inset-0 w-full h-full pointer-events-none ${
          mobileMode ? "object-cover" : "object-fill"
        }`}
      />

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

      {/* Desktop Workspace */}
      <div
        onClick={() => setStartMenuOpen(false)}
        className={`relative z-10 flex-1 overflow-hidden ${
          activeApp && (isMaximized || mobileMode)
            ? "p-2 flex flex-col"
            : "p-4 sm:p-5 flex gap-5"
        }`}
      >
        {/* Windows Desktop Shortcut Icons Grid */}
        {!(activeApp && (isMaximized || mobileMode)) && (
          <div
            className={
              mobileMode
                ? "grid grid-cols-3 gap-3 content-start items-start self-start w-full"
                : "grid grid-flow-col grid-rows-4 auto-rows-max items-start content-start self-start gap-3 shrink-0"
            }
          >
            {desktopIcons.map((item) => {
              const IconComp = typeof item.icon === "string" ? null : item.icon;
              const imgSrc =
                item.iconImage ??
                (typeof item.icon === "string" ? item.icon : undefined);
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
                  className={`w-24 self-start flex flex-col items-center justify-start gap-1.5 px-2 py-2 rounded-xl transition-all cursor-pointer border ${selected
                    ? "shadow-lg"
                    : "hover:bg-white/10 hover:border-white/20 border-transparent"
                    }`}
                >
                  <div
                    className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${item.gradient} p-[1px] shadow-[0_8px_20px_rgba(0,0,0,0.45)]`}
                  >
                    <div className="h-full w-full rounded-[15px] bg-[#0d1020]/90 flex items-center justify-center overflow-hidden">
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={item.label}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        IconComp && <IconComp className="h-6 w-6 text-white drop-shadow" />
                      )}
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
            <div className="relative z-20 h-11 pl-4 pr-3 bg-[#13172b]/95 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#e2e8f0]">
                {(() => {
                  const meta = desktopIcons.find((d) => d.id === activeApp);
                  const imgSrc =
                    meta?.iconImage ??
                    (typeof meta?.icon === "string" ? meta.icon : undefined);
                  const ActiveIcon =
                    meta && typeof meta.icon !== "string" ? meta.icon : User;
                  return (
                    <>
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={meta?.label ?? ""}
                          className="h-4 w-4 rounded object-cover"
                        />
                      ) : (
                        <ActiveIcon className="h-4 w-4 text-[#7dd3fc]" />
                      )}
                      <span>{meta?.windowTitle}</span>
                    </>
                  );
                })()}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={minimizeApp}
                  title={locale === "vi" ? "Thu nhỏ xuống Taskbar" : "Minimize"}
                  className="h-8 w-9 rounded-md hover:bg-white/10 flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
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
                  className="h-8 w-9 rounded-md hover:bg-white/10 flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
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
                  className="h-8 w-9 rounded-md hover:bg-rose-500/80 flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* App Content */}
            <div
              className={`flex-1 overflow-y-auto ${activeApp === "about" ||
                  activeApp === "games" ||
                  activeApp === "game-dash" ||
                  activeApp === "game-platformer" ||
                  activeApp === "game-usagimon" ||
                  activeApp === "game-mikupix"
                  ? "p-4 flex flex-col"
                  : "p-5"
                }`}
            >
              {/* 1. GAMES (INDIVIDUAL GAME APPS + REPO GAMES) */}
              {(activeApp === "games" ||
                activeApp === "game-dash" ||
                activeApp === "game-platformer" ||
                activeApp === "game-usagimon" ||
                activeApp === "game-mikupix") && (
                  <div className="flex-1 flex flex-col gap-3 min-h-0">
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
                      <div className="flex-1 flex flex-col gap-2.5 min-h-0">
                        <div className="flex items-center justify-between shrink-0">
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
                          loading="lazy"
                          allow="fullscreen; autoplay; gamepad"
                          className="w-full flex-1 min-h-[460px] rounded-xl border border-[#a78bfa]/30 bg-black"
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
                      <div className="flex-1 flex flex-col gap-2.5 min-h-0">
                        <div className="flex items-center justify-between shrink-0">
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
                          loading="lazy"
                          allow="fullscreen; autoplay; gamepad"
                          className="w-full flex-1 min-h-[460px] rounded-xl border border-[#a78bfa]/30 bg-white"
                        />
                      </div>
                    )}

                    {activeCustomGame && (
                      <div className="flex-1 flex flex-col gap-2.5 min-h-0">
                        <div className="flex items-center justify-between shrink-0">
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
                            loading="lazy"
                            allow="fullscreen; autoplay; gamepad"
                            className="w-full flex-1 min-h-[460px] rounded-xl border border-[#a78bfa]/30 bg-black"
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

              {/* 2. CUSTOM PROJECT APPS (ADDED VIA DEV STUDIO) */}
              {activeProjectCustomApp && (() => {
                const playUrl = activeProjectCustomApp.playUrl;
                const isBlockedItchPage =
                  Boolean(playUrl) &&
                  /^https?:\/\/[^/]+\.itch\.io\//i.test(playUrl!) &&
                  !playUrl!.includes("/embed");
                return (
                  <div className="flex-1 flex flex-col gap-2.5 min-h-0 h-full">
                    <div className="flex items-center justify-between shrink-0">
                      <div>
                        <h3 className="font-bold text-base text-white">
                          {activeProjectCustomApp.label}
                        </h3>
                        <span className="font-mono text-xs text-[#7dd3fc]">
                          {activeProjectCustomApp.engine}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {playUrl && (
                          <a
                            href={playUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#7856c9] px-3 py-1.5 font-mono text-xs text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {locale === "vi" ? "Mở tab mới" : "New Tab"}
                          </a>
                        )}
                        {activeProjectCustomApp.repoUrl && (
                          <a
                            href={activeProjectCustomApp.repoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 font-mono text-xs text-[#d8c9ff]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            GitHub Repo
                          </a>
                        )}
                      </div>
                    </div>
                    {playUrl ? (
                      isBlockedItchPage ? (
                        <div className="flex-1 rounded-xl bg-[#15182d] border border-white/15 p-8 flex flex-col items-center justify-center text-center gap-4">
                          <div className="text-base font-semibold text-white">
                            {locale === "vi"
                              ? "Trang itch.io chặn nhúng trực tiếp trong khung (iframe)"
                              : "itch.io pages block direct iframe embedding"}
                          </div>
                          <p className="text-xs text-[#94a3b8] max-w-md leading-relaxed">
                            {locale === "vi"
                              ? "Để nhúng trực tiếp, hãy vào trang game trên itch.io → Edit game / Embed → copy link trong thẻ iframe (itch.io/embed/... hoặc html-classic.itch.zone/...), hoặc bấm nút bên dưới để chơi ngay:"
                              : "To embed directly, copy the iframe src from itch.io (itch.io/embed/... or html-classic.itch.zone/...), or launch the game in a new tab:"}
                          </p>
                          <a
                            href={playUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-full bg-[#7856c9] hover:bg-[#8b6be0] px-5 py-2.5 font-mono text-xs font-semibold text-white transition"
                          >
                            <ExternalLink className="h-4 w-4" />
                            <span>
                              {locale === "vi"
                                ? "Chơi trên itch.io (Tab mới)"
                                : "Play on itch.io (New Tab)"}
                            </span>
                          </a>
                        </div>
                      ) : (
                        <iframe
                          src={playUrl}
                          title={activeProjectCustomApp.label}
                          loading="lazy"
                          allow="fullscreen; autoplay; gamepad"
                          className="w-full flex-1 min-h-[460px] rounded-xl border border-[#a78bfa]/30 bg-black"
                        />
                      )
                    ) : (
                      <div className="rounded-xl bg-[#15182d] border border-white/15 p-8 text-center text-sm text-[#94a3b8]">
                        {locale === "vi"
                          ? "Ứng dụng này chưa có Play URL, hãy mở GitHub Repo ở góc trên."
                          : "No Play URL provided. Open the GitHub Repo above."}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 3. ABOUT ME — EMBEDDED 2D PORTFOLIO WINDOW */}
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
                    className="w-full flex-1 min-h-0 rounded-lg border border-white/15 bg-[#080910]"
                  />
                </div>
              )}

              {/* 4. LAPTOP MUSIC PLAYER */}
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
                          ref={audioRef}
                          key={resolved.src}
                          src={resolved.src}
                          muted={!rigConfig.soundEnabled}
                          controls
                          autoPlay
                          className="w-full"
                        />
                      </div>
                    ) : resolved?.kind === "iframe" ? (
                      <iframe
                        ref={musicIframeRef}
                        key={resolved.src}
                        src={resolved.src}
                        onLoad={syncMusicMute}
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
          className="absolute bottom-14 left-3 sm:left-4 z-30 w-[calc(100vw-1.5rem)] max-w-[380px] rounded-2xl bg-[#0e1222]/98 border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden"
        >
          <div className="p-4 border-b border-white/10">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#94a3b8] mb-3">
              {locale === "vi" ? "Ứng dụng đã ghim" : "Pinned Apps"}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {desktopIcons.map((item) => {
                const IconComp = typeof item.icon === "string" ? null : item.icon;
                const imgSrc =
                  item.iconImage ??
                  (typeof item.icon === "string" ? item.icon : undefined);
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
                      <div className="h-full w-full rounded-[11px] bg-[#0d1020]/90 flex items-center justify-center overflow-hidden">
                        {imgSrc ? (
                          <img
                            src={imgSrc}
                            alt={item.label}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          IconComp && <IconComp className="h-5 w-5 text-white" />
                        )}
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
              const IconComp = typeof item.icon === "string" ? null : item.icon;
              const imgSrc =
                item.iconImage ??
                (typeof item.icon === "string" ? item.icon : undefined);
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
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={item.label}
                      className="h-3.5 w-3.5 rounded-sm object-cover"
                    />
                  ) : (
                    IconComp && <IconComp className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  )}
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
