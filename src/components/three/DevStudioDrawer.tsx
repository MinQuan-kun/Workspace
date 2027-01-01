"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Check, FolderArchive, ImagePlus, Music, Pencil, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import {
  liveWallpapers,
  mitaWallpapers,
  wallpaperPoster,
  normalizePlayUrlInput,
  type CustomAppConfig,
  type MusicTrackConfig,
  type RigConfig,
  type WorkspaceConfig,
} from "@/components/three/rigConfig";
import { LaptopEggSettings } from "./LaptopEggSettings";
import type { Preview } from "./useLaptopEgg";

interface BuiltinAppMeta {
  id: string;
  label: string;
  engine: string;
  playUrl: string;
  repoUrl: string;
}

const BUILTIN_APPS: BuiltinAppMeta[] = [
  {
    id: "about",
    label: "About Me",
    engine: "2D Portfolio",
    playUrl: "https://minquan-kun.github.io/Portfolio/",
    repoUrl: "",
  },
  {
    id: "game-dash",
    label: "UsagiMon Dash",
    engine: "Built-in Mini Game",
    playUrl: "",
    repoUrl: "",
  },
  {
    id: "game-platformer",
    label: "Platformer 2D",
    engine: "Unity WebGL",
    playUrl: "https://lkkun.itch.io/bunny-adventure",
    repoUrl: "https://github.com/minquan-kun/2d_platformer",
  },
  {
    id: "game-usagimon",
    label: "UsagiMon RPG",
    engine: "Python · OpenGL · Desktop RPG",
    playUrl: "",
    repoUrl: "https://github.com/MinQuan-kun/GamebyOpenGL",
  },
  {
    id: "game-mikupix",
    label: "MikuPix Studio",
    engine: "Web Game",
    playUrl: "https://minquan-kun.github.io/MikuPix/",
    repoUrl: "https://github.com/minquan-kun/MikuPix",
  },
  {
    id: "music",
    label: "Music Player (Laptop)",
    engine: "Link Stream",
    playUrl: "",
    repoUrl: "",
  },
];

interface DevStudioDrawerProps {
  preview: Preview;
  setPreview: (mode: Preview) => void;
  slot: { start: number; end: number } | null;
  secretFailed: boolean;
  locale: "en" | "vi";
  rigConfig: RigConfig;
  onUpdateRig: (patch: Partial<RigConfig>) => void;
  onClose: () => void;
}

export function DevStudioDrawer({
  preview, setPreview, slot, secretFailed,
  locale,
  rigConfig,
  onUpdateRig,
  onClose,
}: DevStudioDrawerProps) {
  const frameLabels = {
    vi: ["Đầu giường", "Cạnh gối", "Cạnh cửa sổ · trên", "Cạnh cửa sổ · dưới"],
    en: ["Headboard", "By the pillow", "Window · upper", "Window · lower"],
  };
  const [saving, setSaving] = useState(false);
  const [autoPush, setAutoPush] = useState(true);
  const [saveMsg, setSaveMsg] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newEngine, setNewEngine] = useState("");
  const [newPlayUrl, setNewPlayUrl] = useState("");
  const [newRepoUrl, setNewRepoUrl] = useState("");
  const [newIconPath, setNewIconPath] = useState("");
  const [webglUploading, setWebglUploading] = useState(false);
  const [webglMsg, setWebglMsg] = useState("");
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [target, setTarget] = useState<NonNullable<CustomAppConfig["target"]>>("main");
  const [launchMode, setLaunchMode] = useState<NonNullable<CustomAppConfig["launchMode"]>>("embedded");
  const editingBuiltin = BUILTIN_APPS.some((app) => app.id === editingAppId);
  const targetLabels = {
    main: locale === "vi" ? "Màn hình chính" : "Main screen",
    laptop: "Laptop",
    both: locale === "vi" ? "Cả hai" : "Both",
  };
  const appFormRef = useRef<HTMLFormElement | null>(null);
  const [newTrackTitle, setNewTrackTitle] = useState("");
  const [newTrackCover, setNewTrackCover] = useState("");
  const [newTrackSrc, setNewTrackSrc] = useState("");
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);

  const uploadToProject = async (
    file: File,
    folder: "screen" | "icons" | "hero" | "music" | "audio",
    onUploaded: (publicPath: string) => void
  ) => {
    const reportError = () => setSaveMsg(locale === "vi" ? "Không tải được tệp. Kiểm tra định dạng và kích thước." : "Upload failed. Check file type and size.");
    setSaveMsg("");
    const reader = new FileReader();
    reader.onerror = reportError;
    reader.onload = async () => {
      if (typeof reader.result !== "string") return;
      try {
        const res = await fetch("/api/dev-config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uploadImage: {
              folder,
              filename: file.name,
              dataUrl: reader.result,
            },
          }),
        });
        const data = await res.json();
        if (data.ok && data.publicPath) {
          onUploaded(data.publicPath);
        } else reportError();
      } catch (err) {
        reportError();
        console.error("Upload failed:", err);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveToProject = async () => {
    setSaving(true);
    setSaveMsg("");
    const payload: WorkspaceConfig = {
      accentColor: rigConfig.accentColor,
      christmasEvent: rigConfig.christmasEvent,
      newYearEvent: Boolean(rigConfig.newYearEvent),
      tetEvent: Boolean(rigConfig.tetEvent),
      mainWallpaper: rigConfig.mainWallpaper,
      laptopWallpaper: rigConfig.laptopWallpaper,
      secretWallpaper: rigConfig.secretWallpaper,
      laptopEgg: rigConfig.laptopEgg,
      roomPhotos: rigConfig.roomPhotos,
      wallPosterLeft: rigConfig.wallPosterLeft,
      wallPosterRight: rigConfig.wallPosterRight,
      musicPlaylist: rigConfig.musicPlaylist ?? [],
      hiddenApps: rigConfig.hiddenApps,
      appIcons: rigConfig.appIcons,
      builtinApps: rigConfig.builtinApps ?? {},
      customApps: rigConfig.customApps,
    };
    try {
      const res = await fetch("/api/dev-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: payload, autoPush }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        if (data.pushed) {
          setSaveMsg(
            locale === "vi"
              ? "Đã lưu & tự động push lên GitHub! Vercel sẽ tự build lại sau ~1 phút."
              : "Saved & pushed to GitHub! Vercel will auto-deploy in ~1 min."
          );
        } else if (data.pushError) {
          setSaveMsg(
            locale === "vi"
              ? `Đã lưu local, nhưng push lỗi: ${data.pushError}`
              : `Saved locally, push failed: ${data.pushError}`
          );
        } else if (data.noChanges) {
          setSaveMsg(
            locale === "vi"
              ? "Không có thay đổi mới nào để push."
              : "No new changes to push."
          );
        } else {
          setSaveMsg(
            locale === "vi"
              ? "Đã lưu vào workspace-config.json (chưa push)."
              : "Saved to workspace-config.json (not pushed)."
          );
        }
      } else {
        setSaveMsg("Error saving config.");
      }
    } catch {
      setSaveMsg("Failed to save config.");
    } finally {
      setSaving(false);
    }
  };

  const toggleAppVisibility = (appId: string) => {
    const isHidden = rigConfig.hiddenApps.includes(appId);
    const nextHidden = isHidden
      ? rigConfig.hiddenApps.filter((id) => id !== appId)
      : [...rigConfig.hiddenApps, appId];
    onUpdateRig({ hiddenApps: nextHidden });
  };

  const resetAppForm = () => {
    setTarget("main");
    setLaunchMode("embedded");
    setEditingAppId(null);
    setNewLabel("");
    setNewEngine("");
    setNewPlayUrl("");
    setNewRepoUrl("");
    setNewIconPath("");
    setWebglMsg("");
  };

  const startEditApp = (app: CustomAppConfig) => {
    setTarget(app.target ?? "main");
    setLaunchMode(app.launchMode ?? "embedded");
    setEditingAppId(app.id);
    setNewLabel(app.label);
    setNewEngine(app.engine);
    setNewPlayUrl(app.playUrl ?? "");
    setNewRepoUrl(app.repoUrl ?? "");
    setNewIconPath(app.icon ?? "");
    setTimeout(() => {
      appFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 40);
  };

  const startEditBuiltinApp = (app: BuiltinAppMeta) => {
    const ov = rigConfig.builtinApps?.[app.id];
    setEditingAppId(app.id);
    setNewLabel(ov?.label ?? app.label);
    setNewEngine(ov?.engine ?? app.engine);
    setNewPlayUrl(ov?.playUrl ?? app.playUrl);
    setNewRepoUrl(ov?.repoUrl ?? app.repoUrl);
    setNewIconPath(rigConfig.appIcons[app.id] ?? "");
    setTimeout(() => {
      appFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 40);
  };

  const uploadWebglZip = async (file: File) => {
    setWebglUploading(true);
    setWebglMsg("");
    try {
      const form = new FormData();
      form.append("webglZip", file);
      form.append("slug", newLabel.trim() || file.name.replace(/\.zip$/i, ""));
      const res = await fetch("/api/dev-config", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (res.ok && data.ok && data.publicPath) {
        setNewPlayUrl(data.publicPath);
        setWebglMsg(
          locale === "vi"
            ? `Đã giải nén WebGL: ${data.publicPath}`
            : `Extracted WebGL: ${data.publicPath}`
        );
      } else {
        setWebglMsg(data.error || "WebGL .zip upload failed.");
      }
    } catch {
      setWebglMsg("Failed to upload WebGL .zip.");
    } finally {
      setWebglUploading(false);
    }
  };

  const handleSubmitCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    const label = newLabel.trim();
    const engine = newEngine.trim() || "Web App";
    const cleanedPlayUrl = normalizePlayUrlInput(newPlayUrl);
    if (editingAppId) {
      if (editingBuiltin) {
        const nextIcons = newIconPath.trim()
          ? { ...rigConfig.appIcons, [editingAppId]: newIconPath.trim() }
          : rigConfig.appIcons;
        onUpdateRig({
          appIcons: nextIcons,
          builtinApps: {
            ...(rigConfig.builtinApps ?? {}),
            [editingAppId]: {
              label,
              engine,
              playUrl: cleanedPlayUrl,
              repoUrl: newRepoUrl.trim(),
            },
          },
        });
      } else {
        onUpdateRig({
          customApps: rigConfig.customApps.map((app) =>
            app.id === editingAppId
              ? {
                  ...app,
                  target,
                  launchMode,
                  label,
                  windowTitle: `${label} — ${newEngine.trim() || "App"}`,
                  engine,
                  icon: newIconPath.trim() || "",
                  playUrl: cleanedPlayUrl || undefined,
                  repoUrl: newRepoUrl.trim() || "",
                }
              : app
          ),
        });
      }
    } else {
      const nextApp: CustomAppConfig = {
        target,
        launchMode,
        id: `app-${Date.now()}`,
        label,
        windowTitle: `${label} — ${newEngine.trim() || "App"}`,
        engine,
        icon: newIconPath.trim() || "",
        playUrl: cleanedPlayUrl || undefined,
        repoUrl: newRepoUrl.trim() || "",
        gradient: "from-[#7856c9] to-[#7dd3fc]",
      };
      onUpdateRig({ customApps: [...rigConfig.customApps, nextApp] });
    }
    resetAppForm();
  };

  const resetTrackForm = () => {
    setEditingTrackId(null);
    setNewTrackTitle("");
    setNewTrackCover("");
    setNewTrackSrc("");
  };

  const startEditTrack = (track: MusicTrackConfig) => {
    setEditingTrackId(track.id);
    setNewTrackTitle(track.title);
    setNewTrackCover(track.cover);
    setNewTrackSrc(track.src);
  };

  const handleSubmitTrack = (e: FormEvent) => {
    e.preventDefault();
    if (!newTrackTitle.trim() || !newTrackSrc.trim()) return;
    const title = newTrackTitle.trim();
    const cover = newTrackCover.trim() || "/images/screen/laptop_screen.jpg";
    const src = newTrackSrc.trim();
    const list = rigConfig.musicPlaylist ?? [];
    if (editingTrackId) {
      onUpdateRig({
        musicPlaylist: list.map((track) =>
          track.id === editingTrackId ? { ...track, title, cover, src } : track
        ),
      });
    } else {
      const nextTrack: MusicTrackConfig = {
        id: `track-${Date.now()}`,
        title,
        cover,
        src,
      };
      onUpdateRig({
        musicPlaylist: [...list, nextTrack],
      });
    }
    resetTrackForm();
  };

  return (
    <div
      data-dev-studio="true"
      style={{ backgroundColor: "color-mix(in srgb, var(--color-abyss) 96%, transparent)" }}
      className="fixed top-20 left-4 sm:left-6 z-40 w-[calc(100vw-2rem)] sm:w-96 max-h-[78vh] overflow-y-auto rounded-2xl glass-panel-elevated p-5 space-y-4 shadow-2xl border border-lavender/35"
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="font-mono text-xs uppercase tracking-widest text-spectral">
            DEV STUDIO (LOCAL ONLY)
          </div>
          <div className="text-[11px] text-muted">
            {locale === "vi"
              ? "Chỉnh ở local rồi bấm Lưu để đồng bộ lên Production"
              : "Edit locally & Save to sync with Production"}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-muted hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Event Noel */}
      <div className="flex items-center justify-between rounded-xl bg-void/60 px-3 py-2 border border-white/10">
        <span className="font-mono text-xs text-light">Event: Noel</span>
        <button
          type="button"
          onClick={() =>
            onUpdateRig({ christmasEvent: !rigConfig.christmasEvent })
          }
          className={`px-3 py-1 rounded-lg font-mono text-xs cursor-pointer ${
            rigConfig.christmasEvent
              ? "bg-emerald-600 text-white"
              : "bg-white/10 text-muted"
          }`}
        >
          {rigConfig.christmasEvent ? "ON" : "OFF"}
        </button>
      </div>

      {/* Event New Year */}
      <div className="flex items-center justify-between rounded-xl bg-void/60 px-3 py-2 border border-white/10">
        <span className="font-mono text-xs text-light">Event: New Year</span>
        <button
          type="button"
          onClick={() =>
            onUpdateRig({
              newYearEvent: !rigConfig.newYearEvent,
              ...(!rigConfig.newYearEvent ? { tetEvent: false } : {}),
            })
          }
          className={`px-3 py-1 rounded-lg font-mono text-xs cursor-pointer ${
            rigConfig.newYearEvent
              ? "bg-amber-500 text-void font-semibold"
              : "bg-white/10 text-muted"
          }`}
        >
          {rigConfig.newYearEvent ? "ON" : "OFF"}
        </button>
      </div>

      {/* Event Tết Nguyên Đán */}
      <div className="flex items-center justify-between rounded-xl bg-void/60 px-3 py-2 border border-white/10">
        <span className="font-mono text-xs text-light">
          {locale === "vi" ? "Event: Tết Nguyên Đán" : "Event: Lunar New Year"}
        </span>
        <button
          type="button"
          onClick={() =>
            onUpdateRig({
              tetEvent: !rigConfig.tetEvent,
              ...(!rigConfig.tetEvent ? { newYearEvent: false } : {}),
            })
          }
          className={`px-3 py-1 rounded-lg font-mono text-xs cursor-pointer ${
            rigConfig.tetEvent
              ? "bg-rose-600 text-amber-100 font-semibold"
              : "bg-white/10 text-muted"
          }`}
        >
          {rigConfig.tetEvent ? "ON" : "OFF"}
        </button>
      </div>

      <div className="space-y-2.5">
        <h3 className="font-mono text-[11px] text-muted uppercase">
          {locale === "vi" ? "Hình nền · Ảnh, GIF hoặc video" : "Wallpapers · Image, GIF or video"}
        </h3>
        {(["mainWallpaper", "laptopWallpaper", "secretWallpaper"] as const).map((key) => {
          const laptop = key !== "mainWallpaper";
          const title = key === "secretWallpaper" ? (locale === "vi" ? "Bí mật" : "Secret")
            : laptop ? "Laptop" : locale === "vi" ? "Màn hình chính" : "Main display";
          const choices = [...liveWallpapers, wallpaperPoster("", laptop), ...(laptop ? mitaWallpapers : [])];
          return (
            <div key={key} className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  aria-label={title}
                  type="text"
                  value={rigConfig[key]}
                  onChange={(e) => onUpdateRig({ [key]: e.target.value.trim() })}
                  placeholder="/images/screen/…"
                  className="min-w-0 flex-1 rounded-lg bg-void/80 border border-white/15 px-2 py-1.5 font-mono text-[11px] text-white"
                />
                <label className="inline-flex items-center gap-1 rounded-lg border border-spectral/40 bg-spectral/15 px-2 py-1.5 text-xs text-spectral cursor-pointer">
                  <ImagePlus size={14} />
                  {title}
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file)
                        void uploadToProject(file, "screen", (path) =>
                          onUpdateRig({ [key]: path })
                        );
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-1">
                {choices.map((src, i) => (
                  <button
                    type="button"
                    key={src}
                    aria-pressed={rigConfig[key] === src}
                    onClick={() => onUpdateRig({ [key]: src })}
                    className="rounded-md px-2 py-1 text-[11px] hover:bg-white/10 aria-pressed:bg-spectral/20 aria-pressed:text-spectral cursor-pointer"
                  >
                    {
                      (locale === "vi"
                        ? ["Cổng trăng", "Chuyến tàu", "Ảnh cũ", "MiSide Menu", "Crazy Mita"]
                        : ["Moon gate", "Last train", "Original", "MiSide Menu", "Crazy Mita"])[i]
                    }
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <p className="text-xs text-muted">
          {locale === "vi"
            ? "Video MP4 / WebM phát lặp, tắt tiếng. Nên dùng tệp cục bộ."
            : "MP4 / WebM loops silently. Local files recommended."}
        </p>
        <LaptopEggSettings
          vi={locale === "vi"} config={rigConfig.laptopEgg}
          update={(patch) => onUpdateRig({ laptopEgg: { ...rigConfig.laptopEgg, ...patch } })}
          valid={!!rigConfig.secretWallpaper && rigConfig.secretWallpaper !== rigConfig.laptopWallpaper}
          preview={preview} setPreview={setPreview} slot={slot} failed={secretFailed}
        />
      </div>

      <div className="space-y-2">
        <h3 className="font-mono text-[11px] text-muted uppercase">
          {locale === "vi" ? "Khung ảnh trong phòng" : "Room pictures"}
        </h3>
        {frameLabels[locale].map((title, i) => {
          function update(src: string) {
            const roomPhotos = [...(rigConfig.roomPhotos ?? [])];
            roomPhotos[i] = src;
            onUpdateRig({ roomPhotos });
          }
          return (
            <div key={title} className="flex items-center gap-2">
              <input
                type="text"
                aria-label={title}
                value={rigConfig.roomPhotos?.[i] ?? ""}
                onChange={(e) => update(e.target.value)}
                placeholder={locale === "vi" ? "Hoàng hôn mặc định" : "Default sunset"}
                className="min-w-0 flex-1 rounded-lg bg-void/80 border border-white/15 px-2 py-1.5 font-mono text-[11px] text-white"
              />
              <label className="flex items-center gap-1 cursor-pointer text-xs text-spectral">
                <ImagePlus size={14} />
                {title}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadToProject(file, "hero", update);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          );
        })}
      </div>

      {/* Wall Posters */}
      <div className="space-y-2.5">
        <div className="font-mono text-[11px] text-muted uppercase">
          {locale === "vi" ? "Ảnh treo tường" : "Wall Posters"}
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={rigConfig.wallPosterLeft}
              onChange={(e) => onUpdateRig({ wallPosterLeft: e.target.value })}
              placeholder="/images/hero/TheMoneyCat.jpg"
              className="flex-1 rounded-lg bg-void/80 border border-white/15 px-2.5 py-1.5 font-mono text-[11px] text-white"
            />
            <label className="inline-flex items-center gap-1 rounded-lg border border-spectral/40 bg-spectral/15 px-2.5 py-1.5 font-mono text-[11px] text-spectral cursor-pointer">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{locale === "vi" ? "Trái" : "Left"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void uploadToProject(f, "hero", (p) =>
                      onUpdateRig({ wallPosterLeft: p })
                    );
                  }
                }}
              />
            </label>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={rigConfig.wallPosterRight}
              onChange={(e) => onUpdateRig({ wallPosterRight: e.target.value })}
              placeholder="/images/hero/CoffeeCat.jpg"
              className="flex-1 rounded-lg bg-void/80 border border-white/15 px-2.5 py-1.5 font-mono text-[11px] text-white"
            />
            <label className="inline-flex items-center gap-1 rounded-lg border border-spectral/40 bg-spectral/15 px-2.5 py-1.5 font-mono text-[11px] text-spectral cursor-pointer">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{locale === "vi" ? "Phải" : "Right"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void uploadToProject(f, "hero", (p) =>
                      onUpdateRig({ wallPosterRight: p })
                    );
                  }
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Desktop Apps Visibility & Icon Upload */}
      <div className="space-y-2">
        <div className="font-mono text-[11px] text-muted uppercase">
          {locale === "vi" ? "Ứng dụng và biểu tượng" : "Apps & icons"}
        </div>
        <div className="space-y-1.5">
          {BUILTIN_APPS.map((app) => {
            const visible = !rigConfig.hiddenApps.includes(app.id);
            const ov = rigConfig.builtinApps?.[app.id];
            const displayLabel = ov?.label || app.label;
            return (
              <div
                key={app.id}
                className={`flex items-center justify-between gap-2 rounded-lg bg-void/60 px-2.5 py-1.5 border ${
                  editingAppId === app.id ? "border-spectral" : "border-white/10"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleAppVisibility(app.id)}
                  className="flex items-center gap-2 text-xs text-left cursor-pointer min-w-0"
                >
                  <span
                    className={`h-4 w-4 shrink-0 rounded flex items-center justify-center border ${
                      visible
                        ? "bg-resonance border-lavender text-white"
                        : "border-white/25"
                    }`}
                  >
                    {visible && <Check className="h-3 w-3" />}
                  </span>
                  <span className={`truncate ${visible ? "text-white" : "text-muted"}`}>
                    {displayLabel}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <label className="font-mono text-[10px] text-spectral hover:underline cursor-pointer">
                    {rigConfig.appIcons[app.id] ? (locale === "vi" ? "Đổi icon" : "Change icon") : "+ Icon"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          void uploadToProject(f, "icons", (p) =>
                            onUpdateRig({
                              appIcons: { ...rigConfig.appIcons, [app.id]: p },
                            })
                          );
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => startEditBuiltinApp(app)}
                    title={locale === "vi" ? "Chỉnh sửa ứng dụng mẫu" : "Edit built-in app"}
                    className="text-spectral hover:text-white cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {rigConfig.customApps.map((ca) => (
            <div
              key={ca.id}
              className={`flex items-center justify-between gap-2 rounded-lg bg-void/60 px-2.5 py-1.5 border ${
                editingAppId === ca.id ? "border-spectral" : "border-spectral/25"
              }`}
            >
              <label className="flex min-w-0 items-center gap-2 cursor-pointer text-xs text-white">
                <input type="checkbox" className="accent-[#7856c9] shrink-0 h-4 w-4"
                  checked={!rigConfig.hiddenApps.includes(ca.id)}
                  onChange={() => toggleAppVisibility(ca.id)} />
                <span className="truncate">{ca.label}</span>
              </label>
              <span className="ml-auto text-[10px] shrink-0 text-spectral">
                {targetLabels[ca.target ?? "main"]}{ca.launchMode === "external" && " ↗"}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => startEditApp(ca)}
                  title={locale === "vi" ? "Chỉnh sửa ứng dụng" : "Edit app"}
                  className="text-spectral hover:text-white cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateRig({
                      customApps: rigConfig.customApps.filter((x) => x.id !== ca.id),
                      hiddenApps: rigConfig.hiddenApps.filter((id) => id !== ca.id),
                    });
                    if (editingAppId === ca.id) resetAppForm();
                  }}
                  title={locale === "vi" ? "Xóa ứng dụng" : "Delete app"}
                  className="text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Music Playlist (Laptop) */}
      <div className="space-y-2.5">
        <div className="font-mono text-[11px] text-muted uppercase flex items-center gap-1.5">
          <Music className="h-3.5 w-3.5 text-pink-400" />
          <span>{locale === "vi" ? "Danh sách nhạc (Laptop)" : "Music Playlist (Laptop)"}</span>
        </div>

        {(rigConfig.musicPlaylist ?? []).length > 0 && (
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {(rigConfig.musicPlaylist ?? []).map((track, idx, arr) => (
              <div
                key={track.id}
                className={`flex items-center justify-between gap-2 rounded-lg bg-void/60 px-2.5 py-1.5 border ${
                  editingTrackId === track.id ? "border-pink-400" : "border-white/10"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[10px] text-muted w-4 text-center shrink-0">
                    {idx + 1}
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={track.cover}
                    alt={track.title}
                    className="h-7 w-7 rounded object-cover shrink-0 border border-white/15"
                  />
                  <div className="min-w-0">
                    <div className="text-xs text-white truncate">{track.title}</div>
                    <div className="font-mono text-[10px] text-muted truncate">{track.src}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => {
                      const next = [...arr];
                      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                      onUpdateRig({ musicPlaylist: next });
                    }}
                    title={locale === "vi" ? "Lên trên" : "Move up"}
                    className="text-spectral hover:text-white disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer p-0.5"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === arr.length - 1}
                    onClick={() => {
                      const next = [...arr];
                      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                      onUpdateRig({ musicPlaylist: next });
                    }}
                    title={locale === "vi" ? "Xuống dưới" : "Move down"}
                    className="text-spectral hover:text-white disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer p-0.5"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditTrack(track)}
                    title={locale === "vi" ? "Chỉnh sửa bài hát" : "Edit track"}
                    className="text-pink-300 hover:text-white cursor-pointer p-0.5"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateRig({
                        musicPlaylist: arr.filter((t) => t.id !== track.id),
                      });
                      if (editingTrackId === track.id) resetTrackForm();
                    }}
                    title={locale === "vi" ? "Xóa bài hát" : "Delete track"}
                    className="text-rose-400 hover:text-rose-300 cursor-pointer p-0.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmitTrack}
          className="space-y-2 rounded-xl bg-void/60 p-3 border border-white/10"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="font-mono text-[11px] text-pink-300 uppercase">
              {editingTrackId
                ? locale === "vi"
                  ? "✎ Chỉnh sửa bài hát"
                  : "✎ Edit Track"
                : locale === "vi"
                  ? "+ Thêm bài hát (MP3)"
                  : "+ Add Track (MP3)"}
            </div>
            {editingTrackId && (
              <button
                type="button"
                onClick={resetTrackForm}
                className="font-mono text-[10px] text-muted hover:text-white cursor-pointer"
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </button>
            )}
          </div>
          <input
            type="text"
            value={newTrackTitle}
            onChange={(e) => setNewTrackTitle(e.target.value)}
            placeholder={locale === "vi" ? "Tên bài hát *" : "Track title *"}
            required
            className="w-full rounded-lg bg-void/90 border border-white/15 px-2.5 py-1.5 text-xs text-white"
          />
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newTrackCover}
              onChange={(e) => setNewTrackCover(e.target.value)}
              placeholder={locale === "vi" ? "Ảnh bìa (/images/music/...)" : "Cover image URL"}
              className="flex-1 rounded-lg bg-void/90 border border-white/15 px-2.5 py-1.5 font-mono text-[11px] text-white"
            />
            <label className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-void/90 px-2 py-1.5 font-mono text-[10px] text-spectral cursor-pointer shrink-0">
              <ImagePlus className="h-3 w-3" />
              <span>{locale === "vi" ? "Ảnh" : "Cover"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void uploadToProject(f, "music", (p) => setNewTrackCover(p));
                  }
                }}
              />
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newTrackSrc}
              onChange={(e) => setNewTrackSrc(e.target.value)}
              placeholder={locale === "vi" ? "File MP3 (/audio/...) *" : "MP3 URL (/audio/...) *"}
              required
              className="flex-1 rounded-lg bg-void/90 border border-white/15 px-2.5 py-1.5 font-mono text-[11px] text-white"
            />
            <label className="inline-flex items-center gap-1 rounded-lg border border-pink-400/40 bg-pink-500/15 px-2 py-1.5 font-mono text-[10px] text-pink-300 cursor-pointer shrink-0">
              <Music className="h-3 w-3" />
              <span>MP3</span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void uploadToProject(f, "audio", (p) => setNewTrackSrc(p));
                  }
                }}
              />
            </label>
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-pink-500/20 border border-pink-400/40 py-1.5 font-mono text-xs text-pink-200 hover:bg-pink-500/30 cursor-pointer"
          >
            {editingTrackId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>
              {editingTrackId
                ? locale === "vi"
                  ? "Lưu bài hát"
                  : "Save Track"
                : locale === "vi"
                  ? "Thêm vào Playlist"
                  : "Add to Playlist"}
            </span>
          </button>
        </form>
      </div>

      {/* Add / Edit App Form */}
      <form
        ref={appFormRef}
        onSubmit={handleSubmitCustomApp}
        className="space-y-2 rounded-xl bg-void/60 p-3 border border-white/10"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="font-mono text-[11px] text-spectral uppercase">
            {editingAppId
              ? locale === "vi"
                ? "✎ Chỉnh sửa ứng dụng"
                : "✎ Edit App"
              : locale === "vi"
                ? "+ Thêm ứng dụng mới"
                : "+ Add New App"}
          </div>
          {editingAppId && (
            <div className="flex items-center gap-2">
              {editingBuiltin &&
                rigConfig.builtinApps?.[editingAppId] && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...(rigConfig.builtinApps ?? {}) };
                      delete next[editingAppId];
                      onUpdateRig({ builtinApps: next });
                      resetAppForm();
                    }}
                    title={locale === "vi" ? "Khôi phục mặc định" : "Reset to default"}
                    className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{locale === "vi" ? "Mặc định" : "Default"}</span>
                  </button>
                )}
              <button
                type="button"
                onClick={resetAppForm}
                className="font-mono text-[10px] text-muted hover:text-white cursor-pointer"
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </button>
            </div>
          )}
        </div>
        <input
          type="text"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder={locale === "vi" ? "Tên ứng dụng *" : "App name *"}
          required
          className="w-full rounded-lg bg-void/90 border border-white/15 px-2.5 py-1.5 text-xs text-white"
        />
        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="text"
            value={newEngine}
            onChange={(e) => setNewEngine(e.target.value)}
            placeholder="Engine / Tag"
            className="rounded-lg bg-void/90 border border-white/15 px-2.5 py-1.5 text-xs text-white"
          />
          <label className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-void/90 px-2 py-1.5 font-mono text-[10px] text-spectral cursor-pointer truncate">
            <ImagePlus className="h-3 w-3 shrink-0" />
            <span className="truncate">
              {newIconPath ? "Icon OK" : "Upload Icon"}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  void uploadToProject(f, "icons", (p) => setNewIconPath(p));
                }
              }}
            />
          </label>
        </div>
        {!editingBuiltin && (
          <div className="grid grid-cols-2 gap-2 text-xs text-light">
            <label>{locale === "vi" ? "Thiết bị" : "Device"}
              <select className="mt-1 w-full rounded-lg bg-void p-2 border border-white/15"
                value={target} onChange={(e) => setTarget(e.target.value as typeof target)}>
                {Object.entries(targetLabels).map(([id, label]) => (
                  <option value={id} key={id}>{label}</option>
                ))}
              </select>
            </label>
            <label>{locale === "vi" ? "Cách mở" : "Open in"}
              <select className="mt-1 w-full rounded-lg bg-void p-2 border border-white/15"
                value={launchMode} onChange={(e) => setLaunchMode(e.target.value as typeof launchMode)}>
                <option value="embedded">IKKUN.OS</option>
                <option value="external">{locale === "vi" ? "Tab mới ↗" : "New tab ↗"}</option>
              </select>
            </label>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <input
            type={!editingBuiltin && launchMode === "external" ? "url" : "text"}
            required={!editingBuiltin && launchMode === "external"}
            pattern={!editingBuiltin && launchMode === "external" ? "https?://.+" : undefined}
            title={
              !editingBuiltin && launchMode === "external"
                ? "https://…"
                : "https://user.itch.io/game, <iframe>, or /games/slug/index.html"
            }
            value={newPlayUrl}
            onChange={(e) => {
              const val = e.target.value;
              setNewPlayUrl(val.includes("<iframe") ? normalizePlayUrlInput(val) : val);
            }}
            placeholder={
              !editingBuiltin && launchMode === "external"
                ? "Web URL * (https://...)"
                : locale === "vi"
                  ? "Link itch.io, mã <iframe> hoặc /games/..."
                  : "itch.io URL, <iframe>, or /games/..."
            }
            className="flex-1 min-w-0 rounded-lg bg-void/90 border border-white/15 px-2.5 py-1.5 text-xs text-white"
          />
          {(editingBuiltin || launchMode === "embedded") && (
            <label
              title={
                locale === "vi"
                  ? "Tải lên file .zip bản build WebGL (tự giải nén vào public/games/)"
                  : "Upload WebGL build .zip (extracts to public/games/)"
              }
              className="inline-flex items-center gap-1 rounded-lg border border-spectral/40 bg-spectral/10 hover:bg-spectral/20 px-2 py-1.5 font-mono text-[10px] text-spectral cursor-pointer shrink-0"
            >
              <FolderArchive className="h-3 w-3 shrink-0" />
              <span>{webglUploading ? "..." : "WebGL .zip"}</span>
              <input
                type="file"
                accept=".zip,application/zip"
                disabled={webglUploading}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void uploadWebglZip(f);
                }}
              />
            </label>
          )}
        </div>
        {webglMsg && (
          <div className="font-mono text-[10px] text-spectral/90 px-1 break-all">
            {webglMsg}
          </div>
        )}
        <input
          type="url"
          value={newRepoUrl}
          pattern="https?://.+"
          onChange={(e) => setNewRepoUrl(e.target.value)}
          placeholder="GitHub Repo URL"
          className="w-full rounded-lg bg-void/90 border border-white/15 px-2.5 py-1.5 text-xs text-white"
        />
        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 py-1.5 font-mono text-xs text-white cursor-pointer"
        >
          {editingAppId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>
            {editingAppId
              ? locale === "vi"
                ? "Lưu ứng dụng"
                : "Save App"
              : locale === "vi"
                ? "Thêm lên màn hình"
                : "Add to Desktop"}
          </span>
        </button>
      </form>

      {/* Auto Push Toggle + Save to workspace-config.json */}
      <label className="flex items-center gap-2 text-xs text-light cursor-pointer select-none">
        <input
          type="checkbox"
          checked={autoPush}
          onChange={(e) => setAutoPush(e.target.checked)}
          className="accent-[#7856c9] h-4 w-4 rounded cursor-pointer"
        />
        <span>
          {locale === "vi"
            ? "Tự động git push lên GitHub → Vercel"
            : "Auto git push to GitHub → Vercel"}
        </span>
      </label>

      <button
        type="button"
        disabled={saving}
        onClick={handleSaveToProject}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-resonance hover:bg-resonance/90 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-white shadow-lg cursor-pointer disabled:opacity-50"
      >
        <Save className="h-4 w-4" />
        <span>
          {saving
            ? autoPush
              ? locale === "vi"
                ? "Đang lưu & đẩy lên..."
                : "Saving & Pushing..."
              : "Saving..."
            : autoPush
              ? locale === "vi"
                ? "Lưu & Đẩy lên Production"
                : "Save & Push to Production"
              : locale === "vi"
                ? "Lưu vào Project"
                : "Save to Project"}
        </span>
      </button>

      {saveMsg && (
        <div className="rounded-lg bg-emerald-500/15 border border-emerald-400/30 px-3 py-2 text-[11px] text-emerald-300">
          {saveMsg}
        </div>
      )}
    </div>
  );
}
