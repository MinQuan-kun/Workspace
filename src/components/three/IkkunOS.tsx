"use client";

import { useEffect, useState } from "react";
import {
  ExternalLink,
  Gamepad2,
  Minus,
  Music,
  Palette,
  Power,
  Rocket,
  RotateCcw,
  RotateCw,
  Sparkles,
  Square,
  Swords,
  User,
  X,
} from "lucide-react";
import { GAME_PROTOTYPES } from "@/data/portfolio";
import { PlayableArcadeGame } from "@/components/three/PlayableArcadeGame";
import {
  toPlayableIframeSrc,
  type RigConfig,
} from "@/components/three/rigConfig";
import { MusicPlayer } from "./MusicPlayer";
import { ScreenWallpaper } from "./ScreenWallpaper";
import { soundEngine } from "@/components/three/soundEngine";

type AppId = string;

interface IkkunOSProps {
  locale: "en" | "vi";
  variant?: "main" | "laptop";
  deviceLabel?: string;
  isFocused: boolean;
  mobileMode?: boolean;
  autoStartMusic?: boolean;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  wallpaperActive: boolean;
  lite: boolean;
  onWallpaperResult?: (ok: boolean) => void;
  rigConfig: RigConfig;
  onFocusMonitor: () => void;
  onToggleLocale: () => void;
}

export function IkkunOS({
  locale,
  variant = "main",
  deviceLabel = "IKKUN.OS",
  isFocused,
  mobileMode = false,
  autoStartMusic = false,
  videoRef,
  wallpaperActive,
  lite,
  onWallpaperResult,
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

  const [startPlayback, setStartPlayback] = useState(false);
  const musicVisible = variant === "laptop" && !rigConfig.hiddenApps.includes("music");
  const hasTracks = rigConfig.musicPlaylist.length > 0;
  useEffect(() => {
    if (!autoStartMusic || !musicVisible || !hasTracks) return;
    const id = setTimeout(() => {
      setStartPlayback(true);
      setOpenTabs((prev) => prev.includes("music") ? prev : [...prev, "music"]);
    }, 0);
    return () => clearTimeout(id);
  }, [autoStartMusic, musicVisible, hasTracks]);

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

  const customApps = rigConfig.customApps.filter((app) =>
    app.target === "both" || (app.target ?? "main") === variant
  );
  // The hosted TodoApp blocks framing. Use its bundled web client and public API.
  const todoId = customApps.find((app) => app.id === "app-miku-todo" &&
    app.playUrl?.replace(/\/$/, "") === "https://todoapp-rust.minquan-kun.workers.dev")?.id;
  const isGameWindowApp = (id: AppId) =>
    id !== "about" && id !== "music" && id !== todoId;

  const openApp = (app: AppId) => {
    if (!isFocused) onFocusMonitor();
    const custom = customApps.find((item) => item.id === app);
    if (custom?.launchMode === "external") {
      setStartMenuOpen(false);
      if (custom.playUrl && /^https?:\/\//i.test(custom.playUrl)) {
        window.open(custom.playUrl, "_blank", "noopener,noreferrer");
        soundEngine.playClick();
      }
      return;
    }
    setOpenTabs((prev) => {
      // Keep minimized game alive, but replace any other minimized WebGL game when opening a new game
      const filtered = isGameWindowApp(app)
        ? prev.filter((id) => id === app || !isGameWindowApp(id))
        : prev;
      return filtered.includes(app) ? filtered : [...filtered, app];
    });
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
    if (app === "music") setStartPlayback(false);
    setOpenTabs((prev) => prev.filter((id) => id !== app));
    setActiveApp(null);
    setIsMaximized(false);
  };

  const handleRestart = () => {
    setStartPlayback(false);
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
    setStartPlayback(false);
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
    ];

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
          "NITRO V15"
        ),
        icon: Music,
        iconImage: rigConfig.appIcons["music"],
        gradient: "from-[#ec4899] to-[#8b5cf6]",
      },
    ];

  const desktopIcons = [
    ...(variant === "laptop" ? laptopDesktopIcons : baseMainDesktopIcons),
    ...customApps.map((app) => ({
      id: app.id,
      label: app.label,
      windowTitle: app.windowTitle || app.label,
      icon: app.icon || Gamepad2,
      iconImage: undefined,
      gradient: app.gradient || "from-[#7856c9] to-[#7dd3fc]",
    })),
  ].filter((item) => !rigConfig.hiddenApps.includes(item.id))
    .map((item) => ({ ...item, iconImage: rigConfig.appIcons[item.id] ?? item.iconImage }));

  // Changes made in Dev Studio also apply to windows that are already open.
  const availableTabs = openTabs.filter((id) => desktopIcons.some((item) => item.id === id)
    && !customApps.some((app) => app.id === id && app.launchMode === "external"));
  if (availableTabs.length !== openTabs.length) {
    setOpenTabs(availableTabs);
    if (activeApp && !availableTabs.includes(activeApp)) setActiveApp(null);
  }
  const musicOpen = availableTabs.includes("music");
  const todoActive = activeApp === todoId;
  const todoOpen = Boolean(todoId && availableTabs.includes(todoId));
  const openGameTabs = availableTabs.filter(isGameWindowApp);

  return (
    <div
      onClick={() => {
        if (!isFocused) onFocusMonitor();
      }}
      className="relative w-full h-full bg-[#080910] text-[#f5f3ff] overflow-hidden select-none flex flex-col justify-between font-sans"
    >
      {/* Configurable Wallpaper (Synced from workspace-config.json) */}
      <ScreenWallpaper
        key={variant === "laptop" ? rigConfig.laptopWallpaper : rigConfig.mainWallpaper}
        src={variant === "laptop" ? rigConfig.laptopWallpaper : rigConfig.mainWallpaper}
        laptop={variant === "laptop"}
        active={wallpaperActive && !isShutdown}
        lite={lite}
        focused={isFocused}
        videoRef={videoRef}
        fade={variant === "laptop" && rigConfig.laptopEgg.fade}
        onResult={onWallpaperResult}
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
          ? "p-1.5 flex flex-col"
          : "p-3 sm:p-3.5 flex gap-4"
          }`}
      >
        {/* Windows Desktop Shortcut Icons Grid */}
        {!(activeApp && (isMaximized || mobileMode)) && (
          <div
            className={
              mobileMode
                ? "grid grid-cols-3 sm:grid-cols-4 gap-3 content-start items-start self-start w-full max-h-full overflow-y-auto"
                : "grid grid-flow-col grid-rows-4 auto-rows-max items-start content-start self-start gap-3 shrink-0 max-w-full overflow-x-auto"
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
        {(activeApp || musicOpen || todoOpen || openGameTabs.length > 0) && (
          <div
            style={activeApp ? undefined : { display: "none" }}
            onClick={(e) => e.stopPropagation()}
            className={`flex-1 bg-[#0d0f1d]/95 border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden ${isMaximized || mobileMode ? "h-full w-full rounded-none border-0" : "rounded-xl"
              }`}
          >
            {/* Windows Title Bar */}
            <div className="relative z-20 h-10 pl-3.5 pr-2.5 bg-[#13172b]/95 border-b border-white/10 flex items-center justify-between shrink-0">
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
                  onClick={() => activeApp && closeApp(activeApp)}
                  title={locale === "vi" ? "Đóng cửa sổ" : "Close"}
                  className="h-8 w-9 rounded-md hover:bg-rose-500/80 flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* App Content */}
            <div
              className={
                activeApp === "about"
                  ? `flex-1 min-h-0 overflow-y-auto ${mobileMode ? "p-2.5" : "p-4"} flex flex-col`
                  : "flex-1 min-h-0 overflow-hidden relative bg-[#0b0d18]"
              }
            >
              {/* 1. FRAMELESS NATIVE OS GAMES & EMBEDDED APPS (persists state while minimized) */}
              {openGameTabs.map((tabId) => {
                const isVisible = activeApp === tabId;
                const wrapperClass = isVisible
                  ? "w-full h-full flex flex-col overflow-hidden"
                  : "hidden";

                if (tabId === "game-dash") {
                  const dashUrl = toPlayableIframeSrc(builtinOv["game-dash"]?.playUrl);
                  return (
                    <div key={tabId} className={wrapperClass}>
                      {dashUrl ? (
                        <iframe
                          src={dashUrl}
                          title={builtinOv["game-dash"]?.label?.trim() || "UsagiMon Dash"}
                          allow="autoplay; fullscreen *; gamepad; cross-origin-isolated"
                          allowFullScreen
                          className="w-full h-full border-0 bg-[#0b0d18]"
                        />
                      ) : (
                        <div className="w-full h-full overflow-y-auto p-3 sm:p-4 flex flex-col">
                          <PlayableArcadeGame
                            accentColor={rigConfig.accentColor}
                            locale={locale}
                          />
                        </div>
                      )}
                    </div>
                  );
                }

                if (tabId === "game-usagimon") {
                  const usaOv = builtinOv["game-usagimon"];
                  const usaUrl = toPlayableIframeSrc(usaOv?.playUrl);
                  const usaTitle = usaOv?.label?.trim() || "UsagiMon RPG";
                  const usaEngine = usaOv?.engine?.trim() || "Python · OpenGL · Desktop RPG";
                  if (usaUrl) {
                    return (
                      <div key={tabId} className={wrapperClass}>
                        <iframe
                          src={usaUrl}
                          title={usaTitle}
                          allow="autoplay; fullscreen *; gamepad; cross-origin-isolated"
                          allowFullScreen
                          className="w-full h-full border-0 bg-[#0b0d18]"
                        />
                      </div>
                    );
                  }
                  return (
                    <div
                      key={tabId}
                      className={
                        isVisible
                          ? "w-full h-full overflow-y-auto p-4 sm:p-6 flex items-center"
                          : "hidden"
                      }
                    >
                      <div className={`grid ${mobileMode ? "grid-cols-1" : "grid-cols-12"} gap-5 items-center w-full`}>
                        <div className={mobileMode ? "" : "col-span-6"}>
                          <img
                            src={GAME_PROTOTYPES[1].image}
                            alt={usaTitle}
                            className="w-full rounded-xl border border-white/15"
                          />
                        </div>
                        <div className={`${mobileMode ? "" : "col-span-6"} space-y-3`}>
                          <div className="font-mono text-xs text-[#7dd3fc]">{usaEngine}</div>
                          <h3 className="text-xl font-bold text-white">{usaTitle}</h3>
                          <p className="text-sm text-[#cbd5e1] leading-relaxed">
                            {GAME_PROTOTYPES[1].description[locale]}
                          </p>
                          <ul className="space-y-1.5 text-xs text-[#94a3b8]">
                            {GAME_PROTOTYPES[1].mechanics.map((m, i) => (
                              <li key={i}>▸ {m[locale]}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  );
                }

                let rawPlayUrl = "";
                let frameTitle = tabId;
                if (tabId === "game-platformer") {
                  const ov = builtinOv["game-platformer"];
                  rawPlayUrl =
                    ov?.playUrl !== undefined
                      ? ov.playUrl
                      : "https://lkkun.itch.io/bunny-adventure";
                  frameTitle = ov?.label?.trim() || "Bunny adventure";
                } else if (tabId === "game-mikupix") {
                  const ov = builtinOv["game-mikupix"];
                  rawPlayUrl =
                    ov?.playUrl !== undefined
                      ? ov.playUrl
                      : "https://minquan-kun.github.io/MikuPix/";
                  frameTitle = ov?.label?.trim() || "MikuPix Studio";
                } else {
                  const ca = customApps.find((a) => a.id === tabId);
                  rawPlayUrl = ca?.playUrl ?? "";
                  frameTitle = ca?.label ?? tabId;
                }

                const iframeSrc = toPlayableIframeSrc(rawPlayUrl);
                return (
                  <div key={tabId} className={wrapperClass}>
                    {iframeSrc ? (
                      <iframe
                        src={iframeSrc}
                        title={frameTitle}
                        allow="autoplay; fullscreen *; gamepad; cross-origin-isolated"
                        allowFullScreen
                        className="w-full h-full border-0 bg-[#0b0d18]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-6 text-center font-mono text-xs text-[#94a3b8]">
                        {locale === "vi"
                          ? "Chưa có đường dẫn game (hãy gắn link itch.io hoặc upload bản WebGL .zip trong Dev Studio)."
                          : "No game source configured yet (add an itch.io URL or upload a WebGL .zip in Dev Studio)."}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* 2. ABOUT ME — EMBEDDED 2D PORTFOLIO WINDOW */}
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

              {todoOpen && (
                <iframe
                  title="Miku Todo"
                  src="/miku-todo/index.html"
                  hidden={!todoActive}
                  className="w-full h-full border-0 bg-[#ecf9f8]"
                />
              )}
              {musicOpen && (
                <MusicPlayer locale={locale} rig={rigConfig} autoPlay={startPlayback}
                  visible={activeApp === "music"} />
              )}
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
            <div className="grid grid-cols-3 gap-2 max-h-[50vh] overflow-y-auto">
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
