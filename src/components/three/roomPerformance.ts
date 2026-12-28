import type { WebGLRenderer } from "three";

export const qualityKey = "ikkun.room.lite.v1";

export function initialLite(mobile: boolean) {
  try {
    const saved = localStorage.getItem(qualityKey);
    if (saved === "on" || saved === "off") return saved === "on";
  } catch {}
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return mobile || (memory ?? 8) <= 4 || navigator.hardwareConcurrency <= 4;
}

// Only change the WebGL buffer. CSS screens, pointer coordinates and camera
// framing stay in CSS pixels regardless of the GPU's current budget.
export function roomPerformance(renderer: WebGLRenderer, mobile: boolean, lite: boolean) {
  let scale = 1, next = 0, start = 0, frames = 0;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio, lite ? 1 : mobile ? 1.25 : 1.5);
    renderer.setPixelRatio(ratio * scale);
  }
  resize();
  return {
    resize,
    reset() {
      start = next = frames = 0;
    },
    tick(now: number, light: boolean, room: boolean) {
      if (light !== lite) {
        lite = light;
        scale = 1;
        this.reset();
        resize();
      }
      if (!room) {
        this.reset();
        return true;
      }
      const interval = 1000 / (lite ? 30 : 60);
      if (now + 1 < next) return false;
      next = Math.max(next + interval, now + interval * 0.5);
      if (!start) start = now;
      else frames++;
      // Wait for sustained pressure instead of reacting to individual asset loads.
      if (now - start >= 2500) {
        const fps = frames * 1000 / (now - start);
        const lower = lite ? 25 : 32;
        const higher = lite ? 29 : 54;
        const target = fps < lower ? Math.max(0.7, scale - 0.15)
          : fps > higher ? Math.min(1, scale + 0.05) : scale;
        if (Math.abs(target - scale) > 0.001) {
          scale = target;
          resize();
        }
        start = now;
        frames = 0;
      }
      return true;
    },
  };
}
