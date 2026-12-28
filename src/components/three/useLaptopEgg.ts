import { useEffect, useState } from "react";
import { IS_DEV_MODE, type LaptopEgg } from "./rigConfig";

export type Preview = "auto" | "normal" | "secret";
const minute = 60_000;
const dayMinutes = 1440;

// One repeatable random window per UTC+7 day, shared across visitors.
export function dailyWindow(now: number, minutes: number) {
  const local = Math.floor(now / minute) + 7 * 60;
  const day = Math.floor(local / dayMinutes);
  const fraction = Math.sin(day * 12.9898) * 43758.5453;
  const start = Math.floor(
    (fraction - Math.floor(fraction)) * (dayMinutes - minutes + 1),
  );
  const end = start + minutes;
  const current = local % dayMinutes;
  return { start, end, active: current >= start && current < end };
}

function visitRoll() {
  const key = "ikkun.laptop.roll.v1";
  const roll = Math.random();
  try {
    const saved = sessionStorage.getItem(key);
    if (saved !== null && +saved >= 0 && +saved < 1) return +saved;
    sessionStorage.setItem(key, String(roll));
  } catch {
    /* Storage may be unavailable in a private tab. */
  }
  return roll;
}

export function useLaptopEgg(config: LaptopEgg, devOpen: boolean) {
  const [visit, setVisit] = useState<{ roll: number; now: number } | null>(
    null,
  );
  const [preview, setPreview] = useState<Preview>("auto");
  useEffect(() => {
    const roll = visitRoll();
    let timer: number;
    function sync() {
      window.clearTimeout(timer);
      const now = Date.now();
      setVisit({ roll, now });
      timer = window.setTimeout(sync, minute - (now % minute));
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  const slot = visit && dailyWindow(visit.now, config.minutes);
  const scheduled = Boolean(
    visit &&
    config.enabled &&
    ((config.trigger !== "time" && visit.roll * 100 < config.probability) ||
      (config.trigger !== "visit" && slot?.active)),
  );
  const mode = IS_DEV_MODE && devOpen ? preview : "auto";
  return {
    slot,
    preview: mode,
    setPreview,
    secret: mode === "auto" ? scheduled : mode === "secret",
  };
}
