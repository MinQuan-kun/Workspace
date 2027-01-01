"use client";

import { useEffect } from "react";
import { NewYearWelcome } from "./NewYearWelcome";
import { TetWelcome } from "./TetWelcome";

interface Loading3DScreenProps {
  progress: number;
  logs: string[];
  readyToStart: boolean;
  visible: boolean;
  locale: "en" | "vi";
  onStart: () => void;
  newYearEvent: boolean;
  tetEvent: boolean;
  soundOn: boolean;
  onToggleSound: () => void;
}

export function Loading3DScreen({
  progress,
  logs,
  readyToStart,
  visible,
  locale,
  onStart,
  newYearEvent,
  tetEvent,
  soundOn,
  onToggleSound,
}: Loading3DScreenProps) {
  useEffect(() => {
    if (!visible || !readyToStart) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("button, a, dialog")) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, readyToStart, onStart]);

  const pct = Math.min(100, Math.max(0, Math.round(progress)));
  if (tetEvent) {
    return (
      <TetWelcome
        locale={locale}
        progress={pct}
        latestLog={logs[logs.length - 1] ?? ""}
        readyToStart={readyToStart}
        visible={visible}
        onStart={onStart}
        soundOn={soundOn}
        onToggleSound={onToggleSound}
      />
    );
  }
  if (newYearEvent) {
    return <NewYearWelcome {...{ locale, readyToStart, visible, onStart, soundOn, onToggleSound }} progress={pct} />;
  }
  const blocks = 20;
  const filled = Math.round((pct / 100) * blocks);
  const progressBar = `${"█".repeat(filled)}${"░".repeat(
    Math.max(0, blocks - filled)
  )}`;

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#05060b] text-[#e2e8f0] font-mono flex flex-col justify-between p-5 sm:p-10 transition-opacity duration-500 select-none ${visible
        ? "opacity-100 pointer-events-auto"
        : "opacity-0 pointer-events-none"
        }`}
    >
      {/* Full-Screen CLI Command Execution Output (cleared once readyToStart) */}
      {!readyToStart ? (
        <div className="space-y-4 text-[11px] sm:text-sm leading-relaxed max-w-3xl">
          <div className="text-[#94a3b8]">
            <span className="text-emerald-400">ikkun@resonance</span>:
            <span className="text-[#7dd3fc]">~/ikkun-3d</span>$ ./launch-workspace.sh --pbr --assets=all
          </div>

          <div className="space-y-1 text-[#cbd5e1]">
            <div>[sys] initializing WebGL2 + RoomEnvironment PBR...</div>
            <div>[sys] mounting IKKUN.OS virtual desktop layer...</div>
          </div>

          <div className="space-y-1 pt-1">
            <div className="text-[#7dd3fc] font-semibold">
              {`[sync] fetching 3d models & textures [${progressBar}] ${pct}%`}
            </div>

            <div className="pl-2 sm:pl-4 space-y-0.5 text-[11px] sm:text-[13px] text-[#94a3b8] max-h-52 overflow-hidden">
              {logs.map((line, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-4 max-w-lg"
                >
                  <span className="truncate text-[#d8c9ff]">$ {line}</span>
                  <span className="shrink-0 text-emerald-400">[ok]</span>
                </div>
              ))}
              <div className="flex items-center gap-1.5 text-[#7dd3fc]">
                <span>$ awaiting stream</span>
                <span className="inline-block w-2 h-3.5 bg-[#7dd3fc] animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Centered Ready Prompt after terminal logs are cleared */
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md border border-[#7dd3fc]/60 bg-[#080910] px-6 py-6 sm:px-8 sm:py-7 space-y-5 shadow-[0_0_40px_rgba(125,211,252,0.12)]">
            <div className="space-y-1.5 text-xs sm:text-sm text-center">
              <div className="text-[#7dd3fc] tracking-wider uppercase font-semibold">
                IKKUN.EXE // WORKSPACE_READY
              </div>
              <div className="text-[#e2e8f0] flex items-center justify-center gap-1.5">
                <span>
                  {locale === "vi"
                    ? "Khởi tạo hoàn tất"
                    : "All systems ready"}
                </span>
                <span className="inline-block w-2 h-4 bg-[#a78bfa] animate-pulse" />
              </div>
            </div>

            <div className="rounded border border-white/10 bg-[#0c0e18] p-3 text-[11px] space-y-1.5 text-left">
              <div className="text-[#a78bfa] font-semibold uppercase tracking-wider text-[10px]">
                {locale === "vi" ? "Cấu hình khuyến nghị" : "Recommended Specs"}
              </div>
              <div className="grid grid-cols-1 gap-1 text-[#cbd5e1]">
                <div>
                  <span className="text-[#7dd3fc]">GPU / WebGL:</span>{" "}
                  {locale === "vi"
                    ? "Chrome / Edge (WebGL2 + Tăng tốc phần cứng)"
                    : "Chrome / Edge (WebGL2 + Hardware Acceleration)"}
                </div>
                <div>
                  <span className="text-[#7dd3fc]">CPU / RAM:</span>{" "}
                  Intel Core i5 / Ryzen 5+ · 8 GB RAM+
                </div>
                <div>
                  <span className="text-[#7dd3fc]">
                    {locale === "vi" ? "Màn hình:" : "Display:"}
                  </span>{" "}
                  {locale === "vi"
                    ? "1280×720+ (Khuyên dùng PC/Laptop để trải nghiệm 3D)"
                    : "1280×720+ (Desktop recommended for full 3D)"}
                </div>
              </div>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={onStart}
                className="w-full sm:w-auto border border-[#a78bfa] bg-[#7856c9]/25 hover:bg-[#7856c9] text-white px-7 py-2.5 text-xs sm:text-sm font-bold tracking-widest uppercase transition-colors cursor-pointer"
              >
                {locale === "vi" ? "[ VÀO PHÒNG 3D ]" : "[ ENTER WORKSPACE ]"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom CLI Hints */}
      <div className="text-[11px] sm:text-xs text-[#64748b] flex flex-wrap items-center justify-between gap-2">
        <span>
          {locale === "vi"
            ? "ENTER: vào phòng · WASD / Kéo: di chuyển · ESC: thoát"
            : "ENTER: launch · WASD / Drag: move · ESC: exit"}
        </span>
        <span>IKKUN.EXE v3.0</span>
      </div>
    </div>
  );
}
