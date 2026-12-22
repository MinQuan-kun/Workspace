"use client";

class SoundEngine {
  private ctx: AudioContext | null = null;
  private _enabled = false;
  private _volume = 0.75;

  get enabled() {
    return this._enabled;
  }

  set enabled(val: boolean) {
    this._enabled = val;
    if (this.ctx) {
      if (!val && this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {});
      } else if (val && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  get volume() {
    return this._volume;
  }

  set volume(val: number) {
    this._volume = Math.max(0, Math.min(1, val));
  }

  private getContext(): AudioContext | null {
    if (!this._enabled || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq: number, duration = 0.06, type: OscillatorType = "sine", gainVal = 0.04) {
    const ctx = this.getContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    gain.gain.setValueAtTime(gainVal * this._volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  playClick() {
    this.playTone(620, 0.045, "triangle", 0.035);
  }

  playWindowOpen() {
    this.playTone(440, 0.07, "sine", 0.035);
    setTimeout(() => this.playTone(660, 0.09, "sine", 0.03), 55);
  }

  playBootChime() {
    const notes = [330, 440, 554.37, 659.25];
    notes.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.18, "triangle", 0.04), i * 90);
    });
  }
}

export const soundEngine = new SoundEngine();
