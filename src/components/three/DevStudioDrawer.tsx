"use client";

import { useState } from "react";
import { Check, ImagePlus, Plus, Save, Trash2, X } from "lucide-react";
import {
  type CustomAppConfig,
  type RigConfig,
  type WorkspaceConfig,
} from "@/components/three/rigConfig";

const BUILTIN_APPS: { id: string; label: string }[] = [
  { id: "about", label: "About Me" },
  { id: "game-dash", label: "UsagiMon Dash" },
  { id: "game-platformer", label: "Platformer 2D" },
  { id: "game-usagimon", label: "UsagiMon RPG" },
  { id: "game-mikupix", label: "MikuPix Studio" },
];

interface DevStudioDrawerProps {
  locale: "en" | "vi";
  rigConfig: RigConfig;
  onUpdateRig: (patch: Partial<RigConfig>) => void;
  onClose: () => void;
}

export function DevStudioDrawer({
  locale,
  rigConfig,
  onUpdateRig,
  onClose,
}: DevStudioDrawerProps) {
  const [saving, setSaving] = useState(false);
  const [autoPush, setAutoPush] = useState(true);
  const [saveMsg, setSaveMsg] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newEngine, setNewEngine] = useState("");
  const [newPlayUrl, setNewPlayUrl] = useState("");
  const [newRepoUrl, setNewRepoUrl] = useState("");
  const [newIconPath, setNewIconPath] = useState("");

  const uploadToProject = async (
    file: File,
    folder: "screen" | "icons" | "hero",
    onUploaded: (publicPath: string) => void
  ) => {
    const reader = new FileReader();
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
        }
      } catch (err) {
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
      mainWallpaper: rigConfig.mainWallpaper,
      laptopWallpaper: rigConfig.laptopWallpaper,
      wallPosterLeft: rigConfig.wallPosterLeft,
      wallPosterRight: rigConfig.wallPosterRight,
      hiddenApps: rigConfig.hiddenApps,
      appIcons: rigConfig.appIcons,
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

  const handleAddCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    const id = `app-${Date.now()}`;
    const nextApp: CustomAppConfig = {
      id,
      label: newLabel.trim(),
      windowTitle: `${newLabel.trim()} — ${newEngine.trim() || "App"}`,
      engine: newEngine.trim() || "Web App",
      icon: newIconPath.trim() || "",
      playUrl: newPlayUrl.trim() || undefined,
      repoUrl: newRepoUrl.trim() || "",
      gradient: "from-[#7856c9] to-[#7dd3fc]",
    };
    onUpdateRig({ customApps: [...rigConfig.customApps, nextApp] });
    setNewLabel("");
    setNewEngine("");
    setNewPlayUrl("");
    setNewRepoUrl("");
    setNewIconPath("");
  };

  return (
    <div className="fixed top-20 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-96 max-h-[78vh] overflow-y-auto rounded-2xl glass-panel-elevated p-5 space-y-4 shadow-2xl border border-lavender/35">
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

      {/* Wallpapers */}
      <div className="space-y-2.5">
        <div className="font-mono text-[11px] text-muted uppercase">
          {locale === "vi" ? "Ảnh nền màn hình" : "Screen Wallpapers"}
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={rigConfig.mainWallpaper}
              onChange={(e) => onUpdateRig({ mainWallpaper: e.target.value })}
              placeholder="/images/screen/main_screen.jpg"
              className="flex-1 rounded-lg bg-void/80 border border-white/15 px-2.5 py-1.5 font-mono text-[11px] text-white"
            />
            <label className="inline-flex items-center gap-1 rounded-lg border border-spectral/40 bg-spectral/15 px-2.5 py-1.5 font-mono text-[11px] text-spectral cursor-pointer">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Main</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void uploadToProject(f, "screen", (p) =>
                      onUpdateRig({ mainWallpaper: p })
                    );
                  }
                }}
              />
            </label>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={rigConfig.laptopWallpaper}
              onChange={(e) => onUpdateRig({ laptopWallpaper: e.target.value })}
              placeholder="/images/screen/laptop_screen.jpg"
              className="flex-1 rounded-lg bg-void/80 border border-white/15 px-2.5 py-1.5 font-mono text-[11px] text-white"
            />
            <label className="inline-flex items-center gap-1 rounded-lg border border-spectral/40 bg-spectral/15 px-2.5 py-1.5 font-mono text-[11px] text-spectral cursor-pointer">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Laptop</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void uploadToProject(f, "screen", (p) =>
                      onUpdateRig({ laptopWallpaper: p })
                    );
                  }
                }}
              />
            </label>
          </div>
        </div>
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
              placeholder="/images/hero/pic2.jpg"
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
              placeholder="/images/hero/pic1.jpg"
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
          {locale === "vi" ? "Ứng dụng & Icon màn hình chính" : "Main Screen Apps & Icons"}
        </div>
        <div className="space-y-1.5">
          {BUILTIN_APPS.map((app) => {
            const visible = !rigConfig.hiddenApps.includes(app.id);
            return (
              <div
                key={app.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-void/60 px-2.5 py-1.5 border border-white/10"
              >
                <button
                  type="button"
                  onClick={() => toggleAppVisibility(app.id)}
                  className="flex items-center gap-2 text-xs text-left cursor-pointer"
                >
                  <span
                    className={`h-4 w-4 rounded flex items-center justify-center border ${
                      visible
                        ? "bg-resonance border-lavender text-white"
                        : "border-white/25"
                    }`}
                  >
                    {visible && <Check className="h-3 w-3" />}
                  </span>
                  <span className={visible ? "text-white" : "text-muted"}>
                    {app.label}
                  </span>
                </button>
                <label className="font-mono text-[10px] text-spectral hover:underline cursor-pointer">
                  {rigConfig.appIcons[app.id] ? "Đổi icon" : "+ Icon"}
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
              </div>
            );
          })}

          {rigConfig.customApps.map((ca) => (
            <div
              key={ca.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-void/60 px-2.5 py-1.5 border border-spectral/25"
            >
              <span className="text-xs text-white truncate">{ca.label}</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateRig({
                    customApps: rigConfig.customApps.filter((x) => x.id !== ca.id),
                  })
                }
                className="text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Add New App Form */}
      <form
        onSubmit={handleAddCustomApp}
        className="space-y-2 rounded-xl bg-void/60 p-3 border border-white/10"
      >
        <div className="font-mono text-[11px] text-spectral uppercase">
          {locale === "vi" ? "+ Thêm ứng dụng mới" : "+ Add New App"}
        </div>
        <input
          type="text"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="Tên ứng dụng *"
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
        <input
          type="url"
          value={newPlayUrl}
          onChange={(e) => setNewPlayUrl(e.target.value)}
          placeholder="Play / Embed URL (https://...)"
          className="w-full rounded-lg bg-void/90 border border-white/15 px-2.5 py-1.5 text-xs text-white"
        />
        <input
          type="url"
          value={newRepoUrl}
          onChange={(e) => setNewRepoUrl(e.target.value)}
          placeholder="GitHub Repo URL"
          className="w-full rounded-lg bg-void/90 border border-white/15 px-2.5 py-1.5 text-xs text-white"
        />
        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 py-1.5 font-mono text-xs text-white cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{locale === "vi" ? "Thêm lên màn hình" : "Add to Desktop"}</span>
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
