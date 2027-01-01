"use client";

import { useRef, useState } from "react";
import { CircleHelp, Globe, Play, Volume2, VolumeX, X } from "lucide-react";
import styles from "./TetWelcome.module.css";

interface TetWelcomeProps {
  locale: "vi" | "en";
  progress: number;
  latestLog: string;
  readyToStart: boolean;
  visible: boolean;
  onStart: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
}

function BlossomBranch({ className }: { className: string }) {
  const blossoms: [number, number, number][] = [
    [68, 72, 10],
    [118, 46, 8],
    [146, 92, 11],
    [194, 58, 9],
    [244, 74, 8],
    [282, 34, 7],
    [98, 128, 8],
    [176, 118, 7],
  ];
  return (
    <svg className={className} viewBox="0 0 320 165" fill="none" aria-hidden="true">
      <path
        d="M-8 10 C42 48, 98 68, 166 78 C218 85, 258 64, 304 34"
        stroke="#3b1210"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M84 62 C110 42, 146 36, 188 54"
        stroke="#4a1714"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M126 72 C118 98, 106 116, 92 134"
        stroke="#4a1714"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M168 78 C178 96, 182 108, 178 124"
        stroke="#4a1714"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {blossoms.map(([cx, cy, r], idx) => (
        <g key={idx} transform={`translate(${cx} ${cy})`}>
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy={-r * 0.72}
              rx={r * 0.56}
              ry={r * 0.74}
              fill={idx % 2 === 0 ? "#ffb3c7" : "#ffe4ec"}
              transform={`rotate(${deg})`}
            />
          ))}
          <circle r={r * 0.34} fill="#facc15" />
        </g>
      ))}
    </svg>
  );
}

function RedLantern() {
  return (
    <svg className={styles.lanternSvg} viewBox="0 0 80 156" fill="none" aria-hidden="true">
      <line x1="40" y1="0" x2="40" y2="28" stroke="#facc15" strokeWidth="2.5" />
      <rect x="26" y="26" width="28" height="8" rx="3" fill="#facc15" />
      <ellipse cx="40" cy="68" rx="30" ry="34" fill="url(#tetLanternGrad)" />
      <path d="M40 34 C22 46, 22 90, 40 102" stroke="#fde047" strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M40 34 C58 46, 58 90, 40 102" stroke="#fde047" strokeOpacity="0.35" strokeWidth="1.5" />
      <line x1="40" y1="34" x2="40" y2="102" stroke="#fde047" strokeOpacity="0.3" strokeWidth="1.5" />
      <rect x="26" y="100" width="28" height="8" rx="3" fill="#facc15" />
      <circle cx="40" cy="116" r="5" fill="#fde047" />
      <path d="M36 121 L32 152 M40 121 L40 155 M44 121 L48 152" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
      <defs>
        <radialGradient id="tetLanternGrad" cx="46%" cy="46%" r="58%">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="48%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export function TetWelcome({
  locale,
  progress,
  latestLog,
  readyToStart,
  visible,
  onStart,
  soundOn,
  onToggleSound,
}: TetWelcomeProps) {
  const help = useRef<HTMLDialogElement>(null);
  const [closed, setClosed] = useState(false);
  const vi = locale === "vi";
  const audioLabel = soundOn
    ? vi ? "Tắt âm thanh" : "Mute audio"
    : vi ? "Bật âm thanh" : "Enable audio";
  const instructions = vi ? "Hướng dẫn" : "How to explore";
  const displayPct = readyToStart ? 100 : Math.min(99, Math.max(0, progress));

  if (closed) return null;

  return (
    <div
      className={styles.scene}
      inert={!visible}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && !visible) setClosed(true);
      }}
    >
      <div className={styles.pattern} aria-hidden="true" />
      <div className={styles.frame} aria-hidden="true">
        <span className={`${styles.corner} ${styles.cornerTL}`} />
        <span className={`${styles.corner} ${styles.cornerTR}`} />
        <span className={`${styles.corner} ${styles.cornerBL}`} />
        <span className={`${styles.corner} ${styles.cornerBR}`} />
      </div>

      <div className={styles.decor} aria-hidden="true">
        <BlossomBranch className={styles.branchLeft} />
        <BlossomBranch className={styles.branchRight} />
        <div className={`${styles.lanternWrap} ${styles.lanternLeft}`}>
          <RedLantern />
        </div>
        <div className={`${styles.lanternWrap} ${styles.lanternRight}`}>
          <RedLantern />
        </div>
      </div>

      <header className={styles.header}>
        <div className={styles.brand}>
          <span>IKKUN<span className={styles.brandAccent}>.EXE</span></span>
        </div>
        <nav className={styles.nav}>
          <a
            href={vi ? "/en/3d" : "/vi/3d"}
            className={styles.langBtn}
            aria-label={vi ? "Switch to English" : "Chuyển sang tiếng Việt"}
          >
            <Globe size={16} />
            <span>{vi ? "EN" : "VI"}</span>
          </a>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onToggleSound}
            aria-label={audioLabel}
            title={audioLabel}
          >
            {soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={instructions}
            title={instructions}
            onClick={() => help.current?.showModal()}
          >
            <CircleHelp size={17} />
          </button>
        </nav>
      </header>

      <main className={styles.main}>
        <div className={styles.seal}>
          <span>✦</span>
          <span>{vi ? "XUÂN ĐINH MÙI · 2027" : "YEAR OF THE FIRE GOAT · 2027"}</span>
          <span>✦</span>
        </div>

        <h1 className={styles.title}>
          {vi ? "Chúc Mừng Năm Mới" : "Happy Lunar New Year"}
        </h1>

        <p className={styles.blessing}>
          {vi
            ? "An khang thịnh vượng · Vạn sự như ý"
            : "Wishing you warmth, peace & prosperity"}
        </p>

        <div className={styles.divider} aria-hidden="true" />

        <div className={styles.action}>
          {readyToStart ? (
            <button type="button" className={styles.enterBtn} onClick={onStart}>
              <Play size={18} fill="currentColor" aria-hidden="true" />
              <span>{vi ? "Vào phòng 3D" : "Enter Workspace"}</span>
            </button>
          ) : (
            <div role="status" className={styles.loaderBox}>
              <div className={styles.loaderMeta}>
                <span>{vi ? "Đang chuẩn bị phòng 3D" : "Preparing 3D workspace"}</span>
                <span>{displayPct}%</span>
              </div>
              <div className={styles.loaderTrack}>
                <div className={styles.loaderFill} style={{ width: `${displayPct}%` }} />
              </div>
              <div className={styles.loaderLog}>
                {latestLog || (vi ? "Đang tải mô hình & không gian Tết..." : "Loading models & festive scene...")}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className={styles.footer}>
        <span>
          {vi
            ? "ENTER: vào phòng · WASD / Kéo: di chuyển · ESC: thoát"
            : "ENTER: launch · WASD / Drag: move · ESC: exit"}
        </span>
        <span>IKKUN.EXE · TẾT 2027</span>
      </footer>

      <dialog ref={help} className={styles.help} aria-label={instructions}>
        <button
          type="button"
          className={styles.helpClose}
          aria-label={vi ? "Đóng" : "Close"}
          onClick={() => help.current?.close()}
        >
          <X size={16} />
        </button>
        <h2>{instructions}</h2>
        <p>
          {vi
            ? "Khi phòng tải xong, nhấn Enter hoặc chọn Vào phòng 3D. Kéo để nhìn quanh, dùng WASD hoặc joystick để di chuyển, chọn màn hình để mở IKKUN.OS và nhấn Esc để quay lại."
            : "Once loaded, press Enter or choose Enter Workspace. Drag to look around, use WASD or the joystick to move, click a screen to open IKKUN.OS, and press Esc to exit."}
        </p>
        <h3>{vi ? "Cấu hình khuyến nghị" : "Recommended specs"}</h3>
        <p>Chrome / Edge · WebGL2 · Intel Core i5 / Ryzen 5+ · 8 GB RAM · 1280 × 720+</p>
      </dialog>
    </div>
  );
}
