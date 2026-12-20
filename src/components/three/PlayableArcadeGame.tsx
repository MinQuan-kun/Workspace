"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Trophy } from "lucide-react";

interface PlayableArcadeGameProps {
  accentColor: string;
  locale: "en" | "vi";
}

export function PlayableArcadeGame({
  accentColor,
  locale,
}: PlayableArcadeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<"idle" | "playing" | "gameover">(
    "idle"
  );
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);

  const stateRef = useRef<"idle" | "playing" | "gameover">("idle");
  const jumpTriggerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      const saved = Number(
        localStorage.getItem("ikkun-arcade-highscore") || "0"
      );
      if (!Number.isNaN(saved)) setHighScore(saved);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const groundY = H - 48;

    let playerY = groundY - 32;
    let vy = 0;
    let jumpsLeft = 2;
    let frame = 0;
    let spawnTimer = 0;
    let currentScore = 0;
    let speed = 4.6;
    let rafId = 0;
    let lastTime = performance.now();

    interface Obstacle {
      x: number;
      w: number;
      h: number;
      flying: boolean;
    }

    let obstacles: Obstacle[] = [];

    const drawFrame = () => {
      ctx.fillStyle = "#080910";
      ctx.fillRect(0, 0, W, H);

      // Subtle background grid
      ctx.strokeStyle = "rgba(167, 139, 250, 0.08)";
      ctx.lineWidth = 1;
      for (let gx = -(frame * 2) % 32; gx < W; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, groundY);
        ctx.stroke();
      }

      // Ground
      ctx.fillStyle = "#111426";
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.fillStyle = accentColor;
      ctx.fillRect(0, groundY, W, 2);

      // Draw obstacles
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        const oy = ob.flying ? groundY - 68 : groundY - ob.h;
        ctx.fillStyle = ob.flying ? "#7dd3fc" : "#f43f5e";
        ctx.fillRect(ob.x, oy, ob.w, ob.h);
      }

      // Draw Player (UsagiMon / Cyber Runner)
      const px = 64;
      ctx.fillStyle = accentColor;
      ctx.fillRect(px, playerY, 28, 32);
      // Rabbit ears
      ctx.fillStyle = "#d8c9ff";
      ctx.fillRect(px + 4, playerY - 10, 6, 10);
      ctx.fillRect(px + 18, playerY - 10, 6, 10);
      // Visor eyes
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(px + 14, playerY + 8, 10, 5);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const loop = (now: number) => {
      if (stateRef.current !== "playing") {
        stopLoop();
        drawFrame();
        return;
      }

      const dt = Math.min(2.5, Math.max(0.25, ((now - lastTime) / 1000) * 60));
      lastTime = now;
      frame += dt;
      spawnTimer += dt;
      speed = Math.min(9.5, 4.6 + frame * 0.0022);

      // Physics (normalized to 60fps)
      vy += 0.52 * dt;
      playerY += vy * dt;
      if (playerY >= groundY - 32) {
        playerY = groundY - 32;
        vy = 0;
        jumpsLeft = 2;
      }

      // Spawn obstacles
      const spawnInterval = Math.max(48, Math.floor(86 - speed * 3));
      if (spawnTimer >= spawnInterval) {
        spawnTimer = 0;
        const flying = Math.random() > 0.72;
        obstacles.push({
          x: W + 20,
          w: flying ? 26 : 20 + Math.random() * 14,
          h: flying ? 20 : 28 + Math.random() * 22,
          flying,
        });
      }

      // Update obstacles & check collisions
      const px = 64;
      const pw = 28;
      const ph = 32;
      let collided = false;

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        ob.x -= speed * dt;
        const oy = ob.flying ? groundY - 68 : groundY - ob.h;

        if (
          px + 4 < ob.x + ob.w - 2 &&
          px + pw - 4 > ob.x + 2 &&
          playerY + 4 < oy + ob.h - 2 &&
          playerY + ph - 4 > oy + 2
        ) {
          collided = true;
        }

        if (ob.x + ob.w < -20) {
          obstacles.splice(i, 1);
          currentScore += 10;
          setScore(currentScore);
        }
      }

      drawFrame();

      if (collided) {
        stateRef.current = "gameover";
        setGameState("gameover");
        setHighScore((prev) => {
          const best = Math.max(prev, currentScore);
          localStorage.setItem("ikkun-arcade-highscore", String(best));
          return best;
        });
        stopLoop();
        return;
      }

      rafId = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    };

    const resetGame = () => {
      playerY = groundY - 32;
      vy = 0;
      jumpsLeft = 2;
      frame = 0;
      spawnTimer = 0;
      currentScore = 0;
      speed = 4.6;
      obstacles = [];
      stateRef.current = "playing";
      setScore(0);
      setGameState("playing");
      startLoop();
    };

    const doJump = () => {
      if (stateRef.current !== "playing") {
        resetGame();
        return;
      }
      if (jumpsLeft > 0) {
        vy = -9.6;
        jumpsLeft -= 1;
      }
    };

    jumpTriggerRef.current = doJump;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        if (
          document.activeElement?.tagName === "INPUT" ||
          document.activeElement?.tagName === "TEXTAREA"
        ) {
          return;
        }
        e.preventDefault();
        doJump();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    drawFrame();

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopLoop();
    };
  }, [accentColor]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono text-xs">
        <div className="flex items-center gap-4">
          <span className="text-[#7dd3fc]">
            SCORE: <strong className="text-white">{score}</strong>
          </span>
          <span className="inline-flex items-center gap-1 text-[#a78bfa]">
            <Trophy className="h-3.5 w-3.5" />
            BEST: <strong className="text-white">{highScore}</strong>
          </span>
        </div>
        <span className="text-[#94a3b8]">
          {locale === "vi"
            ? "Nhấn Space / W / Click để nhảy (Double Jump)"
            : "Space / W / Click to Jump (Double Jump)"}
        </span>
      </div>

      <div className="relative rounded-xl overflow-hidden border border-[#a78bfa]/35 bg-[#080910]">
        <canvas
          ref={canvasRef}
          width={760}
          height={290}
          onClick={() => jumpTriggerRef.current?.()}
          className="w-full h-auto block cursor-pointer"
        />

        {gameState !== "playing" && (
          <div className="absolute inset-0 bg-[#080910]/75 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 text-center p-4">
            <div className="font-mono text-xs tracking-widest uppercase text-[#7dd3fc]">
              USAGIMON // RESONANCE DASH
            </div>
            <div className="text-xl font-bold text-white">
              {gameState === "gameover"
                ? locale === "vi"
                  ? `Game Over — Điểm: ${score}`
                  : `Game Over — Score: ${score}`
                : locale === "vi"
                  ? "Sẵn sàng chơi thử ngay trong máy 3D"
                  : "Playable Built-In Mini Game"}
            </div>
            <button
              type="button"
              onClick={() => jumpTriggerRef.current?.()}
              className="inline-flex items-center gap-2 rounded-full bg-[#7856c9] hover:bg-[#7856c9]/90 px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-white cursor-pointer"
            >
              {gameState === "gameover" ? (
                <>
                  <RotateCcw className="h-4 w-4" />
                  <span>{locale === "vi" ? "Chơi lại" : "Play Again"}</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>{locale === "vi" ? "Bắt đầu" : "Start Game"}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
