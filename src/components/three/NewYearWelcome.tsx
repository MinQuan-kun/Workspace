import { useEffect, useRef, useState, type MouseEvent } from "react";
import { CircleHelp, Globe, Volume2, VolumeX, X } from "lucide-react";
import { countdown, midnight } from "./newYear";
import styles from "./NewYearWelcome.module.css";

interface WelcomeProps {
  locale: "vi" | "en";
  progress: number;
  readyToStart: boolean;
  visible: boolean;
  onStart: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
}

function Countdown({ locale }: Pick<WelcomeProps, "locale">) {
  const [now, setNow] = useState<number>();
  useEffect(() => {
    const update = () => setNow(Date.now());
    const interval = window.setInterval(update, 1000);
    const initial = window.setTimeout(update, 0);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(initial);
    };
  }, []);
  if (now && now >= midnight) {
    return <p className={styles.wish}>{locale === "vi" ? "Chúc bạn một năm bình an và rực rỡ!" : "Wishing you a bright and peaceful year!"}</p>;
  }
  return (
    <div role="timer" className={styles.timer} aria-label={locale === "vi" ? "Đếm ngược đến giao thừa" : "Countdown to midnight"}>
      {countdown(now ?? midnight, locale).map(({ val, lbl }) => (
        <span key={lbl}><strong>{now ? val : "--"}</strong>{lbl}</span>
      ))}
    </div>
  );
}

const colors = ["rose", "gold", "blue", "lilac"];
function launchFirework(event: MouseEvent<HTMLDivElement>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const sky = event.currentTarget;
  const burst = document.createElement("i");
  burst.className = styles.burst;
  burst.style.left = event.clientX + "px";
  burst.style.top = event.clientY + "px";
  burst.style.backgroundImage = 'url(/images/new-year/' + colors[Math.floor(Math.random() * colors.length)] + '.png)';
  if (sky.childElementCount >= 5) sky.firstElementChild?.remove();
  sky.append(burst);
  burst.addEventListener("animationend", () => burst.remove(), { once: true });
}

export function NewYearWelcome({ locale, progress, readyToStart, visible, onStart, soundOn, onToggleSound }: WelcomeProps) {
  const help = useRef<HTMLDialogElement>(null);
  const vi = locale === "vi";
  const instructions = vi ? "Hướng dẫn" : "How to explore";
  const audioLabel = soundOn ? (vi ? "Tắt âm thanh" : "Mute audio") : (vi ? "Bật âm thanh" : "Enable audio");
  const [closed, setClosed] = useState(false);
  if (closed) return null;

  return (
    <div className={styles.scene} inert={!visible} onTransitionEnd={(e) => {
      if (e.target === e.currentTarget && !visible) setClosed(true);
    }}>
      <div className={styles.art} aria-hidden="true">
        <div className={styles.fireworks}><i /><i /><i /><i /></div>
        <div className={styles.city} />
        <div className={styles.lanterns}><i /><i /><i /><i /><i /><i /></div>
        <div className={styles.rail}><div className={styles.cat} /></div>
        <div className={styles.sky} onClick={launchFirework} />
      </div>
      <header className={styles.header}>
        <div className={styles.brand}>
          <svg width="36" height="30" viewBox="0 0 18 15" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M1 1h2v1h2v2h8V2h2V1h2v5h1v6h-2v2H2v-2H0V6h1zM4 7v3h2V7zm8 0v3h2V7zm-5 3v1h1v1h2v-1h1v-1z" />
            <path fill="#ff999d" d="M2 10h2v1H2zm12 0h2v1h-2z" />
          </svg>
          <span>IKKUN<span>.EXE</span></span>
        </div>
        <nav>
          <a href={vi ? "/en/3d" : "/vi/3d"} aria-label={vi ? "Switch to English" : "Chuyển sang tiếng Việt"}><Globe />{vi ? "EN" : "VI"}</a>
          <button type="button" onClick={onToggleSound} aria-label={audioLabel} title={audioLabel}>{soundOn ? <Volume2 /> : <VolumeX />}</button>
          <button type="button" aria-label={instructions} title={instructions} onClick={() => help.current?.showModal()}><CircleHelp /></button>
        </nav>
      </header>
      <main className={styles.center}>
        <h1><span>{vi ? "Chúc mừng năm mới" : "Happy New Year"}</span><span className={styles.year}>2027</span></h1>
        {visible && <Countdown locale={locale} />}
        <div className={styles.action}>
          {readyToStart ? (
            <button type="button" className={styles.enter} onClick={onStart}>
              <svg width="15" height="18" viewBox="0 0 5 6" fill="currentColor" aria-hidden="true"><path d="M0 0h1v1h2v1h2v2H3v1H1v1H0z" /></svg>
              {vi ? "Vào phòng 3D" : "Enter workspace"}
            </button>
          ) : (
            <div role="status" className={styles.progress}>
              {vi ? "Đang tải phòng 3D" : "Loading workspace"} {Math.min(progress, 99)}%
              <div><div style={{ width: progress + "%" }} /></div>
            </div>
          )}
        </div>
      </main>
      <dialog ref={help} className={styles.help} aria-label={instructions}>
        <button type="button" aria-label={vi ? "Đóng" : "Close"} onClick={() => help.current?.close()}><X /></button>
        <h2>{instructions}</h2>
        <p>{vi ? "Chạm vào bầu trời để bắn pháo hoa. Khi phòng tải xong, nhấn Enter hoặc chọn Vào phòng 3D." : "Tap the sky to launch fireworks. Once loaded, press Enter or choose Enter workspace."}</p>
        <p>{vi ? "Kéo để nhìn quanh, dùng WASD hoặc cần điều khiển để di chuyển. Chọn màn hình để khám phá portfolio, nhấn Esc để quay lại." : "Drag to look around and use WASD or the joystick to move. Select a screen to explore the portfolio. Press Esc to return."}</p>
        <h3>{vi ? "Cấu hình khuyến nghị" : "Recommended specs"}</h3>
        <p>Chrome / Edge · WebGL2 · Intel Core i5 / Ryzen 5+ · 8 GB RAM · 1280 × 720+</p>
      </dialog>
    </div>
  );
}
