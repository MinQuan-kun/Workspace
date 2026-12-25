"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ExternalLink,
  Gamepad2,
  Link2,
  ListMusic,
  Minus,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  Power,
  Repeat,
  Repeat1,
  Rocket,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Swords,
  Trash2,
  User,
  Volume2,
  VolumeX,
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
  autoStartMusic?: boolean;
  rigConfig: RigConfig;
  onFocusMonitor: () => void;
  onToggleLocale: () => void;
}

const CUSTOM_GAMES_KEY = "ikkun-custom-repo-games-v1";
const LAPTOP_MUSIC_KEY = "ikkun-laptop-music-v1";

function resolveMusicSource(
  raw: string,
  loopOne = false
): {
  kind: "audio" | "iframe";
  src: string;
  ytId?: string;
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
    const loopParams = loopOne ? `&loop=1&playlist=${ytMatch[1]}` : "";
    return {
      kind: "iframe",
      src: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&enablejsapi=1${loopParams}`,
      ytId: ytMatch[1],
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
  autoStartMusic = false,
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

  // Laptop Music Player state (Playlist MP3 loop + YouTube Link option + Replay 1 track)
  const [musicMode, setMusicMode] = useState<"playlist" | "youtube">("playlist");
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [isYtPlaying, setIsYtPlaying] = useState(false);
  const [ytStreamActive, setYtStreamActive] = useState(false);
  const [trackVolume, setTrackVolume] = useState(100);
  const [trackVolOpen, setTrackVolOpen] = useState(false);
  const [repeatOne, setRepeatOne] = useState(false);
  const [audioProgress, setAudioProgress] = useState({ current: 0, duration: 0 });
  const [musicInput, setMusicInput] = useState(
    "https://www.youtube.com/watch?v=jfKfPfyJRdk"
  );
  const [activeMusicUrl, setActiveMusicUrl] = useState(
    "https://www.youtube.com/watch?v=jfKfPfyJRdk"
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const musicIframeRef = useRef<HTMLIFrameElement | null>(null);
  const shouldAutoPlayNextRef = useRef(false);
  const hasAutoStartedRef = useRef(false);

  const playlistTracks = rigConfig.musicPlaylist ?? [];

  useEffect(() => {
    if (
      variant !== "laptop" ||
      !autoStartMusic ||
      hasAutoStartedRef.current ||
      playlistTracks.length === 0
    ) {
      return;
    }
    hasAutoStartedRef.current = true;
    shouldAutoPlayNextRef.current = true;
    const id = setTimeout(() => {
      setOpenTabs((prev) => (prev.includes("music") ? prev : [...prev, "music"]));
      setTimeout(() => {
        if (audioRef.current && audioRef.current.paused) {
          shouldAutoPlayNextRef.current = false;
          void audioRef.current.play().catch(() => { });
        }
      }, 120);
    }, 0);
    return () => clearTimeout(id);
  }, [variant, autoStartMusic, playlistTracks.length]);
  const safeTrackIdx =
    playlistTracks.length > 0 ? currentTrackIdx % playlistTracks.length : 0;
  const activeTrack = playlistTracks[safeTrackIdx] ?? null;

  const formatAudioTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const pauseYtIfActive = () => {
    if (!ytStreamActive) return;
    setIsYtPlaying(false);
    const win = musicIframeRef.current?.contentWindow;
    if (win) {
      win.postMessage(
        JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
        "*"
      );
    }
  };

  const handlePrevTrack = () => {
    const el = audioRef.current;
    const curSec = Math.floor(el ? el.currentTime : audioProgress.current);
    if (curSec > 0) {
      if (el) {
        el.currentTime = 0;
        if (!el.paused) {
          void el.play().catch(() => { });
        }
      }
      setAudioProgress((p) => ({ ...p, current: 0 }));
    } else if (playlistTracks.length > 0) {
      pauseYtIfActive();
      shouldAutoPlayNextRef.current = true;
      setCurrentTrackIdx(
        (prev) => (prev - 1 + playlistTracks.length) % playlistTracks.length
      );
    }
  };

  const togglePlaylistPlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      pauseYtIfActive();
      void el.play().catch(() => { });
    } else {
      el.pause();
    }
  };

  const toggleYtPlay = () => {
    const win = musicIframeRef.current?.contentWindow;
    const next = !isYtPlaying;
    setIsYtPlaying(next);
    if (next && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
    if (win) {
      win.postMessage(
        JSON.stringify({
          event: "command",
          func: next ? "playVideo" : "pauseVideo",
          args: [],
        }),
        "*"
      );
    }
  };

  const handleTrackEnded = () => {
    if (repeatOne && audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play().catch(() => { });
      return;
    }
    if (playlistTracks.length > 0) {
      shouldAutoPlayNextRef.current = true;
      setCurrentTrackIdx((prev) => (prev + 1) % playlistTracks.length);
    }
  };

  const syncMusicMute = () => {
    const masterVol = Math.max(0, Math.min(100, rigConfig.soundVolume ?? 75));
    const effectiveVol = Math.round((masterVol * trackVolume) / 100);
    const muted = !rigConfig.soundEnabled || effectiveVol <= 0;
    if (audioRef.current) {
      audioRef.current.muted = muted;
      audioRef.current.volume = effectiveVol / 100;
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
      win.postMessage(
        JSON.stringify({
          event: "command",
          func: "setVolume",
          args: [effectiveVol],
        }),
        "*"
      );
    }
  };

  useEffect(() => {
    syncMusicMute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rigConfig.soundEnabled, rigConfig.soundVolume, trackVolume, activeMusicUrl]);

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
    if (app === "music") {
      setIsAudioPlaying(false);
      setIsYtPlaying(false);
      setYtStreamActive(false);
    }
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

  const builtinOv = rigConfig.builtinApps ?? {};
  const getBuiltinTitle = (id: string, fallbackLabel: string, fallbackEngine: string) => {
    const ov = builtinOv[id];
    const lbl = ov?.label?.trim() || fallbackLabel;
    const eng = ov?.engine?.trim() || fallbackEngine;
    return `${lbl} — ${eng}`;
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
        label: builtinOv["about"]?.label?.trim() || "About Me",
        windowTitle: getBuiltinTitle(
          "about",
          "About Me",
          locale === "vi" ? "Portfolio 2D" : "2D Portfolio"
        ),
        icon: "/images/icons/about.jpg",
        gradient: "from-[#7856c9] to-[#7dd3fc]",
      },
      {
        id: "game-dash",
        label: builtinOv["game-dash"]?.label?.trim() || "UsagiMon Dash",
        windowTitle: getBuiltinTitle("game-dash", "UsagiMon Dash", "Built-in Mini Game"),
        icon: Sparkles,
        gradient: "from-[#a855f7] to-[#ec4899]",
      },
      {
        id: "game-platformer",
        label: builtinOv["game-platformer"]?.label?.trim() || "Platformer 2D",
        windowTitle: getBuiltinTitle("game-platformer", "Basic Platformer", "Unity WebGL"),
        icon: Rocket,
        gradient: "from-[#3b82f6] to-[#06b6d4]",
      },
      {
        id: "game-usagimon",
        label: builtinOv["game-usagimon"]?.label?.trim() || "UsagiMon RPG",
        windowTitle: getBuiltinTitle("game-usagimon", "UsagiMon RPG", "C++ OpenGL"),
        icon: Swords,
        gradient: "from-[#f59e0b] to-[#ef4444]",
      },
      {
        id: "game-mikupix",
        label: builtinOv["game-mikupix"]?.label?.trim() || "MikuPix Studio",
        windowTitle: getBuiltinTitle("game-mikupix", "MikuPix Studio", "Web Game"),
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
        label:
          builtinOv["music"]?.label?.trim() ||
          (locale === "vi" ? "Mở Nhạc" : "Music Player"),
        windowTitle: getBuiltinTitle(
          "music",
          "Music Player",
          locale === "vi" ? "Phát nhạc từ Link" : "Link Stream"
        ),
        icon: Music,
        iconImage: rigConfig.appIcons["music"],
        gradient: "from-[#ec4899] to-[#8b5cf6]",
      },
    ];

  const desktopIcons = (
    variant === "laptop"
      ? laptopDesktopIcons
      : mobileMode
        ? [...mainDesktopIcons, ...laptopDesktopIcons]
        : mainDesktopIcons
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
        className={`absolute inset-0 w-full h-full pointer-events-none ${mobileMode ? "object-cover" : "object-fill"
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
        className={`relative z-10 flex-1 overflow-hidden ${activeApp && (isMaximized || mobileMode)
          ? "p-2 flex flex-col"
          : "p-4 sm:p-5 flex gap-5"
          }`}
      >
        {/* Windows Desktop Shortcut Icons Grid */}
        {!(activeApp && (isMaximized || mobileMode)) && (
          <div
            className={
              mobileMode
                ? "grid grid-cols-3 sm:grid-cols-4 gap-3 content-start items-start self-start w-full"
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
                  className={`${mobileMode ? "w-full" : "w-24"} self-start flex flex-col items-center justify-start gap-1.5 px-2 py-2 rounded-xl transition-all cursor-pointer border ${selected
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
            className={`flex-1 bg-[#0d0f1d]/95 border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden ${isMaximized || mobileMode ? "h-full w-full rounded-none border-0" : "rounded-xl"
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
                {!mobileMode && (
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
                )}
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
                activeApp === "music" ||
                activeApp === "games" ||
                activeApp === "game-dash" ||
                activeApp === "game-platformer" ||
                activeApp === "game-usagimon" ||
                activeApp === "game-mikupix"
                ? mobileMode
                  ? "p-2.5 flex flex-col"
                  : "p-4 flex flex-col"
                : mobileMode
                  ? "p-3"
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
                        <div className={mobileMode ? "flex items-center gap-2 overflow-x-auto pb-1 w-full" : "flex flex-wrap gap-2"}>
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
                            {builtinOv["game-dash"]?.label?.trim() || "UsagiMon Dash (Playable)"}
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
                            {builtinOv["game-platformer"]?.label?.trim() || "Unity: Basic Platformer"}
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
                            {builtinOv["game-usagimon"]?.label?.trim() || "OpenGL: UsagiMon RPG"}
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
                            {builtinOv["game-mikupix"]?.label?.trim() || "MikuPix Studio"}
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
                        className={`rounded-xl bg-[#15182d] border border-[#7dd3fc]/30 p-4 grid gap-3 ${mobileMode ? "grid-cols-1" : "grid-cols-2"}`}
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

                    {selectedGameTab === "dash" && (() => {
                      const dashOv = builtinOv["game-dash"];
                      const dashPlayUrl = dashOv?.playUrl?.trim();
                      const dashRepoUrl = dashOv?.repoUrl?.trim();
                      if (dashPlayUrl) {
                        return (
                          <div className="flex-1 flex flex-col gap-2.5 min-h-0">
                            <div className="flex items-center justify-between shrink-0">
                              <span className="font-mono text-xs text-[#7dd3fc]">
                                {dashOv?.label?.trim() || "UsagiMon Dash"} — {dashOv?.engine?.trim() || "Mini Game"}
                              </span>
                              <div className="flex gap-2">
                                <a
                                  href={dashPlayUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#7856c9] px-3 py-1.5 font-mono text-xs text-white"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  New Tab
                                </a>
                                {dashRepoUrl && (
                                  <a
                                    href={dashRepoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-lg bg-white/10 px-3 py-1.5 font-mono text-xs text-[#d8c9ff]"
                                  >
                                    GitHub
                                  </a>
                                )}
                              </div>
                            </div>
                            <iframe
                              src={dashPlayUrl}
                              title={dashOv?.label?.trim() || "UsagiMon Dash"}
                              loading="lazy"
                              allow="fullscreen; autoplay; gamepad"
                              className="w-full flex-1 min-h-[460px] rounded-xl border border-[#a78bfa]/30 bg-black"
                            />
                          </div>
                        );
                      }
                      return (
                        <PlayableArcadeGame
                          accentColor={rigConfig.accentColor}
                          locale={locale}
                        />
                      );
                    })()}

                    {selectedGameTab === "platformer" && (() => {
                      const platOv = builtinOv["game-platformer"];
                      const platTitle = platOv?.label?.trim() || "Basic Platformer";
                      const platEngine = platOv?.engine?.trim() || "Unity WebGL Build";
                      const platPlayUrl =
                        platOv?.playUrl !== undefined
                          ? platOv.playUrl.trim()
                          : "https://gamebeta2d.netlify.app";
                      const platRepoUrl =
                        platOv?.repoUrl !== undefined
                          ? platOv.repoUrl.trim()
                          : "https://github.com/minquan-kun/2d_platformer";
                      return (
                        <div className="flex-1 flex flex-col gap-2.5 min-h-0">
                          <div className="flex items-center justify-between shrink-0">
                            <div>
                              <h3 className="font-bold text-base text-white">
                                {platTitle} — {platEngine}
                              </h3>
                              {platRepoUrl && (
                                <p className="text-xs text-[#94a3b8] truncate">
                                  Repo: {platRepoUrl.replace(/^https?:\/\/github\.com\//i, "")}
                                </p>
                              )}
                            </div>
                            <div className="flex gap-2">
                              {platPlayUrl && (
                                <a
                                  href={platPlayUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#7856c9] px-3 py-1.5 font-mono text-xs text-white"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  New Tab
                                </a>
                              )}
                              {platRepoUrl && (
                                <a
                                  href={platRepoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded-lg bg-white/10 px-3 py-1.5 font-mono text-xs text-[#d8c9ff]"
                                >
                                  GitHub
                                </a>
                              )}
                            </div>
                          </div>
                          {platPlayUrl && (
                            <iframe
                              src={platPlayUrl}
                              title={platTitle}
                              loading="lazy"
                              allow="fullscreen; autoplay; gamepad"
                              className="w-full flex-1 min-h-[460px] rounded-xl border border-[#a78bfa]/30 bg-black"
                            />
                          )}
                        </div>
                      );
                    })()}

                    {selectedGameTab === "usagimon" && (() => {
                      const usaOv = builtinOv["game-usagimon"];
                      const usaTitle = usaOv?.label?.trim() || "UsagiMon RPG";
                      const usaEngine = usaOv?.engine?.trim() || "Python · OpenGL · Desktop RPG";
                      const usaPlayUrl = usaOv?.playUrl?.trim() || "";
                      const usaRepoUrl =
                        usaOv?.repoUrl !== undefined
                          ? usaOv.repoUrl.trim()
                          : GAME_PROTOTYPES[1].githubUrl;
                      if (usaPlayUrl) {
                        return (
                          <div className="flex-1 flex flex-col gap-2.5 min-h-0">
                            <div className="flex items-center justify-between shrink-0">
                              <span className="font-mono text-xs text-[#7dd3fc]">
                                {usaTitle} — {usaEngine}
                              </span>
                              <div className="flex gap-2">
                                <a
                                  href={usaPlayUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#7856c9] px-3 py-1.5 font-mono text-xs text-white"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  New Tab
                                </a>
                                {usaRepoUrl && (
                                  <a
                                    href={usaRepoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-lg bg-white/10 px-3 py-1.5 font-mono text-xs text-[#d8c9ff]"
                                  >
                                    GitHub
                                  </a>
                                )}
                              </div>
                            </div>
                            <iframe
                              src={usaPlayUrl}
                              title={usaTitle}
                              loading="lazy"
                              allow="fullscreen; autoplay; gamepad"
                              className="w-full flex-1 min-h-[460px] rounded-xl border border-[#a78bfa]/30 bg-black"
                            />
                          </div>
                        );
                      }
                      return (
                        <div className={`grid ${mobileMode ? "grid-cols-1" : "grid-cols-12"} gap-5 items-start`}>
                          <div className={mobileMode ? "" : "col-span-6"}>
                            <img
                              src={GAME_PROTOTYPES[1].image}
                              alt={usaTitle}
                              className="w-full rounded-xl border border-white/15"
                            />
                          </div>
                          <div className={`${mobileMode ? "" : "col-span-6"} space-y-3`}>
                            <div className="font-mono text-xs text-[#7dd3fc]">
                              {usaEngine}
                            </div>
                            <h3 className="text-xl font-bold text-white">
                              {usaTitle}
                            </h3>
                            <p className="text-sm text-[#cbd5e1] leading-relaxed">
                              {GAME_PROTOTYPES[1].description[locale]}
                            </p>
                            <ul className="space-y-1.5 text-xs text-[#94a3b8]">
                              {GAME_PROTOTYPES[1].mechanics.map((m, i) => (
                                <li key={i}>▸ {m[locale]}</li>
                              ))}
                            </ul>
                            {usaRepoUrl && (
                              <a
                                href={usaRepoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 rounded-lg bg-[#7856c9] px-4 py-2 font-mono text-xs text-white"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                GitHub: {usaRepoUrl.replace(/^https?:\/\/github\.com\//i, "")}
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {selectedGameTab === "mikupix" && (() => {
                      const mikuOv = builtinOv["game-mikupix"];
                      const mikuTitle =
                        mikuOv?.label?.trim() || "MikuPix — Interactive Intro Board Creator";
                      const mikuEngine = mikuOv?.engine?.trim();
                      const mikuPlayUrl =
                        mikuOv?.playUrl !== undefined
                          ? mikuOv.playUrl.trim()
                          : "https://minquan-kun.github.io/MikuPix/";
                      const mikuRepoUrl =
                        mikuOv?.repoUrl !== undefined
                          ? mikuOv.repoUrl.trim()
                          : "https://github.com/minquan-kun/MikuPix";
                      return (
                        <div className="flex-1 flex flex-col gap-2.5 min-h-0">
                          <div className="flex items-center justify-between shrink-0">
                            <span className="font-mono text-xs text-[#7dd3fc]">
                              {mikuTitle}
                              {mikuEngine && mikuOv?.label ? ` — ${mikuEngine}` : ""}
                            </span>
                            <div className="flex gap-2">
                              {mikuPlayUrl && (
                                <a
                                  href={mikuPlayUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#7856c9] px-3 py-1.5 font-mono text-xs text-white"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  New Tab
                                </a>
                              )}
                              {mikuRepoUrl && (
                                <a
                                  href={mikuRepoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded-lg bg-white/10 px-3 py-1.5 font-mono text-xs text-[#d8c9ff]"
                                >
                                  GitHub
                                </a>
                              )}
                            </div>
                          </div>
                          {mikuPlayUrl && (
                            <iframe
                              src={mikuPlayUrl}
                              title={mikuTitle}
                              loading="lazy"
                              allow="fullscreen; autoplay; gamepad"
                              className="w-full flex-1 min-h-[460px] rounded-xl border border-[#a78bfa]/30 bg-white"
                            />
                          )}
                        </div>
                      );
                    })()}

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
              {activeApp === "about" && (() => {
                const aboutOv = builtinOv["about"];
                const aboutUrl =
                  aboutOv?.playUrl?.trim() || "https://minquan-kun.github.io/Portfolio/";
                const aboutRepoUrl = aboutOv?.repoUrl?.trim();
                return (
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
                          {aboutUrl}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {aboutRepoUrl && (
                          <a
                            href={aboutRepoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-md bg-white/10 px-2.5 py-1 font-mono text-[11px] text-[#d8c9ff]"
                          >
                            GitHub
                          </a>
                        )}
                        <a
                          href={aboutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#7856c9] hover:bg-[#8b6be0] px-2.5 py-1 font-mono text-[11px] text-white"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>
                            {locale === "vi" ? "Mở tab mới" : "Open Full Tab"}
                          </span>
                        </a>
                      </div>
                    </div>
                    <iframe
                      key={aboutReloadKey}
                      src={aboutUrl}
                      title={aboutOv?.label?.trim() || "Ikkun 2D Portfolio"}
                      className="w-full flex-1 min-h-0 rounded-lg border border-white/15 bg-[#080910]"
                    />
                  </div>
                );
              })()}

              {/* 4. LAPTOP MUSIC PLAYER */}
              {activeApp === "music" && (() => {
                const resolved = resolveMusicSource(activeMusicUrl, repeatOne);
                const progressPct =
                  audioProgress.duration > 0
                    ? Math.min(100, (audioProgress.current / audioProgress.duration) * 100)
                    : 0;
                const masterVol = Math.max(0, Math.min(100, rigConfig.soundVolume ?? 75));
                const effectiveVol = Math.round((masterVol * trackVolume) / 100);
                return (
                  <div className="flex-1 min-h-0 flex flex-col gap-3">
                    {/* Top Mode Switcher */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                      <div className="inline-flex rounded-2xl bg-[#090c18]/90 border border-white/10 p-1 shadow-inner">
                        <button
                          type="button"
                          onClick={() => {
                            setMusicMode("playlist");
                            soundEngine.playClick();
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-mono text-xs transition-all cursor-pointer ${musicMode === "playlist"
                            ? "bg-gradient-to-r from-[#ec4899] via-[#a855f7] to-[#6366f1] text-white font-semibold shadow-[0_2px_12px_rgba(236,72,153,0.35)]"
                            : "text-[#94a3b8] hover:text-white"
                            }`}
                        >
                          <ListMusic className="h-3.5 w-3.5" />
                          <span>
                            {locale === "vi"
                              ? `Nhạc có sẵn (${playlistTracks.length})`
                              : `Playlist (${playlistTracks.length})`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMusicMode("youtube");
                            soundEngine.playClick();
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-mono text-xs transition-all cursor-pointer ${musicMode === "youtube"
                            ? "bg-gradient-to-r from-[#ef4444] via-[#ec4899] to-[#a855f7] text-white font-semibold shadow-[0_2px_12px_rgba(239,68,68,0.35)]"
                            : "text-[#94a3b8] hover:text-white"
                            }`}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          <span>
                            {locale === "vi" ? "Link YouTube" : "YouTube Link"}
                          </span>
                        </button>
                      </div>
                    </div>

                    {musicMode === "playlist" ? (
                      activeTrack ? (
                        <div className={mobileMode ? "flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto" : "flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch"}>
                          {/* LEFT COLUMN: Spinning Vinyl Disc Turntable */}
                          <div className={`${mobileMode ? "p-3.5 gap-3 shrink-0" : "md:col-span-7 p-5 gap-4"} relative overflow-hidden rounded-2xl border border-white/15 bg-[#090c18] shadow-2xl flex flex-col items-center justify-between`}>
                            <img
                              src={activeTrack.cover}
                              alt=""
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 blur-2xl scale-125"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0d1022]/70 via-[#10142a]/80 to-[#080a14]/95" />

                            {/* Top Status */}
                            <div className="relative z-10 w-full flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 font-mono text-[10px] text-[#f9a8d4]">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${isAudioPlaying ? "bg-[#ec4899] animate-pulse" : "bg-[#64748b]"
                                    }`}
                                />
                                <span>
                                  {locale === "vi"
                                    ? `Bài ${safeTrackIdx + 1} / ${playlistTracks.length}`
                                    : `Track ${safeTrackIdx + 1} / ${playlistTracks.length}`}
                                </span>
                              </span>
                            </div>

                            {/* Centerpiece Spinning Vinyl Disc + Tonearm */}
                            <div className="relative z-10 my-auto flex items-center justify-center">
                              <div
                                className={`absolute ${mobileMode ? "h-36 w-36" : "h-48 w-48"} rounded-full bg-gradient-to-tr from-[#ec4899]/35 via-[#a855f7]/25 to-[#38bdf8]/35 blur-xl transition-opacity duration-500 ${isAudioPlaying ? "opacity-100" : "opacity-35"
                                  }`}
                              />
                              <div
                                className={`relative ${mobileMode ? "h-36 w-36" : "h-48 w-48 sm:h-52 sm:w-52"} rounded-full p-3 shadow-[0_14px_40px_rgba(0,0,0,0.75)] border border-white/15 flex items-center justify-center animate-[spin_9s_linear_infinite]`}
                                style={{
                                  animationPlayState: isAudioPlaying ? "running" : "paused",
                                  background:
                                    "radial-gradient(circle at center, #1e2235 0%, #0b0d16 34%, #151828 35%, #090b12 52%, #171a2b 53%, #080a10 72%, #141827 73%, #06080e 100%)",
                                }}
                              >
                                <div className="pointer-events-none absolute inset-2 rounded-full border border-white/10" />
                                <div className="pointer-events-none absolute inset-5 rounded-full border border-white/5" />
                                <div className="pointer-events-none absolute inset-8 rounded-full border border-white/10" />
                                <div className={`relative ${mobileMode ? "h-16 w-16" : "h-24 w-24 sm:h-28 sm:w-28"} rounded-full overflow-hidden border-4 border-[#13172b] shadow-inner`}>
                                  <img
                                    src={activeTrack.cover}
                                    alt={activeTrack.title}
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              </div>

                              <div
                                className={`pointer-events-none absolute -top-1 -right-3 origin-top-right transition-transform duration-500 ${isAudioPlaying ? "rotate-[22deg]" : "rotate-0"
                                  }`}
                              >
                                <div className="h-4 w-4 rounded-full bg-[#cbd5e1] border-2 border-[#090c18] shadow ml-auto" />
                                <div className={`w-1 ${mobileMode ? "h-16" : "h-24"} bg-gradient-to-b from-[#cbd5e1] to-[#64748b] rounded-full mx-auto -mt-1 rotate-[12deg] origin-top shadow`} />
                              </div>
                            </div>

                            {/* Track Title + Single-Row Player Bar (matching reference) */}
                            <div className="relative z-10 w-full space-y-3">
                              <div className="text-center px-2">
                                <div className="text-base font-bold text-white truncate">
                                  {activeTrack.title}
                                </div>
                              </div>

                              <div className="rounded-2xl bg-[#121629]/90 border border-white/10 px-3 py-2 flex items-center gap-2.5 shadow-lg">
                                {/* Prev / Play-Pause / Next */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    handlePrevTrack();
                                    soundEngine.playClick();
                                  }}
                                  title={locale === "vi" ? "Bài trước" : "Previous"}
                                  className="h-7 w-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition cursor-pointer shrink-0"
                                >
                                  <SkipBack className="h-4 w-4 fill-white" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    togglePlaylistPlay();
                                    soundEngine.playClick();
                                  }}
                                  title={isAudioPlaying ? (locale === "vi" ? "Tạm dừng" : "Pause") : (locale === "vi" ? "Phát nhạc" : "Play")}
                                  className="h-9 w-9 rounded-full bg-white text-[#0b0e1d] hover:scale-105 flex items-center justify-center cursor-pointer shadow transition shrink-0"
                                >
                                  {isAudioPlaying ? (
                                    <Pause className="h-4 w-4 fill-[#0b0e1d]" />
                                  ) : (
                                    <Play className="h-4 w-4 fill-[#0b0e1d] ml-0.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    pauseYtIfActive();
                                    shouldAutoPlayNextRef.current = true;
                                    setCurrentTrackIdx(
                                      (prev) => (prev + 1) % playlistTracks.length
                                    );
                                    soundEngine.playClick();
                                  }}
                                  title={locale === "vi" ? "Bài tiếp theo" : "Next"}
                                  className="h-7 w-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition cursor-pointer shrink-0"
                                >
                                  <SkipForward className="h-4 w-4 fill-white" />
                                </button>

                                {/* 2-Mode Replay Toggle: Normal Playlist Loop vs Repeat 1 (with small 1) */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRepeatOne((p) => !p);
                                    soundEngine.playClick();
                                  }}
                                  title={
                                    repeatOne
                                      ? locale === "vi"
                                        ? "Chế độ 2: Chỉ lặp lại bài này"
                                        : "Mode 2: Repeat One Track"
                                      : locale === "vi"
                                        ? "Chế độ 1: Phát bình thường"
                                        : "Mode 1: Normal Playlist"
                                  }
                                  className={`h-7 w-7 rounded-full hover:bg-white/10 flex items-center justify-center transition cursor-pointer shrink-0 ${repeatOne ? "text-[#f472b6] bg-[#ec4899]/15" : "text-[#cbd5e1]"
                                    }`}
                                >
                                  {repeatOne ? (
                                    <Repeat1 className="h-4 w-4" />
                                  ) : (
                                    <Repeat className="h-4 w-4" />
                                  )}
                                </button>

                                {/* Current Time + Seek Bar + Duration */}
                                <span className="font-mono text-[11px] text-white font-semibold tabular-nums shrink-0">
                                  {formatAudioTime(audioProgress.current)}
                                </span>

                                <div className="relative flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#ec4899] via-[#a855f7] to-[#38bdf8] transition-[width] duration-150"
                                    style={{ width: `${progressPct}%` }}
                                  />
                                  <input
                                    type="range"
                                    min={0}
                                    max={audioProgress.duration || 0}
                                    value={audioProgress.current}
                                    onChange={(e) => {
                                      const t = Number(e.target.value);
                                      if (audioRef.current) audioRef.current.currentTime = t;
                                      setAudioProgress((p) => ({ ...p, current: t }));
                                    }}
                                    aria-label="Seek Track"
                                    className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
                                  />
                                </div>

                                <span className="font-mono text-[11px] text-white font-semibold tabular-nums shrink-0">
                                  {formatAudioTime(audioProgress.duration)}
                                </span>

                                {/* Vertical Track Volume Popover (click to open, closes when pointer leaves area) */}
                                <div
                                  className="relative shrink-0"
                                  onMouseLeave={() => setTrackVolOpen(false)}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setTrackVolOpen((p) => !p)}
                                    title={
                                      locale === "vi"
                                        ? `Âm lượng bài hát: ${trackVolume}%`
                                        : `Track Volume: ${trackVolume}%`
                                    }
                                    className="h-7 w-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
                                  >
                                    {rigConfig.soundEnabled && effectiveVol > 0 ? (
                                      <Volume2 className="h-4 w-4" />
                                    ) : (
                                      <VolumeX className="h-4 w-4 text-[#64748b]" />
                                    )}
                                  </button>

                                  {trackVolOpen && (
                                    <div className="absolute left-1/2 -translate-x-1/2 bottom-full pb-2 z-30">
                                      <div className="w-10 py-2.5 rounded-2xl bg-[#13172b]/95 border border-white/15 shadow-2xl flex flex-col items-center gap-2">
                                        <span className="font-mono text-[9px] text-[#f9a8d4] tabular-nums select-none">
                                          {rigConfig.soundEnabled ? `${trackVolume}%` : "0%"}
                                        </span>
                                        <input
                                          type="range"
                                          min={0}
                                          max={100}
                                          value={trackVolume}
                                          onChange={(e) => setTrackVolume(Number(e.target.value))}
                                          aria-label="Track Volume"
                                          style={{ writingMode: "vertical-lr", direction: "rtl" }}
                                          className="h-24 w-5 mx-auto block accent-[#ec4899] cursor-pointer"
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* RIGHT COLUMN: Full-height Playlist Queue */}
                          <div className={`${mobileMode ? "shrink-0 min-h-[220px]" : "md:col-span-5 min-h-0"} rounded-2xl bg-[#090c18]/90 border border-white/10 p-3 flex flex-col gap-2`}>
                            <div className="px-1.5 py-1 flex items-center justify-between border-b border-white/10 pb-2 shrink-0">
                              <span className="font-mono text-[11px] uppercase tracking-wider text-white font-semibold">
                                {locale === "vi" ? "Danh sách phát" : "Playlist"}
                              </span>
                              <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-[#f9a8d4]">
                                {playlistTracks.length} {locale === "vi" ? "bài" : "tracks"}
                              </span>
                            </div>
                            <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                              {playlistTracks.map((track, idx) => {
                                const isActive = idx === safeTrackIdx;
                                return (
                                  <button
                                    key={track.id}
                                    type="button"
                                    onClick={() => {
                                      pauseYtIfActive();
                                      if (idx === safeTrackIdx) {
                                        togglePlaylistPlay();
                                      } else {
                                        shouldAutoPlayNextRef.current = true;
                                        setCurrentTrackIdx(idx);
                                      }
                                      soundEngine.playClick();
                                    }}
                                    className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all cursor-pointer border ${isActive
                                      ? "bg-gradient-to-r from-[#ec4899]/20 via-[#a855f7]/15 to-transparent border-[#ec4899]/45 text-white shadow-sm"
                                      : "border-transparent hover:bg-white/5 text-[#cbd5e1]"
                                      }`}
                                  >
                                    <span className="font-mono text-[11px] text-[#94a3b8] w-4 text-center shrink-0">
                                      {isActive && isAudioPlaying ? (
                                        <span className="inline-flex items-end gap-0.5 h-3">
                                          <span className="w-0.5 h-2 bg-[#f472b6] rounded-full animate-pulse" />
                                          <span className="w-0.5 h-3 bg-[#a855f7] rounded-full animate-pulse [animation-delay:150ms]" />
                                          <span className="w-0.5 h-1.5 bg-[#38bdf8] rounded-full animate-pulse [animation-delay:300ms]" />
                                        </span>
                                      ) : (
                                        idx + 1
                                      )}
                                    </span>
                                    <img
                                      src={track.cover}
                                      alt={track.title}
                                      className="h-10 w-10 rounded-lg object-cover border border-white/15 shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <div className="text-xs font-semibold truncate">
                                        {track.title}
                                      </div>
                                      <div className="font-mono text-[10px] text-[#94a3b8] truncate">
                                        {isActive
                                          ? isAudioPlaying
                                            ? locale === "vi"
                                              ? "Đang phát..."
                                              : "Now playing..."
                                            : locale === "vi"
                                              ? "Đã chọn"
                                              : "Selected"
                                          : locale === "vi"
                                            ? "Nhấn để phát"
                                            : "Click to play"}
                                      </div>
                                    </div>
                                    {isActive && (
                                      <Music className="h-3.5 w-3.5 text-[#f472b6] shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#13172d] via-[#0e1224] to-[#0a0d1a] border border-white/10 p-8 flex flex-col items-center justify-center text-center gap-3.5 shadow-xl">
                          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#ec4899] via-[#a855f7] to-[#6366f1] flex items-center justify-center shadow-[0_8px_28px_rgba(236,72,153,0.4)]">
                            <Music className="h-8 w-8 text-white" />
                          </div>
                          <div className="space-y-1">
                            <div className="text-base font-bold text-white">
                              {locale === "vi"
                                ? "Chưa có bài hát nào trong Playlist"
                                : "Playlist is empty"}
                            </div>
                            <div className="font-mono text-xs text-[#94a3b8] max-w-sm">
                              {locale === "vi"
                                ? "Thêm bài hát MP3 trong Dev Studio, hoặc chuyển sang Link YouTube để nghe nhạc ngay."
                                : "Add MP3 tracks in Dev Studio, or switch to YouTube Link to stream immediately."}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setMusicMode("youtube");
                              soundEngine.playClick();
                            }}
                            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ef4444] via-[#ec4899] to-[#a855f7] px-4 py-2 font-mono text-xs font-semibold text-white shadow-[0_4px_16px_rgba(236,72,153,0.35)] hover:brightness-110 transition cursor-pointer"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            <span>
                              {locale === "vi" ? "Mở Link YouTube" : "Switch to YouTube Link"}
                            </span>
                          </button>
                        </div>
                      )
                    ) : (
                      <div className="flex-1 min-h-0 flex flex-col gap-3.5">
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const next = musicInput.trim();
                            if (!next) return;
                            if (audioRef.current && !audioRef.current.paused) {
                              audioRef.current.pause();
                            }
                            setIsAudioPlaying(false);
                            setActiveMusicUrl(next);
                            setYtStreamActive(true);
                            setIsYtPlaying(true);
                            try {
                              localStorage.setItem(LAPTOP_MUSIC_KEY, next);
                            } catch {
                              // ignore storage errors
                            }
                            soundEngine.playClick();
                          }}
                          className="flex items-center gap-2 shrink-0"
                        >
                          <div className="relative flex-1">
                            <Link2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#94a3b8]" />
                            <input
                              type="url"
                              value={musicInput}
                              onChange={(e) => setMusicInput(e.target.value)}
                              placeholder={
                                locale === "vi"
                                  ? "Dán link YouTube hoặc file .mp3..."
                                  : "Paste YouTube link or .mp3 URL..."
                              }
                              autoComplete="off"
                              className="w-full rounded-xl bg-[#090c18] border border-white/15 pl-9 pr-3.5 py-2.5 font-mono text-xs text-white placeholder:text-[#64748b] focus:outline-none focus:border-[#ec4899]"
                              style={{ colorScheme: "dark" }}
                              required
                            />
                          </div>
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ef4444] via-[#ec4899] to-[#a855f7] px-4 py-2.5 font-mono text-xs font-semibold text-white cursor-pointer hover:brightness-110 shadow-[0_4px_16px_rgba(236,72,153,0.35)] transition shrink-0"
                          >
                            <Play className="h-3.5 w-3.5 fill-white" />
                            <span>{locale === "vi" ? "Phát nhạc" : "Play"}</span>
                          </button>
                        </form>

                        {resolved?.kind === "audio" ? (
                          <div className="rounded-2xl bg-gradient-to-br from-[#14182f] to-[#0b0e1d] border border-white/10 p-6 flex flex-col items-center gap-4 shadow-xl">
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
                              loop={repeatOne}
                              controls
                              autoPlay
                              className="w-full"
                            />
                          </div>
                        ) : ytStreamActive && resolved?.kind === "iframe" ? (
                          <div className="flex-1 min-h-0 relative overflow-hidden rounded-2xl border border-white/15 bg-[#0b0e1d] shadow-2xl flex items-center">
                            {resolved.ytId && (
                              <img
                                src={`https://img.youtube.com/vi/${resolved.ytId}/hqdefault.jpg`}
                                alt=""
                                aria-hidden="true"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 blur-2xl scale-125"
                              />
                            )}
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0d1022]/80 via-[#12162e]/80 to-[#090b16]/95" />

                            <div className="relative z-10 p-5 flex flex-col sm:flex-row items-center gap-5">
                              {resolved.ytId ? (
                                <div className="relative w-full sm:w-52 aspect-video rounded-xl overflow-hidden border border-white/20 shadow-lg shrink-0 bg-gradient-to-br from-[#ef4444]/35 via-[#ec4899]/25 to-[#6366f1]/35 flex items-center justify-center">
                                  <Music className="h-9 w-9 text-white/80" />
                                  <img
                                    src={`https://img.youtube.com/vi/${resolved.ytId}/hqdefault.jpg`}
                                    alt="YouTube Thumbnail"
                                    onError={(e) => {
                                      e.currentTarget.style.display = "none";
                                    }}
                                    className="absolute inset-0 h-full w-full object-cover"
                                  />
                                  <div className="absolute top-2 left-2 rounded-md bg-black/70 px-2 py-0.5 font-mono text-[10px] text-[#f9a8d4] backdrop-blur-sm">
                                    YouTube Stream
                                  </div>
                                </div>
                              ) : (
                                <div className="h-24 w-24 rounded-2xl bg-gradient-to-br from-[#ef4444] to-[#ec4899] flex items-center justify-center shrink-0 shadow-lg">
                                  <Music className="h-10 w-10 text-white" />
                                </div>
                              )}

                              <div className="flex-1 min-w-0 w-full flex flex-col gap-3">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ef4444]/20 border border-[#ef4444]/40 px-2.5 py-0.5 font-mono text-[10px] text-[#fca5a5] mb-1">
                                      <span className="h-1.5 w-1.5 rounded-full bg-[#ef4444] animate-pulse" />
                                      <span>{isYtPlaying ? (locale === "vi" ? "Đang phát trực tuyến" : "Streaming") : (locale === "vi" ? "Đã tạm dừng" : "Paused")}</span>
                                    </div>
                                    <div className="text-sm font-bold text-white truncate">
                                      {activeMusicUrl}
                                    </div>
                                  </div>
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] border shrink-0 ${rigConfig.soundEnabled
                                      ? "bg-[#38bdf8]/10 border-[#38bdf8]/30 text-[#7dd3fc]"
                                      : "bg-white/5 border-white/10 text-[#64748b]"
                                      }`}
                                  >
                                    {rigConfig.soundEnabled ? (
                                      <Volume2 className="h-3 w-3" />
                                    ) : (
                                      <VolumeX className="h-3 w-3" />
                                    )}
                                    <span>{rigConfig.soundEnabled ? "ON" : "MUTED"}</span>
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      toggleYtPlay();
                                      soundEngine.playClick();
                                    }}
                                    className="h-9 px-4 rounded-full bg-gradient-to-r from-[#ef4444] via-[#ec4899] to-[#a855f7] hover:brightness-110 inline-flex items-center gap-1.5 text-xs font-semibold text-white cursor-pointer shadow-[0_4px_18px_rgba(236,72,153,0.4)] transition"
                                  >
                                    {isYtPlaying ? (
                                      <Pause className="h-3.5 w-3.5" />
                                    ) : (
                                      <Play className="h-3.5 w-3.5 fill-white" />
                                    )}
                                    <span>
                                      {isYtPlaying
                                        ? locale === "vi"
                                          ? "Tạm dừng"
                                          : "Pause"
                                        : locale === "vi"
                                          ? "Tiếp tục"
                                          : "Resume"}
                                    </span>
                                  </button>
                                  <a
                                    href={activeMusicUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="h-9 px-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 inline-flex items-center gap-1.5 font-mono text-[11px] text-white transition"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>{locale === "vi" ? "Mở YouTube" : "Open YouTube"}</span>
                                  </a>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex-1 min-h-0 rounded-2xl bg-[#090c18]/85 border border-white/10 p-6 flex flex-col items-center justify-center text-center gap-2.5">
                            <Link2 className="h-8 w-8 text-[#ec4899]" />
                            <div className="text-sm font-semibold text-white">
                              {isAudioPlaying && activeTrack
                                ? locale === "vi"
                                  ? `Đang phát nền: ${activeTrack.title}`
                                  : `Playing in background: ${activeTrack.title}`
                                : locale === "vi"
                                  ? "Nhập link YouTube và bấm Phát nhạc"
                                  : "Paste a YouTube link and press Play"}
                            </div>
                            <div className="font-mono text-xs text-[#94a3b8] max-w-md">
                              {locale === "vi"
                                ? "Nhạc trong Playlist sẽ tiếp tục phát cho đến khi bạn nhập và phát link YouTube mới."
                                : "Playlist audio keeps playing until you submit a new YouTube link."}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* Persistent Audio & YouTube Stream (stays mounted when minimized or switching tabs) */}
        {openTabs.includes("music") && (
          <>
            {activeTrack && (
              <audio
                ref={audioRef}
                key={activeTrack.src}
                src={activeTrack.src}
                preload="metadata"
                muted={!rigConfig.soundEnabled || rigConfig.soundVolume <= 0 || trackVolume <= 0}
                loop={repeatOne}
                onPlay={() => setIsAudioPlaying(true)}
                onPause={() => setIsAudioPlaying(false)}
                onTimeUpdate={(e) => {
                  const el = e.currentTarget;
                  setAudioProgress({
                    current: el.currentTime,
                    duration: el.duration || 0,
                  });
                }}
                onLoadedMetadata={(e) => {
                  const el = e.currentTarget;
                  const masterVol = Math.max(0, Math.min(100, rigConfig.soundVolume ?? 75));
                  const effectiveVol = Math.round((masterVol * trackVolume) / 100);
                  el.volume = effectiveVol / 100;
                  setAudioProgress({
                    current: el.currentTime,
                    duration: el.duration || 0,
                  });
                  if (shouldAutoPlayNextRef.current) {
                    shouldAutoPlayNextRef.current = false;
                    void el.play().catch(() => { });
                  }
                }}
                onEnded={handleTrackEnded}
                className="hidden"
              />
            )}
            {ytStreamActive && (() => {
              const ytResolved = resolveMusicSource(activeMusicUrl, repeatOne);
              if (ytResolved?.kind !== "iframe") return null;
              return (
                <iframe
                  ref={musicIframeRef}
                  key={ytResolved.src}
                  src={ytResolved.src}
                  onLoad={syncMusicMute}
                  title="Laptop Music Player"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  className="w-px h-px opacity-0 pointer-events-none absolute -z-10"
                />
              );
            })()}
          </>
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
      <div className={`relative z-20 h-12 ${mobileMode ? "px-2.5 gap-2" : "px-4"} bg-[#0a0d19]/95 border-t border-white/15 flex items-center justify-between`}>
        <div className="flex items-center gap-2 min-w-0 flex-1">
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

          <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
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
                  {!mobileMode && <span>{item.label}</span>}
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
