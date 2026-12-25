"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { decompressFrames, parseGIF } from "gifuct-js";
import {
  CSS3DObject,
  CSS3DRenderer,
} from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { useLocale } from "next-intl";
import {
  ArrowLeft,
  Moon,
  Sliders,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
} from "lucide-react";
import { DevStudioDrawer } from "@/components/three/DevStudioDrawer";
import { IkkunOS } from "@/components/three/IkkunOS";
import { Loading3DScreen } from "@/components/three/Loading3DScreen";
import {
  DEFAULT_RIG_CONFIG,
  IS_DEV_MODE,
  RIG_STORAGE_KEY,
  type RigConfig,
} from "@/components/three/rigConfig";
import { soundEngine } from "@/components/three/soundEngine";

type CameraMode = "room" | "monitor" | "laptop" | "posterLeft" | "posterRight";
type TimeOfDay = "day" | "afternoon" | "night";
type TimeMode = "auto" | TimeOfDay;

function smoothStep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getUtc7TimeWeights(): {
  dayW: number;
  aftW: number;
  nightW: number;
  phase: TimeOfDay;
} {
  const utcPlus7 = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const h =
    utcPlus7.getUTCHours() +
    utcPlus7.getUTCMinutes() / 60 +
    utcPlus7.getUTCSeconds() / 3600;

  // 04:30 -> 05:30: Night to Day; 05:00 - 14:00: Day; 14:00 - 15:00: Day to Afternoon;
  // 15:00 - 17:30: Afternoon; 17:30 - 18:15: Afternoon to Night; else Night
  if (h >= 4.5 && h < 5.5) {
    const t = smoothStep01(4.5, 5.5, h);
    return { dayW: t, aftW: 0, nightW: 1 - t, phase: h >= 5.0 ? "day" : "night" };
  }
  if (h >= 5.5 && h < 14.0) {
    return { dayW: 1, aftW: 0, nightW: 0, phase: "day" };
  }
  if (h >= 14.0 && h < 15.0) {
    const t = smoothStep01(14.0, 15.0, h);
    return { dayW: 1 - t, aftW: t, nightW: 0, phase: t >= 0.5 ? "afternoon" : "day" };
  }
  if (h >= 15.0 && h < 17.5) {
    return { dayW: 0, aftW: 1, nightW: 0, phase: "afternoon" };
  }
  if (h >= 17.5 && h < 18.25) {
    const t = smoothStep01(17.5, 18.25, h);
    return { dayW: 0, aftW: 1 - t, nightW: t, phase: t >= 0.5 ? "night" : "afternoon" };
  }
  return { dayW: 0, aftW: 0, nightW: 1, phase: "night" };
}

function createSlattedVentTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, 0, 128, 512);
  ctx.fillStyle = "#0f172a";
  for (let y = 10; y < 502; y += 16) {
    ctx.fillRect(8, y, 112, 7);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDustFilterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#181c24";
  ctx.fillRect(0, 0, 256, 512);
  // Magnetic frame border
  ctx.strokeStyle = "#2d3340";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 498);
  // Perforated honeycomb dots
  ctx.fillStyle = "#090b10";
  for (let y = 26; y < 488; y += 12) {
    const offset = (Math.floor(y / 12) % 2) * 6;
    for (let x = 24 + offset; x < 234; x += 12) {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTopIoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(0, 0, 512, 64);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 62);
  // USB-A ports, audio jacks, USB 3.0 blue port, reset & power button (right)
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(34, 22, 34, 18); // USB 2.0
  ctx.beginPath();
  ctx.arc(92, 31, 7, 0, Math.PI * 2);
  ctx.arc(118, 31, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(142, 22, 34, 18); // USB 2.0
  ctx.fillStyle = "#2563eb";
  ctx.fillRect(216, 22, 36, 18); // USB 3.0
  // LED dots + Reset + Power button
  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.arc(282, 31, 4, 0, Math.PI * 2);
  ctx.arc(298, 31, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(342, 31, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(416, 31, 17, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMiSideToonGradient(): THREE.DataTexture {
  // Soft 4-step anime cel ramp matching MiSide stylized room shading
  const shades = new Uint8Array([
    116, 116, 116, 255,
    166, 166, 166, 255,
    214, 214, 214, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(shades, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function applyMiSideToonPass(root: THREE.Object3D, gradientMap: THREE.DataTexture) {
  const convertMat = (mat: THREE.Material): THREE.Material => {
    if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
    // Keep transparent glass panels & alpha-cutout materials untouched
    if (mat.transparent && mat.opacity < 0.9) return mat;
    const toon = new THREE.MeshToonMaterial({
      color: mat.color.clone(),
      map: mat.map,
      gradientMap,
      emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
      emissiveMap: mat.emissiveMap,
      emissiveIntensity: mat.emissiveIntensity,
      transparent: mat.transparent,
      opacity: mat.opacity,
      alphaTest: mat.alphaTest,
      side: mat.side,
      depthWrite: mat.depthWrite,
    });
    mat.dispose();
    return toon;
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(convertMat);
    } else {
      mesh.material = convertMat(mesh.material);
    }
  });
}

function createGlassCautionTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#090b10";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CAUTION", 64, 28);
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("1      4", 64, 56);
  ctx.fillText("3      2", 64, 108);
  ctx.fillRect(54, 62, 20, 26);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindowFloorLightTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);

  // Soft 4-pane window light projection
  const panes = [
    [22, 22, 98, 98],
    [136, 22, 98, 98],
    [22, 136, 98, 98],
    [136, 136, 98, 98],
  ];
  ctx.filter = "blur(8px)";
  ctx.fillStyle = "rgba(255, 248, 210, 0.72)";
  for (const [x, y, w, h] of panes) {
    ctx.fillRect(x, y, w, h);
  }
  ctx.filter = "none";

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVspBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#0b0d14";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 36px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("V S P", 128, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createFeltDeskmatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#1e2028";
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    ctx.fillStyle =
      Math.random() > 0.5
        ? "rgba(255,255,255,0.035)"
        : "rgba(0,0,0,0.18)";
    ctx.fillRect(x, y, 2, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMarbleFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Soft icy blue-white marble base
  const baseGrad = ctx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, "#cde0f3");
  baseGrad.addColorStop(0.5, "#dbe9f7");
  baseGrad.addColorStop(1, "#bdd3eb");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Cloudy marble patches
  for (let i = 0; i < 42; i++) {
    const cx = ((i * 137) % size);
    const cy = ((i * 223) % size);
    const r = 45 + ((i * 53) % 95);
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    const isLight = i % 2 === 0;
    g.addColorStop(
      0,
      isLight ? "rgba(255,255,255,0.34)" : "rgba(125,162,205,0.22)"
    );
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Organic marble veins
  for (let v = 0; v < 18; v++) {
    ctx.beginPath();
    let x = ((v * 97) % size);
    let y = ((v * 61) % size);
    ctx.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += Math.sin(v * 1.7 + s * 0.9) * 38 + 22;
      y += Math.cos(v * 2.1 + s * 1.1) * 34 + 18;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle =
      v % 3 === 0 ? "rgba(255,255,255,0.42)" : "rgba(110,148,194,0.28)";
    ctx.lineWidth = v % 3 === 0 ? 2.2 : 1.2;
    ctx.stroke();
  }

  // Subtle ceramic tile grout border
  ctx.strokeStyle = "rgba(105, 138, 178, 0.48)";
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWoodDeskTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, "#b88450");
  baseGrad.addColorStop(0.5, "#a87442");
  baseGrad.addColorStop(1, "#986536");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle wood grain fibers
  for (let i = 0; i < 140; i++) {
    const y = (i / 140) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) {
      const wave = Math.sin(x * 0.02 + i * 0.45) * 2.2;
      ctx.lineTo(x, y + wave);
    }
    ctx.strokeStyle =
      i % 3 === 0 ? "rgba(74, 42, 18, 0.18)" : "rgba(235, 192, 138, 0.14)";
    ctx.lineWidth = (i % 4) * 0.5 + 0.6;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWallPlasterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#6792a3";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const rx = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const ry = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
    const x = Math.floor(rx * size);
    const y = Math.floor(ry * size);
    ctx.fillStyle =
      i % 2 === 0 ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.04)";
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function detectMobileDevice(): boolean {
  if (typeof window === "undefined") return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const coarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const hasTouch = navigator.maxTouchPoints > 0 || "ontouchstart" in window;
  if (w < 768) return true;
  if (h <= 520 && w <= 960) return true;
  if ((coarsePointer || hasTouch) && Math.min(w, h) < 768) return true;
  if (coarsePointer && w <= 1024) return true;
  return false;
}

export function WorkspaceScene() {
  const locale = (useLocale() === "vi" ? "vi" : "en") as "en" | "vi";
  const mountRef = useRef<HTMLDivElement | null>(null);
  const outerBgRef = useRef<HTMLDivElement | null>(null);

  const [cameraMode, setCameraMode] = useState<CameraMode>("room");
  const [wallLightOn, setWallLightOn] = useState(true);
  const [timeMode, setTimeMode] = useState<TimeMode>("auto");
  const [autoPhase, setAutoPhase] = useState<TimeOfDay>(
    () => getUtc7TimeWeights().phase
  );
  const [isMobileView, setIsMobileView] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [rigConfig, setRigConfig] = useState<RigConfig>(DEFAULT_RIG_CONFIG);
  const [devOpen, setDevOpen] = useState(false);
  const [osContainer, setOsContainer] = useState<HTMLDivElement | null>(null);
  const [laptopOsContainer, setLaptopOsContainer] =
    useState<HTMLDivElement | null>(null);

  // 3D Loading Screen State
  const [loadingProgress, setLoadingProgress] = useState(12);
  const [loadingLogs, setLoadingLogs] = useState<string[]>([
    "load core/webgl2-renderer",
    "load env/room-pbr-lighting",
  ]);
  const [readyToStart, setReadyToStart] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const cameraModeRef = useRef<CameraMode>("room");
  const wallLightOnRef = useRef(true);
  const timeModeRef = useRef<TimeMode>("auto");
  const isLoadingRef = useRef(true);
  const isMobileViewRef = useRef(false);
  const mobileJoystickRef = useRef({ x: 0, y: 0 });
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);
  const joystickKnobRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const lastHoverEnterRef = useRef(0);
  const lastHoverExitRef = useRef(0);
  const hasEnteredMonitorRef = useRef(false);
  const returningToRoomRef = useRef(false);
  const rigConfigRef = useRef<RigConfig>(DEFAULT_RIG_CONFIG);
  const webglElRef = useRef<HTMLCanvasElement | null>(null);
  const cssElRef = useRef<HTMLElement | null>(null);
  const osMountElRef = useRef<HTMLDivElement | null>(null);
  const laptopOsMountElRef = useRef<HTMLDivElement | null>(null);
  const hoverPillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncViewport = () => {
      const mobile = detectMobileDevice();
      isMobileViewRef.current = mobile;
      setIsMobileView(mobile);
    };
    syncViewport();
    const coarseMq = window.matchMedia?.("(pointer: coarse)");
    window.addEventListener("resize", syncViewport);
    window.addEventListener("orientationchange", syncViewport);
    coarseMq?.addEventListener?.("change", syncViewport);
    return () => {
      window.removeEventListener("resize", syncViewport);
      window.removeEventListener("orientationchange", syncViewport);
      coarseMq?.removeEventListener?.("change", syncViewport);
    };
  }, []);

  useEffect(() => {
    wallLightOnRef.current = wallLightOn;
  }, [wallLightOn]);

  useEffect(() => {
    timeModeRef.current = timeMode;
  }, [timeMode]);

  useEffect(() => {
    const id = setInterval(() => {
      setAutoPhase(getUtc7TimeWeights().phase);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    isLoadingRef.current = isLoading;
  }, [isLoading]);

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const raw = localStorage.getItem(RIG_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<RigConfig>;
          setRigConfig((prev) => ({
            ...prev,
            ...(typeof parsed.soundEnabled === "boolean"
              ? { soundEnabled: parsed.soundEnabled }
              : {}),
            ...(typeof parsed.soundVolume === "number"
              ? { soundVolume: Math.max(0, Math.min(100, parsed.soundVolume)) }
              : {}),
          }));
        }
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const updateRig = useCallback((patch: Partial<RigConfig>) => {
    setRigConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(
          RIG_STORAGE_KEY,
          JSON.stringify({
            soundEnabled: next.soundEnabled,
            soundVolume: next.soundVolume,
          })
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (cameraModeRef.current !== "room" && cameraMode === "room") {
      returningToRoomRef.current = true;
    }
    if (cameraMode !== "room") {
      returningToRoomRef.current = false;
      if (hoverPillRef.current) {
        hoverPillRef.current.style.display = "none";
      }
    }
    cameraModeRef.current = cameraMode;
    if (cameraMode === "monitor" || cameraMode === "laptop") {
      lastHoverEnterRef.current = Date.now();
    } else {
      hasEnteredMonitorRef.current = false;
    }
    if (cameraMode !== "room") {
      joystickPointerIdRef.current = null;
      mobileJoystickRef.current = { x: 0, y: 0 };
      if (joystickKnobRef.current) {
        joystickKnobRef.current.style.transform = "translate(0px, 0px)";
      }
    }

    if (webglElRef.current && cssElRef.current) {
      const inScreen = cameraMode === "monitor" || cameraMode === "laptop";
      const use3DScreen = inScreen && !isMobileView;
      webglElRef.current.style.pointerEvents = inScreen ? "none" : "auto";
      cssElRef.current.style.pointerEvents = use3DScreen ? "auto" : "none";
      cssElRef.current.scrollLeft = 0;
      cssElRef.current.scrollTop = 0;
    }
    if (osMountElRef.current) {
      osMountElRef.current.style.pointerEvents =
        cameraMode === "monitor" && !isMobileView ? "auto" : "none";
    }
    if (laptopOsMountElRef.current) {
      laptopOsMountElRef.current.style.pointerEvents =
        cameraMode === "laptop" && !isMobileView ? "auto" : "none";
    }
  }, [cameraMode, isMobileView]);

  useEffect(() => {
    rigConfigRef.current = rigConfig;
    soundEngine.enabled = rigConfig.soundEnabled && rigConfig.soundVolume > 0;
    soundEngine.volume = rigConfig.soundVolume / 100;
  }, [rigConfig]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    setLoadingProgress(20);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2("#131c31", 0.012);

    const isMobile = detectMobileDevice();
    const aspect = width / Math.max(1, height);
    const camera = new THREE.PerspectiveCamera(
      isMobile ? 52 : 42,
      aspect,
      0.25,
      50
    );
    const DESK_Y_OFFSET = 0.22;
    const DESK_TOP_Y = 0.802 + DESK_Y_OFFSET;

    const roomCamPos = isMobile
      ? new THREE.Vector3(1.5, 2.95, 6.2)
      : new THREE.Vector3(1.85, 2.75, 5.15);
    const roomTarget = new THREE.Vector3(0.1, 1.35, 0.25);
    const mobileMonitorZ = Math.min(
      2.75,
      Math.max(
        1.65,
        (0.95 / (Math.tan(THREE.MathUtils.degToRad(26)) * Math.max(0.45, aspect))) *
        0.72 -
        0.82
      )
    );
    const monitorCamPos = isMobile
      ? new THREE.Vector3(0, 1.52 + DESK_Y_OFFSET, mobileMonitorZ)
      : new THREE.Vector3(0, 1.52 + DESK_Y_OFFSET, 0.85);
    const monitorTarget = new THREE.Vector3(0, 1.52 + DESK_Y_OFFSET, -0.78);
    const posterLeftTarget = new THREE.Vector3(-1.18, 2.38, -1.382);
    const posterLeftCamPos = new THREE.Vector3(
      -1.18,
      2.38,
      isMobile ? 0.35 : -0.10
    );
    const posterRightTarget = new THREE.Vector3(1.18, 2.38, -1.382);
    const posterRightCamPos = new THREE.Vector3(
      1.18,
      2.38,
      isMobile ? 0.42 : -0.06
    );

    camera.position.copy(roomCamPos);

    const webglRenderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      alpha: true,
      powerPreference: "high-performance",
    });
    webglRenderer.setClearColor(0x000000, 0);
    webglRenderer.setSize(width, height);
    webglRenderer.setPixelRatio(
      Math.min(window.devicePixelRatio, isMobile ? 1.0 : 1.5)
    );
    webglRenderer.shadowMap.enabled = true;
    webglRenderer.shadowMap.type = THREE.PCFShadowMap;
    webglRenderer.shadowMap.autoUpdate = false;
    webglRenderer.shadowMap.needsUpdate = true;
    webglRenderer.localClippingEnabled = false;
    webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    webglRenderer.toneMappingExposure = 1.02;
    webglRenderer.outputColorSpace = THREE.SRGBColorSpace;
    webglRenderer.domElement.style.position = "absolute";
    webglRenderer.domElement.style.inset = "0";
    webglRenderer.domElement.style.zIndex = "2";
    webglRenderer.domElement.style.pointerEvents = "auto";
    webglElRef.current = webglRenderer.domElement;
    container.appendChild(webglRenderer.domElement);

    const miSideToonGrad = createMiSideToonGradient();
    const pmremGenerator = new THREE.PMREMGenerator(webglRenderer);
    const envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.05;

    const cssRenderer = new CSS3DRenderer();
    cssRenderer.setSize(width, height);
    cssRenderer.domElement.style.position = "absolute";
    cssRenderer.domElement.style.inset = "0";
    cssRenderer.domElement.style.overflow = "hidden";
    cssRenderer.domElement.style.zIndex = "1";
    cssRenderer.domElement.style.pointerEvents = "none";
    const resetCssScroll = () => {
      cssRenderer.domElement.scrollLeft = 0;
      cssRenderer.domElement.scrollTop = 0;
    };
    cssRenderer.domElement.addEventListener("scroll", resetCssScroll);
    cssElRef.current = cssRenderer.domElement;
    container.appendChild(cssRenderer.domElement);

    const controls = new OrbitControls(camera, webglRenderer.domElement);
    controls.target.copy(roomTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.screenSpacePanning = false;
    controls.minDistance = 1.4;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.28;
    controls.minAzimuthAngle = -Math.PI / 2.8;
    controls.maxAzimuthAngle = Math.PI / 2.8;

    // Realistic Multi-Point Room Lighting (clear bright/dark contrast)
    const ambientLight = new THREE.AmbientLight("#b8cce0", 0.24);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight("#fff7ed", 1.15);
    keyLight.position.set(2.4, 5.2, 4.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    setLoadingProgress(50);

    // Cozy Compact 3-Sided Diorama Cube Room (Floor slab + Back wall + Left wall)
    const cubeWidthX = 6.2; // x: -3.0 .. +3.2
    const cubeDepthZ = 4.2; // z: -1.45 .. +2.75
    const wallHeight = 3.8;
    const wallThick = 0.14;
    const cubeCenterX = 0.1;
    const cubeCenterZ = 0.65;

    const marbleFloorTex = createMarbleFloorTexture();
    const floorTopMat = new THREE.MeshStandardMaterial({
      map: marbleFloorTex,
      roughness: 0.28,
      metalness: 0.08,
      envMapIntensity: 0.65,
    });
    const floorEdgeMat = new THREE.MeshStandardMaterial({
      color: "#2b425c",
      roughness: 0.7,
      metalness: 0.15,
    });
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(cubeWidthX, 0.24, cubeDepthZ),
      [
        floorEdgeMat,
        floorEdgeMat,
        floorTopMat,
        floorEdgeMat,
        floorEdgeMat,
        floorEdgeMat,
      ]
    );
    floor.position.set(cubeCenterX, -0.12, cubeCenterZ);
    floor.receiveShadow = true;
    scene.add(floor);

    const wallPlasterTex = createWallPlasterTexture();
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallPlasterTex,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(cubeWidthX, wallHeight, wallThick),
      wallMat
    );
    backWall.position.set(cubeCenterX, wallHeight / 2, -1.45 - wallThick / 2);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const winHoleMinY = 1.62;
    const winHoleMaxY = 2.88;
    const winHoleMinZ = 0.055;
    const winHoleMaxZ = 1.785;
    const leftWallZMin = cubeCenterZ - cubeDepthZ / 2;
    const leftWallZMax = cubeCenterZ + cubeDepthZ / 2;

    const addLeftWallPart = (w: number, h: number, d: number, y: number, z: number) => {
      const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      part.position.set(-3.0 - wallThick / 2, y, z);
      part.receiveShadow = true;
      scene.add(part);
    };
    // Bottom & top spans of left wall around transparent window opening
    addLeftWallPart(wallThick, winHoleMinY, cubeDepthZ, winHoleMinY / 2, cubeCenterZ);
    addLeftWallPart(
      wallThick,
      wallHeight - winHoleMaxY,
      cubeDepthZ,
      winHoleMaxY + (wallHeight - winHoleMaxY) / 2,
      cubeCenterZ
    );
    // Back & front spans of left wall beside window opening
    addLeftWallPart(
      wallThick,
      winHoleMaxY - winHoleMinY,
      winHoleMinZ - leftWallZMin,
      (winHoleMinY + winHoleMaxY) / 2,
      (leftWallZMin + winHoleMinZ) / 2
    );
    addLeftWallPart(
      wallThick,
      winHoleMaxY - winHoleMinY,
      leftWallZMax - winHoleMaxZ,
      (winHoleMinY + winHoleMaxY) / 2,
      (winHoleMaxZ + leftWallZMax) / 2
    );

    // Architectural Top Wall Cap & Baseboard Trim for realistic depth
    const wallTrimMat = new THREE.MeshStandardMaterial({
      color: "#384b5c",
      roughness: 0.65,
      metalness: 0.12,
    });
    const backCap = new THREE.Mesh(
      new THREE.BoxGeometry(cubeWidthX + 0.02, 0.05, wallThick + 0.04),
      wallTrimMat
    );
    backCap.position.set(cubeCenterX, wallHeight + 0.025, -1.45 - wallThick / 2);
    scene.add(backCap);

    const leftCap = new THREE.Mesh(
      new THREE.BoxGeometry(wallThick + 0.04, 0.05, cubeDepthZ + 0.02),
      wallTrimMat
    );
    leftCap.position.set(-3.0 - wallThick / 2, wallHeight + 0.025, cubeCenterZ);
    scene.add(leftCap);

    const backBaseboard = new THREE.Mesh(
      new THREE.BoxGeometry(cubeWidthX, 0.09, 0.025),
      wallTrimMat
    );
    backBaseboard.position.set(cubeCenterX, 0.045, -1.438);
    scene.add(backBaseboard);

    const leftBaseboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.09, cubeDepthZ),
      wallTrimMat
    );
    leftBaseboard.position.set(-2.988, 0.045, cubeCenterZ);
    scene.add(leftBaseboard);

    // PBR Materials & Procedural Textures
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: "#12141e",
      roughness: 0.28,
      metalness: 0.82,
    });
    const brushedAluminumMat = new THREE.MeshStandardMaterial({
      color: "#64748b",
      roughness: 0.25,
      metalness: 0.88,
    });
    // Long Linear Wall Light Bar above the Computer Wall (toggleable)
    const wallLightGroup = new THREE.Group();
    wallLightGroup.position.set(0.1, 3.45, -1.41);
    scene.add(wallLightGroup);

    const wallLightHousing = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.055, 0.06),
      darkMetalMat
    );
    wallLightGroup.add(wallLightHousing);

    const wallLightTubeMat = new THREE.MeshBasicMaterial({ color: "#fffbeb" });
    const wallLightTube = new THREE.Mesh(
      new THREE.BoxGeometry(2.82, 0.032, 0.036),
      wallLightTubeMat
    );
    wallLightTube.position.set(0, -0.018, 0.022);
    wallLightGroup.add(wallLightTube);

    const wallWashLight = new THREE.PointLight("#fff2d6", 5.8, 6.8, 1.5);
    wallWashLight.position.set(0.1, 3.25, -1.15);
    scene.add(wallWashLight);

    // 3D Wall Light Switch on the back wall (toggles wallWashLight + wallLightTube)
    const lightSwitchGroup = new THREE.Group();
    lightSwitchGroup.position.set(-1.95, 1.68, -1.435);
    scene.add(lightSwitchGroup);

    const switchPlateMat = new THREE.MeshStandardMaterial({
      color: "#f8fafc",
      roughness: 0.4,
      metalness: 0.05,
    });
    const switchPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.21, 0.024),
      switchPlateMat
    );
    switchPlate.castShadow = true;
    switchPlate.receiveShadow = true;
    lightSwitchGroup.add(switchPlate);

    const switchBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.135, 0.014),
      new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.5 })
    );
    switchBezel.position.set(0, 0, 0.014);
    lightSwitchGroup.add(switchBezel);

    const switchPaddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.115, 0.024),
      new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.35 })
    );
    switchPaddle.position.set(0, 0, 0.022);
    switchPaddle.rotation.x = -0.22;
    lightSwitchGroup.add(switchPaddle);

    const switchLedMat = new THREE.MeshBasicMaterial({ color: "#fbbf24" });
    const switchLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.008, 0.006),
      switchLedMat
    );
    switchLed.position.set(0, 0.036, 0.014);
    switchPaddle.add(switchLed);

    const lightSwitchHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.30, 0.12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    lightSwitchHit.position.set(0, 0, 0.03);
    lightSwitchGroup.add(lightSwitchHit);

    // 3D Window on the Left Wall
    const windowGroup = new THREE.Group();
    windowGroup.position.set(-2.99, 2.25, 0.92);
    windowGroup.rotation.y = Math.PI / 2;
    scene.add(windowGroup);

    const winFrameMat = new THREE.MeshStandardMaterial({
      color: "#e2e8f0",
      roughness: 0.45,
      metalness: 0.08,
    });
    const winGlassMat = new THREE.MeshStandardMaterial({
      color: "#bae6fd",
      emissive: "#7dd3fc",
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const winW = 1.85;
    const winH = 1.38;

    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(winW - 0.12, winH - 0.12),
      winGlassMat
    );
    winGlass.position.z = -0.05;
    windowGroup.add(winGlass);

    const winTop = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.07, wallThick + 0.03), winFrameMat);
    winTop.position.set(0, winH / 2 - 0.035, -0.05);
    windowGroup.add(winTop);

    const winBot = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.1, 0.07, wallThick + 0.08), winFrameMat);
    winBot.position.set(0, -winH / 2 + 0.035, -0.03);
    winBot.castShadow = true;
    windowGroup.add(winBot);

    const winL = new THREE.Mesh(new THREE.BoxGeometry(0.07, winH, wallThick + 0.03), winFrameMat);
    winL.position.set(-winW / 2 + 0.035, 0, -0.05);
    windowGroup.add(winL);

    const winR = new THREE.Mesh(new THREE.BoxGeometry(0.07, winH, wallThick + 0.03), winFrameMat);
    winR.position.set(winW / 2 - 0.035, 0, -0.05);
    windowGroup.add(winR);

    const winMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.045, winH - 0.1, 0.04), winFrameMat);
    winMullionV.position.set(0, 0, -0.045);
    windowGroup.add(winMullionV);

    const winMullionH = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.1, 0.045, 0.04), winFrameMat);
    winMullionH.position.set(0, 0.16, -0.045);
    windowGroup.add(winMullionH);

    // Interactive Horizontal Curtains ("Rèm kéo ngang")
    const curtainRodY = winH / 2 + 0.11;
    const curtainRodLen = winW + 0.42;
    const curtainRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, curtainRodLen, 12),
      darkMetalMat
    );
    curtainRod.rotation.z = Math.PI / 2;
    curtainRod.position.set(0, curtainRodY, 0.085);
    windowGroup.add(curtainRod);

    [-curtainRodLen / 2, curtainRodLen / 2].forEach((fx) => {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), darkMetalMat);
      finial.position.set(fx, curtainRodY, 0.085);
      windowGroup.add(finial);
    });
    [-(winW / 2 + 0.1), winW / 2 + 0.1].forEach((bx) => {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 0.09), darkMetalMat);
      bracket.position.set(bx, curtainRodY, 0.045);
      windowGroup.add(bracket);
    });

    const curtainMat = new THREE.MeshStandardMaterial({
      color: "#e2e8f0",
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const curtainPanelW = (winW + 0.22) / 2;
    const curtainH = winH + 0.28;
    const pleatCount = 6;
    const pleatW = curtainPanelW / pleatCount;

    const buildCurtainPanel = (dir: 1 | -1) => {
      const panel = new THREE.Group();
      panel.position.set(-dir * (winW / 2 + 0.11), curtainRodY - 0.015, 0.085);
      for (let i = 0; i < pleatCount; i++) {
        const pleat = new THREE.Mesh(
          new THREE.BoxGeometry(pleatW * 1.04, curtainH, 0.022),
          curtainMat
        );
        const xOffset = dir * ((i + 0.5) * pleatW);
        const zWave = i % 2 === 0 ? 0.012 : -0.012;
        pleat.position.set(xOffset, -curtainH / 2, zWave);
        pleat.rotation.y = dir * (i % 2 === 0 ? 0.16 : -0.16);
        pleat.castShadow = true;
        pleat.receiveShadow = true;
        panel.add(pleat);
      }
      windowGroup.add(panel);
      return panel;
    };

    const leftCurtainPanel = buildCurtainPanel(1);
    const rightCurtainPanel = buildCurtainPanel(-1);
    let curtainOpenTarget = 0.82;
    let curtainOpenCurrent = 0.82;
    const updateCurtainVisuals = (openVal: number) => {
      const s = 1 - openVal * 0.76;
      leftCurtainPanel.scale.x = s;
      rightCurtainPanel.scale.x = s;
    };
    updateCurtainVisuals(curtainOpenCurrent);

    const windowMoonLight = new THREE.SpotLight(
      "#bae6fd",
      4.6,
      7.2,
      Math.PI / 3.1,
      0.72,
      1.3
    );
    windowMoonLight.position.set(-2.75, 2.3, 0.92);
    windowMoonLight.target.position.set(0.3, 0.35, 0.45);
    scene.add(windowMoonLight);
    scene.add(windowMoonLight.target);

    // Exterior sky uses the seamless 360° outerBgRef gradient (no floating black plane outside the 3-sided room)
    const windowSkyMat = new THREE.MeshBasicMaterial({
      color: "#7dd3fc",
      side: THREE.FrontSide,
    });

    // Morning / Afternoon Volumetric 3D Light Shaft (soft Fresnel edge fade from every angle)
    const sunFloorTex = createWindowFloorLightTexture();
    const sunbeamUniforms = {
      uColor: { value: new THREE.Color("#fef08a") },
      uOpacity: { value: 0.14 },
    };
    const sunbeamMat = new THREE.ShaderMaterial({
      uniforms: sunbeamUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.75);
          float vFade = smoothstep(0.0, 0.38, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
          float alpha = fresnel * vFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const sunbeamGroup = new THREE.Group();
    sunbeamGroup.position.set(-2.96, 2.38, 0.92);
    sunbeamGroup.rotation.z = 0.78;
    sunbeamGroup.rotation.y = 0.12;
    scene.add(sunbeamGroup);

    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 1.06, 3.3, 28, 1, true),
      sunbeamMat
    );
    beamMesh.position.set(0, -1.62, 0);
    beamMesh.scale.set(0.64, 1, 1.24);
    sunbeamGroup.add(beamMesh);

    const sunFloorMat = new THREE.MeshBasicMaterial({
      map: sunFloorTex,
      color: "#fef08a",
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sunFloorPatch = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.55),
      sunFloorMat
    );
    sunFloorPatch.rotation.x = -Math.PI / 2;
    sunFloorPatch.rotation.z = 0.12;
    sunFloorPatch.position.set(-0.72, 0.005, 0.68);
    scene.add(sunFloorPatch);

    // LoadingManager tracks ALL glTF models + textures before hiding Loading3DScreen
    let assetsReady = false;
    let firstFrameAfterLoad = false;

    const loadingManager = new THREE.LoadingManager();
    loadingManager.onProgress = (url, itemsLoaded, itemsTotal) => {
      const pct =
        itemsTotal > 0 ? Math.round((itemsLoaded / itemsTotal) * 82) + 12 : 50;
      setLoadingProgress(Math.min(98, pct));
      const shortName = decodeURIComponent(url.split("/").pop() || "assets");
      if (shortName.endsWith(".gltf") || shortName.endsWith(".bin")) {
        setLoadingLogs((prev) => {
          const entry = `mount ${shortName}`;
          if (prev.includes(entry)) return prev;
          return [...prev.slice(-7), entry];
        });
      }
    };
    loadingManager.onLoad = () => {
      assetsReady = true;
      webglRenderer.compile(scene, camera);
      setLoadingProgress(100);
      setLoadingLogs((prev) => [
        ...prev.slice(-7),
        "mount ikkun-os/css3d-desktop",
        "compile shaders & shadow-maps",
      ]);
    };
    loadingManager.onError = (url) => {
      console.warn("Asset failed to load:", url);
    };

    const feltTex = createFeltDeskmatTexture();
    const woodDeskTex = createWoodDeskTexture();
    const vspBadgeTex = createVspBadgeTexture();

    // CLEAN MODERN WOODEN GAMING DESK (3.80 x 1.58, raised by DESK_Y_OFFSET)
    const deskGroup = new THREE.Group();
    scene.add(deskGroup);

    const textureLoader = new THREE.TextureLoader(loadingManager);

    const woodTopMat = new THREE.MeshStandardMaterial({
      map: woodDeskTex,
      roughness: 0.52,
      metalness: 0.04,
    });
    const woodLegMat = new THREE.MeshStandardMaterial({
      map: woodDeskTex,
      color: "#c89b6e",
      roughness: 0.58,
      metalness: 0.04,
    });

    const cleanTabletop = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.06, 1.58),
      woodTopMat
    );
    cleanTabletop.position.set(0.1, 0.77 + DESK_Y_OFFSET, -0.6);
    cleanTabletop.castShadow = true;
    cleanTabletop.receiveShadow = true;
    deskGroup.add(cleanTabletop);

    const legHeight = 0.74 + DESK_Y_OFFSET;
    const legGeo = new THREE.BoxGeometry(0.07, legHeight, 1.38);
    const deskLegL = new THREE.Mesh(legGeo, woodLegMat);
    deskLegL.position.set(-1.68, legHeight / 2, -0.6);
    deskLegL.castShadow = true;
    deskGroup.add(deskLegL);

    const deskLegR = new THREE.Mesh(legGeo, woodLegMat);
    deskLegR.position.set(1.88, legHeight / 2, -0.6);
    deskLegR.castShadow = true;
    deskGroup.add(deskLegR);

    const crossBeam = new THREE.Mesh(
      new THREE.BoxGeometry(3.52, 0.06, 0.05),
      woodLegMat
    );
    crossBeam.position.set(0.1, 0.71 + DESK_Y_OFFSET, -1.18);
    deskGroup.add(crossBeam);

    // Deskmat centered in front of VSP monitor
    const deskMatMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.25, 0.012, 0.82),
      new THREE.MeshStandardMaterial({
        color: "#1a1c24",
        map: feltTex,
        roughness: 0.9,
        metalness: 0.04,
      })
    );
    deskMatMesh.position.set(0.12, DESK_TOP_Y + 0.002, -0.27);
    deskMatMesh.receiveShadow = true;
    scene.add(deskMatMesh);

    // RAZER HUNTSMAN MINI 60% KEYBOARD (centered in front of VSP monitor)
    const kbGroup = new THREE.Group();
    kbGroup.position.set(-0.04, DESK_TOP_Y + 0.008, -0.29);
    scene.add(kbGroup);

    // A4TECH BLOODY V7 GAMING MOUSE (centered beside keyboard on deskmat)
    const mouseGroup = new THREE.Group();
    mouseGroup.position.set(0.68, DESK_TOP_Y + 0.008, -0.25);
    scene.add(mouseGroup);

    // Under-Monitor Items: Dual Speakers + Live Digital Clock
    const speakerLeftGroup = new THREE.Group();
    speakerLeftGroup.position.set(-0.76, DESK_TOP_Y, -0.72);
    speakerLeftGroup.rotation.y = 0.22;
    scene.add(speakerLeftGroup);

    const speakerRightGroup = new THREE.Group();
    speakerRightGroup.position.set(0.64, DESK_TOP_Y, -0.72);
    speakerRightGroup.rotation.y = -0.22;
    scene.add(speakerRightGroup);

    // 3D Alarm Clock (Real glTF Model + Live Local Time Display)
    const alarmClockGroup = new THREE.Group();
    alarmClockGroup.position.set(0.86, DESK_TOP_Y, -0.68);
    alarmClockGroup.rotation.y = -0.14;
    scene.add(alarmClockGroup);

    const alarmClockCanvas = document.createElement("canvas");
    alarmClockCanvas.width = 512;
    alarmClockCanvas.height = 512;
    const alarmClockCtx = alarmClockCanvas.getContext("2d");
    const alarmClockTex = new THREE.CanvasTexture(alarmClockCanvas);
    alarmClockTex.colorSpace = THREE.SRGBColorSpace;
    alarmClockTex.flipY = true;
    let alarmClockMat: THREE.MeshStandardMaterial | null = null;

    setLoadingProgress(75);

    // MAIN MONITOR: VSP G2718Q1 (27" 2K QHD 3-Side Frameless + Iiyama 3D Stand)
    const monitorGroup = new THREE.Group();
    monitorGroup.position.set(0, 1.52 + DESK_Y_OFFSET, -0.82);
    scene.add(monitorGroup);

    const monitorStandGroup = new THREE.Group();
    monitorStandGroup.position.set(0, DESK_TOP_Y, -0.97);
    scene.add(monitorStandGroup);

    const bezelMat = new THREE.MeshStandardMaterial({
      color: "#0b0d14",
      roughness: 0.35,
      metalness: 0.65,
    });
    // 3-side ultra-slim bezel housing (1.76 x 1.01)
    const monitorBezel = new THREE.Mesh(
      new THREE.BoxGeometry(1.76, 1.01, 0.038),
      bezelMat
    );
    monitorBezel.castShadow = true;
    monitorGroup.add(monitorBezel);

    // VSP G2718Q1 Rear Housing + Angular Accent Ring
    const vspRearBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.56, 0.045),
      darkMetalMat
    );
    vspRearBox.position.set(0, -0.04, -0.035);
    monitorGroup.add(vspRearBox);

    const vspRearRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.012, 10, 32),
      darkMetalMat
    );
    vspRearRing.position.set(0, -0.02, -0.06);
    monitorGroup.add(vspRearRing);

    // VSP G2718Q1 Bottom Chin Bar + Crisp VSP Logo
    const chinBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.035),
      new THREE.MeshBasicMaterial({ map: vspBadgeTex })
    );
    chinBadge.position.set(0, -0.484, 0.021);
    monitorGroup.add(chinBadge);

    const powerLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 8, 8),
      new THREE.MeshBasicMaterial({ color: "#7dd3fc" })
    );
    powerLed.position.set(0.82, -0.486, 0.023);
    monitorGroup.add(powerLed);

    // Monitor Light Bar on Top
    const lightBarGroup = new THREE.Group();
    lightBarGroup.position.set(0, 0.535, 0.05);
    monitorGroup.add(lightBarGroup);

    const lightBarClamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.06, 0.11),
      darkMetalMat
    );
    lightBarClamp.position.set(0, -0.018, -0.04);
    lightBarGroup.add(lightBarClamp);

    const lightBarTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1.05, 20),
      brushedAluminumMat
    );
    lightBarTube.rotation.z = Math.PI / 2;
    lightBarGroup.add(lightBarTube);

    const crtBackShell = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.9, 0.55),
      new THREE.MeshStandardMaterial({ color: "#c8bfa8", roughness: 0.65 })
    );
    crtBackShell.position.set(0, 0, -0.31);
    crtBackShell.castShadow = true;
    monitorGroup.add(crtBackShell);

    // Live CSS3D Screen fitted inside 3-side frameless VSP G2718Q1 (1.715 x 0.944) with uniform scale
    const osMount = document.createElement("div");
    osMount.style.width = "1280px";
    osMount.style.height = "704px";
    osMount.style.overflow = "hidden";
    osMount.style.backfaceVisibility = "hidden";
    osMount.style.pointerEvents = "none";
    osMountElRef.current = osMount;
    setOsContainer(osMount);

    const cssObject = new CSS3DObject(osMount);
    cssObject.scale.setScalar(0.00134);
    cssObject.position.set(0, 0.014, 0.023);
    monitorGroup.add(cssObject);

    // WebGL Depth-Tested Hole-Punch Plane
    const screenHole = new THREE.Mesh(
      new THREE.PlaneGeometry(1.716, 0.944),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        opacity: 0,
        blending: THREE.NoBlending,
        side: THREE.FrontSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    screenHole.position.set(0, 0.014, 0.023);
    screenHole.renderOrder = 10;
    monitorGroup.add(screenHole);

    // Laptop CSS3D OS Mount (1280x800 identical IkkunOS) & camera target
    const laptopOsMount = document.createElement("div");
    laptopOsMount.style.width = "1280px";
    laptopOsMount.style.height = "800px";
    laptopOsMount.style.overflow = "hidden";
    laptopOsMount.style.backfaceVisibility = "hidden";
    laptopOsMount.style.pointerEvents = "none";
    laptopOsMountElRef.current = laptopOsMount;
    setLaptopOsContainer(laptopOsMount);
    let laptopScreenHole: THREE.Mesh | null = null;
    let laptopCssObj: CSS3DObject | null = null;
    let laptopWallpaperTex: THREE.Texture | null = null;
    let activeLaptopWallpaperUrl = "";
    let lastLaptopCssMode: boolean | null = null;
    const laptopCamPos = new THREE.Vector3(1.12, 1.15, 0.25);
    const laptopTarget = new THREE.Vector3(1.48, 1.05, -0.44);

    // Click or hover on monitor/laptop in room view -> Focus screen; drag/click curtains -> Slide horizontally
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = new THREE.Vector2();
    let isDraggingCurtain = false;
    let draggingCurtainSide: "left" | "right" = "left";
    let dragStartClientX = 0;
    let dragStartCurtain = curtainOpenTarget;
    let curtainDidDrag = false;

    let wallArtLeftMesh: THREE.Mesh | null = null;
    let wallArtRightMesh: THREE.Mesh | null = null;
    let activeWallLeftUrl = rigConfigRef.current.wallPosterLeft || "/images/hero/pic2.jpg";
    let activeWallRightUrl = rigConfigRef.current.wallPosterRight || "/images/hero/pic1.jpg";

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos.set(e.clientX, e.clientY);
      if (cameraModeRef.current !== "room" || isLoadingRef.current) return;
      const rect = webglRenderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hitLeft = raycaster.intersectObject(leftCurtainPanel, true).length > 0;
      const hitRight =
        !hitLeft && raycaster.intersectObject(rightCurtainPanel, true).length > 0;
      if (hitLeft || hitRight) {
        isDraggingCurtain = true;
        draggingCurtainSide = hitLeft ? "left" : "right";
        dragStartClientX = e.clientX;
        dragStartCurtain = curtainOpenTarget;
        curtainDidDrag = false;
        controls.enabled = false;
        document.body.style.cursor = "ew-resize";
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (isDraggingCurtain) {
        if (!curtainDidDrag) {
          curtainOpenTarget = curtainOpenTarget > 0.5 ? 0 : 0.92;
        }
        isDraggingCurtain = false;
        controls.enabled = true;
        document.body.style.cursor = "";
        return;
      }
      if (
        cameraModeRef.current === "monitor" ||
        cameraModeRef.current === "laptop"
      )
        return;
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      const maxTapDist = e.pointerType === "touch" ? 14 : 6;
      if (dist > maxTapDist) return;
      const rect = webglRenderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);

      if (
        cameraModeRef.current === "posterLeft" ||
        cameraModeRef.current === "posterRight"
      ) {
        const activePoster =
          cameraModeRef.current === "posterLeft"
            ? wallArtLeftMesh
            : wallArtRightMesh;
        const hitActive =
          activePoster &&
          raycaster.intersectObject(activePoster, false).length > 0;
        if (!hitActive) {
          lastHoverExitRef.current = Date.now();
          returningToRoomRef.current = true;
          setCameraMode("room");
        }
        return;
      }

      if (raycaster.intersectObject(screenHole, false).length > 0) {
        lastHoverEnterRef.current = Date.now();
        hasEnteredMonitorRef.current = true;
        setCameraMode("monitor");
        return;
      }
      if (
        laptopScreenHole &&
        raycaster.intersectObject(laptopScreenHole, false).length > 0
      ) {
        lastHoverEnterRef.current = Date.now();
        hasEnteredMonitorRef.current = true;
        setCameraMode("laptop");
        return;
      }
      if (raycaster.intersectObject(lightSwitchHit, false).length > 0) {
        const nextOn = !wallLightOnRef.current;
        wallLightOnRef.current = nextOn;
        setWallLightOn(nextOn);
        soundEngine.playClick();
        setHoverPill(
          locale === "vi"
            ? nextOn
              ? "Tắt đèn"
              : "Bật đèn"
            : nextOn
              ? "Turn Off"
              : "Turn On",
          e.clientX,
          e.clientY
        );
        return;
      }
      if (wallArtLeftMesh && raycaster.intersectObject(wallArtLeftMesh, false).length > 0) {
        setCameraMode("posterLeft");
        return;
      }
      if (wallArtRightMesh && raycaster.intersectObject(wallArtRightMesh, false).length > 0) {
        setCameraMode("posterRight");
      }
    };
    const setHoverPill = (label: string | null, clientX = 0, clientY = 0) => {
      const el = hoverPillRef.current;
      if (!el) return;
      if (!label || isMobileViewRef.current) {
        el.style.display = "none";
        return;
      }
      el.textContent = label;
      el.style.display = "inline-flex";
      const x = Math.min(window.innerWidth - 150, clientX + 14);
      const y = Math.max(12, clientY - 34);
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    };
    let lastPointerRayTs = 0;
    const onCanvasPointerMove = (e: PointerEvent) => {
      if (isDraggingCurtain) {
        setHoverPill(null);
        const dx = e.clientX - dragStartClientX;
        if (Math.abs(dx) > 4) curtainDidDrag = true;
        const delta = dx / 180;
        const nextVal =
          draggingCurtainSide === "left"
            ? dragStartCurtain - delta
            : dragStartCurtain + delta;
        curtainOpenTarget = Math.max(0, Math.min(1, nextVal));
        return;
      }
      if (e.pointerType === "touch") {
        setHoverPill(null);
        return;
      }
      const nowTs = performance.now();
      if (nowTs - lastPointerRayTs < 40) return;
      lastPointerRayTs = nowTs;
      if (
        isLoadingRef.current ||
        cameraModeRef.current !== "room" ||
        e.buttons !== 0 ||
        Date.now() - lastHoverExitRef.current < 750
      ) {
        setHoverPill(null);
        return;
      }
      const rect = webglRenderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      if (
        raycaster.intersectObject(leftCurtainPanel, true).length > 0 ||
        raycaster.intersectObject(rightCurtainPanel, true).length > 0
      ) {
        document.body.style.cursor = "grab";
        setHoverPill(
          locale === "vi" ? "Kéo / Bấm rèm" : "Slide Curtain",
          e.clientX,
          e.clientY
        );
        return;
      }
      if (raycaster.intersectObject(lightSwitchHit, false).length > 0) {
        document.body.style.cursor = "pointer";
        setHoverPill(
          locale === "vi"
            ? wallLightOnRef.current
              ? "Tắt đèn"
              : "Bật đèn"
            : wallLightOnRef.current
              ? "Turn Off"
              : "Turn On",
          e.clientX,
          e.clientY
        );
        return;
      }
      if (
        (wallArtLeftMesh && raycaster.intersectObject(wallArtLeftMesh, false).length > 0) ||
        (wallArtRightMesh && raycaster.intersectObject(wallArtRightMesh, false).length > 0)
      ) {
        document.body.style.cursor = "pointer";
        setHoverPill(locale === "vi" ? "Xem" : "View", e.clientX, e.clientY);
        return;
      }
      if (raycaster.intersectObject(screenHole, false).length > 0) {
        document.body.style.cursor = "pointer";
        setHoverPill(locale === "vi" ? "Dùng" : "Use", e.clientX, e.clientY);
        return;
      }
      if (
        laptopScreenHole &&
        raycaster.intersectObject(laptopScreenHole, false).length > 0
      ) {
        document.body.style.cursor = "pointer";
        setHoverPill(locale === "vi" ? "Dùng" : "Use", e.clientX, e.clientY);
        return;
      }
      setHoverPill(null);
      if (document.body.style.cursor === "grab" || document.body.style.cursor === "pointer") {
        document.body.style.cursor = "";
      }
    };
    const onCanvasPointerLeave = () => {
      setHoverPill(null);
    };
    const onWindowPointerUp = () => {
      if (!isDraggingCurtain) return;
      if (!curtainDidDrag) {
        curtainOpenTarget = curtainOpenTarget > 0.5 ? 0 : 0.92;
      }
      isDraggingCurtain = false;
      controls.enabled = true;
      document.body.style.cursor = "";
    };
    const onCssPointerUp = (e: PointerEvent) => {
      const mode = cameraModeRef.current;
      if (mode !== "monitor" && mode !== "laptop") return;
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (osMount.contains(targetEl) ||
          laptopOsMount.contains(targetEl) ||
          targetEl.closest?.("[data-workspace-hud='true']") ||
          targetEl.closest?.("[data-dev-studio='true']"))
      ) {
        return;
      }
      lastHoverExitRef.current = Date.now();
      hasEnteredMonitorRef.current = false;
      returningToRoomRef.current = true;
      setCameraMode("room");
    };
    webglRenderer.domElement.addEventListener("pointerdown", onPointerDown);
    webglRenderer.domElement.addEventListener("pointerup", onPointerUp);
    webglRenderer.domElement.addEventListener("pointermove", onCanvasPointerMove);
    webglRenderer.domElement.addEventListener("pointerleave", onCanvasPointerLeave);
    cssRenderer.domElement.addEventListener("pointerup", onCssPointerUp);
    window.addEventListener("pointerup", onWindowPointerUp);

    // GAMING LAPTOP ON THE RIGHT (Real Acer Nitro V15 3D Model via GLTFLoader)
    const laptopGroup = new THREE.Group();
    laptopGroup.position.set(1.48, DESK_TOP_Y, -0.44);
    laptopGroup.rotation.y = -0.38;
    scene.add(laptopGroup);

    // Sleek angled laptop riser stand on the right side of the desk
    const laptopStandPole = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.24, 0.07),
      darkMetalMat
    );
    laptopStandPole.position.set(0, 0.12, -0.05);
    laptopStandPole.castShadow = true;
    laptopGroup.add(laptopStandPole);

    const laptopStandBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.02, 0.34),
      darkMetalMat
    );
    laptopStandBase.position.set(0, 0.01, 0);
    laptopStandBase.castShadow = true;
    laptopGroup.add(laptopStandBase);

    const laptopTiltPivot = new THREE.Group();
    laptopTiltPivot.position.set(0, 0.24, 0.02);
    laptopTiltPivot.rotation.x = 0.24;
    laptopGroup.add(laptopTiltPivot);

    const maxAniso = Math.min(16, webglRenderer.capabilities.getMaxAnisotropy() || 8);
    const isGifUrl = (url: string) =>
      url.toLowerCase().split("?")[0].endsWith(".gif") ||
      url.startsWith("data:image/gif");

    const decodeGifToDataTextures = async (url: string): Promise<THREE.DataTexture[]> => {
      const resp = await fetch(url);
      const buf = await resp.arrayBuffer();
      const gif = parseGIF(buf);
      const frames = decompressFrames(gif, true);
      if (!frames || frames.length === 0) return [];
      const gw = gif.lsd.width || 512;
      const gh = gif.lsd.height || 512;
      const compBuf = new Uint8ClampedArray(gw * gh * 4);
      const out: THREE.DataTexture[] = [];

      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        if (i > 0 && frames[i - 1].disposalType === 2) {
          const prev = frames[i - 1].dims;
          for (let py = 0; py < prev.height; py++) {
            const rowStart = ((prev.top + py) * gw + prev.left) * 4;
            compBuf.fill(0, rowStart, rowStart + prev.width * 4);
          }
        }
        const { left, top, width: fw, height: fh } = f.dims;
        for (let py = 0; py < fh; py++) {
          for (let px = 0; px < fw; px++) {
            const srcIdx = (py * fw + px) * 4;
            const a = f.patch[srcIdx + 3];
            if (a === 0) continue;
            const dstIdx = ((top + py) * gw + (left + px)) * 4;
            compBuf[dstIdx] = f.patch[srcIdx];
            compBuf[dstIdx + 1] = f.patch[srcIdx + 1];
            compBuf[dstIdx + 2] = f.patch[srcIdx + 2];
            compBuf[dstIdx + 3] = a;
          }
        }
        const tex = new THREE.DataTexture(new Uint8Array(compBuf), gw, gh, THREE.RGBAFormat);
        tex.flipY = true;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearFilter;
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
        out.push(tex);
      }
      return out;
    };

    const loadWallPosterTex = (url: string) => {
      const tex = textureLoader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      return tex;
    };

    let wallPosterCharTex: THREE.Texture | null = null;
    let wallPosterBgTex: THREE.Texture | null = null;
    const wallGifFrames: { left: THREE.DataTexture[]; right: THREE.DataTexture[] } = {
      left: [],
      right: [],
    };
    const wallGifIdx = { left: -1, right: -1 };

    // BACK WALL POSTERS (Framed anime & portfolio art, supports static images + animated GIFs)
    const createWallPoster = (w: number, h: number, x: number, y: number) => {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.03),
        darkMetalMat
      );
      frame.position.set(x, y, -1.4);
      frame.castShadow = true;
      scene.add(frame);

      const artMat = new THREE.MeshBasicMaterial();
      const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), artMat);
      art.position.set(x, y, -1.382);
      scene.add(art);
      return { art, artMat };
    };

    const leftPoster = createWallPoster(0.68, 0.9, -1.18, 2.38);
    const rightPoster = createWallPoster(1.04, 0.78, 1.18, 2.38);
    wallArtLeftMesh = leftPoster.art;
    wallArtRightMesh = rightPoster.art;
    const wallArtLeftMat = leftPoster.artMat;
    const wallArtRightMat = rightPoster.artMat;

    const applyWallPosterAsset = (url: string, slot: "left" | "right") => {
      const mat = slot === "left" ? wallArtLeftMat : wallArtRightMat;
      wallGifFrames[slot].forEach((t) => t.dispose());
      wallGifFrames[slot] = [];
      wallGifIdx[slot] = -1;
      if (slot === "left") {
        wallPosterCharTex?.dispose();
        wallPosterCharTex = null;
      } else {
        wallPosterBgTex?.dispose();
        wallPosterBgTex = null;
      }

      if (isGifUrl(url)) {
        void decodeGifToDataTextures(url)
          .then((frames) => {
            const currentUrl = slot === "left" ? activeWallLeftUrl : activeWallRightUrl;
            if (currentUrl !== url || frames.length === 0) {
              frames.forEach((t) => t.dispose());
              return;
            }
            wallGifFrames[slot] = frames;
            wallGifIdx[slot] = 0;
            mat.map = frames[0];
            mat.needsUpdate = true;
          })
          .catch((err) => console.error("Failed to load wall poster GIF:", err));
      } else {
        const tex = loadWallPosterTex(url);
        if (slot === "left") wallPosterCharTex = tex;
        else wallPosterBgTex = tex;
        mat.map = tex;
        mat.needsUpdate = true;
      }
    };

    applyWallPosterAsset(activeWallLeftUrl, "left");
    applyWallPosterAsset(activeWallRightUrl, "right");

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/");
    const gltfLoader = new GLTFLoader(loadingManager);
    gltfLoader.setDRACOLoader(dracoLoader);
    // Load Dual Stereo Speakers GLB
    gltfLoader.load(
      "/models/speaker.glb",
      (gltf) => {
        const spkTemplate = gltf.scene;
        spkTemplate.rotation.y = -Math.PI / 2;
        spkTemplate.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(spkTemplate);
        const rawHeight = rawBox.getSize(new THREE.Vector3()).y || 1;
        spkTemplate.scale.setScalar(0.24 / rawHeight);
        spkTemplate.updateMatrixWorld(true);
        const finalBox = new THREE.Box3().setFromObject(spkTemplate);
        const center = finalBox.getCenter(new THREE.Vector3());
        spkTemplate.position.x -= center.x;
        spkTemplate.position.z -= center.z;
        spkTemplate.position.y -= finalBox.min.y;

        spkTemplate.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        speakerLeftGroup.add(spkTemplate);
        speakerRightGroup.add(spkTemplate.clone(true));
      },
      undefined,
      (err) => {
        console.error("Failed to load speaker model:", err);
      }
    );

    // Load 3D Monitor Stand Model (Iiyama GB2770HSU — isolate Stand_7, strip Monitor_0 panel/screen)
    gltfLoader.load(
      "/models/monitor-stand.glb",
      (gltf) => {
        const standModel = gltf.scene;
        standModel.updateMatrixWorld(true);

        // Strip monitor panel meshes and any triangles weighted to the Monitor_0 bone
        standModel.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mats = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          const isScreenOrPanel = mats.some((m) => {
            const name = m?.name?.toLowerCase() ?? "";
            return (
              name === "screen" ||
              name === "led_light" ||
              name === "material"
            );
          });
          if (isScreenOrPanel) {
            mesh.visible = false;
            return;
          }

          const skinned = child as THREE.SkinnedMesh;
          if (skinned.isSkinnedMesh && skinned.skeleton) {
            const monitorBoneIdx = skinned.skeleton.bones.findIndex(
              (b) => b.name.toLowerCase() === "monitor_0"
            );
            const geo = skinned.geometry;
            const skinIdxAttr = geo.getAttribute("skinIndex");
            const skinWtAttr = geo.getAttribute("skinWeight");
            const indexAttr = geo.getIndex();
            if (monitorBoneIdx !== -1 && skinIdxAttr && skinWtAttr && indexAttr) {
              const isMonitorVert = (vIdx: number) => {
                for (let k = 0; k < 4; k++) {
                  const bone = skinIdxAttr.getComponent(vIdx, k);
                  const weight = skinWtAttr.getComponent(vIdx, k);
                  if (bone === monitorBoneIdx && weight > 0.25) return true;
                }
                return false;
              };
              const oldIdx = indexAttr.array;
              const kept: number[] = [];
              for (let i = 0; i < oldIdx.length; i += 3) {
                const a = oldIdx[i];
                const b = oldIdx[i + 1];
                const c = oldIdx[i + 2];
                if (!isMonitorVert(a) && !isMonitorVert(b) && !isMonitorVert(c)) {
                  kept.push(a, b, c);
                }
              }
              const nextGeo = geo.clone();
              nextGeo.setIndex(kept);
              nextGeo.computeBoundingBox();
              nextGeo.computeBoundingSphere();
              skinned.geometry = nextGeo;
            }
          }
        });

        // Face +Z (model's original front is +X)
        standModel.rotation.y = -Math.PI / 2;

        const computeStandBox = () => {
          standModel.updateMatrixWorld(true);
          const box = new THREE.Box3();
          standModel.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh || !mesh.visible) return;
            const skinned = child as THREE.SkinnedMesh;
            if (skinned.isSkinnedMesh && skinned.skeleton) {
              skinned.skeleton.update();
            }
            const geo = mesh.geometry;
            if (!geo) return;
            const posAttr = geo.getAttribute("position");
            const idxAttr = geo.getIndex();
            if (!posAttr) return;
            if (idxAttr) {
              const arr = idxAttr.array;
              const v = new THREE.Vector3();
              for (let i = 0; i < arr.length; i++) {
                if (skinned.isSkinnedMesh) {
                  skinned.getVertexPosition(arr[i], v);
                } else {
                  v.fromBufferAttribute(posAttr, arr[i]);
                }
                v.applyMatrix4(mesh.matrixWorld);
                box.expandByPoint(v);
              }
            } else {
              box.expandByObject(mesh);
            }
          });
          return box;
        };

        const rawBox = computeStandBox();
        const rawHeight = rawBox.getSize(new THREE.Vector3()).y || 1;
        // Scale so stand reaches from desk (y=0.802) up behind VSP rear box (y≈1.58)
        standModel.scale.setScalar(0.78 / rawHeight);

        const finalBox = computeStandBox();
        const center = finalBox.getCenter(new THREE.Vector3());
        standModel.position.x -= center.x;
        standModel.position.z -= center.z;
        standModel.position.y -= finalBox.min.y;

        standModel.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh && mesh.visible) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;
          }
        });

        monitorStandGroup.add(standModel);
      },
      undefined,
      (err) => {
        console.error("Failed to load monitor stand model:", err);
      }
    );

    // Load 3D Alarm Clock Model
    gltfLoader.load(
      "/models/alarm-clock.glb",
      (gltf) => {
        const clockModel = gltf.scene;
        const cBox = new THREE.Box3().setFromObject(clockModel);
        const cSize = cBox.getSize(new THREE.Vector3());
        const scale = 0.16 / (cSize.y || 1);
        clockModel.scale.setScalar(scale);

        const finalBox = new THREE.Box3().setFromObject(clockModel);
        const center = finalBox.getCenter(new THREE.Vector3());
        clockModel.position.x -= center.x;
        clockModel.position.z -= center.z;
        clockModel.position.y -= finalBox.min.y;

        clockModel.traverse((c) => {
          const m = c as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
            const mats = Array.isArray(m.material)
              ? m.material
              : [m.material];
            for (const mat of mats) {
              if (mat && mat.name === "material") {
                const std = mat as THREE.MeshStandardMaterial;
                std.map = alarmClockTex;
                std.emissiveMap = alarmClockTex;
                std.emissive = new THREE.Color("#7dd3fc");
                std.emissiveIntensity = 1.4;
                std.needsUpdate = true;
                alarmClockMat = std;
              }
            }
          }
        });

        alarmClockGroup.add(clockModel);
      },
      undefined,
      (err) => {
        console.error("Failed to load alarm-clock model:", err);
      }
    );

    // Load Real 3D Christmas Tree
    gltfLoader.load(
      "/models/christmas-tree.glb",
      (gltf) => {
        const treeModel = gltf.scene;
        const tBox = new THREE.Box3().setFromObject(treeModel);
        const tSize = tBox.getSize(new THREE.Vector3());
        const scale = 2.25 / (tSize.y || 1);
        treeModel.scale.setScalar(scale);

        const finalBox = new THREE.Box3().setFromObject(treeModel);
        const center = finalBox.getCenter(new THREE.Vector3());
        treeModel.position.x -= center.x;
        treeModel.position.z -= center.z;
        treeModel.position.y -= finalBox.min.y;

        treeModel.traverse((c) => {
          const m = c as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });

        treeGroup.add(treeModel);
      },
      undefined,
      (err) => {
        console.error("Failed to load christmas-tree model:", err);
      }
    );

    // Load Real MiSide Carpet (BigCarpet_135)
    gltfLoader.load(
      "/models/miside-carpet.glb",
      (gltf) => {
        const carpet = gltf.scene;
        const box = new THREE.Box3().setFromObject(carpet);
        const size = box.getSize(new THREE.Vector3());
        const horizMax = Math.max(size.x, size.z) || 1;
        const scale = 3.15 / horizMax;
        carpet.scale.setScalar(scale);
        if (size.z > size.x) {
          carpet.rotation.y = Math.PI / 2;
        }
        const scaledBox = new THREE.Box3().setFromObject(carpet);
        const center = scaledBox.getCenter(new THREE.Vector3());
        carpet.position.x += 0.06 - center.x;
        carpet.position.z += 0.92 - center.z;
        carpet.position.y += 0.005 - scaledBox.min.y;
        carpet.traverse((c) => {
          const m = c as THREE.Mesh;
          if (m.isMesh) {
            m.receiveShadow = true;
            m.castShadow = false;
          }
        });
        scene.add(carpet);
      },
      undefined,
      (err) => console.error("Failed to load miside-carpet model:", err)
    );

    // Load Real MiSide Potted Plant (Plant 1_249) in the left corner
    gltfLoader.load(
      "/models/miside-plant-v2.glb",
      (gltf) => {
        const plant = gltf.scene;
        const box = new THREE.Box3().setFromObject(plant);
        const size = box.getSize(new THREE.Vector3());
        const scale = 0.98 / (size.y || 1);
        plant.scale.setScalar(scale);
        const scaledBox = new THREE.Box3().setFromObject(plant);
        const center = scaledBox.getCenter(new THREE.Vector3());
        plant.position.x += -2.52 - center.x;
        plant.position.z += -0.58 - center.z;
        plant.position.y += 0 - scaledBox.min.y;
        plant.traverse((c) => {
          const m = c as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => {
              if (mat) {
                mat.side = THREE.DoubleSide;
                mat.needsUpdate = true;
              }
            });
          }
        });
        scene.add(plant);

        // Wrap the pot outer wall with a clean tapered sleeve so stems never clip through
        plant.updateMatrixWorld(true);
        const potBotPts: THREE.Vector3[] = [];
        const vTmp = new THREE.Vector3();
        plant.traverse((c) => {
          const m = c as THREE.Mesh;
          if (!m.isMesh || !m.geometry) return;
          const posAttr = m.geometry.attributes.position;
          if (!posAttr) return;
          for (let i = 0; i < posAttr.count; i++) {
            vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(m.matrixWorld);
            if (vTmp.y < 0.04) {
              potBotPts.push(vTmp.clone());
            }
          }
        });
        if (potBotPts.length > 0) {
          let sumX = 0;
          let sumZ = 0;
          for (const p of potBotPts) {
            sumX += p.x;
            sumZ += p.z;
          }
          const potCx = sumX / potBotPts.length;
          const potCz = sumZ / potBotPts.length;
          let botR = 0;
          for (const p of potBotPts) {
            const r = Math.hypot(p.x - potCx, p.z - potCz);
            if (r > botR) botR = r;
          }
          const potH = 0.34;
          let topR = botR * 1.22;
          // Refine topR from vertices near pot rim height
          let maxRimR = 0;
          plant.traverse((c) => {
            const m = c as THREE.Mesh;
            if (!m.isMesh || !m.geometry) return;
            const posAttr = m.geometry.attributes.position;
            if (!posAttr) return;
            for (let i = 0; i < posAttr.count; i++) {
              vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(m.matrixWorld);
              if (vTmp.y >= 0.29 && vTmp.y <= 0.35) {
                const r = Math.hypot(vTmp.x - potCx, vTmp.z - potCz);
                if (r < botR * 1.50 && r > maxRimR) maxRimR = r;
              }
            }
          });
          if (maxRimR > botR * 0.9) topR = maxRimR;

          const sleeve = new THREE.Mesh(
            new THREE.CylinderGeometry(topR + 0.015, botR + 0.008, potH, 32, 1, true),
            new THREE.MeshStandardMaterial({
              color: "#d4cdc5",
              roughness: 0.65,
              metalness: 0.04,
              side: THREE.DoubleSide,
            })
          );
          sleeve.position.set(potCx, potH / 2 + 0.001, potCz);
          sleeve.castShadow = true;
          sleeve.receiveShadow = true;
          scene.add(sleeve);
        }
      },
      undefined,
      (err) => console.error("Failed to load miside-plant model:", err)
    );

    // Load Real MiSide Air Conditioner (Conder_148) above the left window
    gltfLoader.load(
      "/models/miside-ac.glb",
      (gltf) => {
        const ac = gltf.scene;
        const box = new THREE.Box3().setFromObject(ac);
        const size = box.getSize(new THREE.Vector3());
        const width = Math.max(size.x, size.z) || 1;
        const scale = 1.32 / width;
        ac.scale.setScalar(scale);
        if (size.x > size.z) {
          ac.rotation.y = Math.PI / 2;
        }
        const scaledBox = new THREE.Box3().setFromObject(ac);
        const center = scaledBox.getCenter(new THREE.Vector3());
        ac.position.x += -2.99 - scaledBox.min.x;
        ac.position.y += 3.24 - center.y;
        ac.position.z += 0.92 - center.z;
        ac.traverse((c) => {
          const m = c as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
        scene.add(ac);
      },
      undefined,
      (err) => console.error("Failed to load miside-ac model:", err)
    );

    // Load Real 3D Christmas Decorations (Santa, Snowman, Bow, Stocking, Candy Cane, Baubles)
    gltfLoader.load(
      "/models/christmas-decor.glb",
      (gltf) => {
        const decorRoot = gltf.scene;

        const placeProp = (
          nodeName: string,
          targetHeight: number,
          pos: [number, number, number],
          rotY = 0,
          parent: THREE.Object3D = christmasGroup
        ) => {
          const node = decorRoot.getObjectByName(nodeName);
          if (!node) return;
          const clone = node.clone(true);
          clone.position.set(0, 0, 0);
          clone.rotation.set(0, 0, 0);
          clone.scale.set(1, 1, 1);

          const wrap = new THREE.Group();
          wrap.add(clone);
          wrap.updateMatrixWorld(true);

          const box = new THREE.Box3().setFromObject(wrap);
          const size = box.getSize(new THREE.Vector3());
          const scale = targetHeight / (size.y || 1);
          wrap.scale.setScalar(scale);
          wrap.updateMatrixWorld(true);

          const fBox = new THREE.Box3().setFromObject(wrap);
          const center = fBox.getCenter(new THREE.Vector3());
          wrap.position.set(-center.x, -fBox.min.y, -center.z);

          const holder = new THREE.Group();
          holder.position.set(pos[0], pos[1], pos[2]);
          holder.rotation.y = rotY;
          holder.add(wrap);

          holder.traverse((c) => {
            const m = c as THREE.Mesh;
            if (m.isMesh) {
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });
          parent.add(holder);
        };

        // Snowman on left desk near Miku & PC, Santa on desk near LED clock
        placeProp("WBA_Decoration_SnowmanOrnament", 0.17, [-1.34, DESK_TOP_Y, -0.02], 0.35);
        placeProp("WBA_Decoration_SantaOrnament", 0.17, [1.02, DESK_TOP_Y, -0.52], -0.25);
      },
      undefined,
      (err) => {
        console.error("Failed to load christmas-decor model:", err);
      }
    );

    const applyMatteFinish = (
      root: THREE.Object3D,
      roughness = 0.86,
      metalness = 0.08,
      envMapIntensity = 0.15
    ) => {
      root.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        for (const mat of mats) {
          if (!mat) continue;
          const std = mat as THREE.MeshStandardMaterial;
          if (std.transparent && std.opacity < 0.95) continue;
          std.roughnessMap = null;
          std.metalnessMap = null;
          std.roughness = roughness;
          std.metalness = metalness;
          std.envMapIntensity = envMapIntensity;
          std.needsUpdate = true;
        }
      });
    };

    // Load Gaming Keyboard GLB
    gltfLoader.load(
      "/models/keyboard.glb",
      (gltf) => {
        const kbModel = gltf.scene;
        kbModel.rotation.y = -Math.PI / 2;
        kbModel.updateMatrixWorld(true);
        const alignedBox = new THREE.Box3().setFromObject(kbModel);
        const alignedWidth = alignedBox.getSize(new THREE.Vector3()).x || 1;
        kbModel.scale.setScalar(0.9 / alignedWidth);
        kbModel.updateMatrixWorld(true);

        const finalBox = new THREE.Box3().setFromObject(kbModel);
        const center = finalBox.getCenter(new THREE.Vector3());
        kbModel.position.x -= center.x;
        kbModel.position.z -= center.z;
        kbModel.position.y -= finalBox.min.y;

        applyMatteFinish(kbModel, 0.88, 0.05, 0.12);

        kbGroup.add(kbModel);
      },
      undefined,
      (err) => {
        console.error("Failed to load keyboard model:", err);
      }
    );

    const pcGroup = new THREE.Group();
    pcGroup.position.set(-1.44, DESK_TOP_Y, -0.72);
    pcGroup.rotation.y = 0.16;
    scene.add(pcGroup);

    // MiSide Decor Helper (Desk, PC Case Top, and Walls) with Box3 auto-orientation
    const placeGlbDecor = (opts: {
      url: string;
      targetSize: number;
      axis?: "y" | "maxXZ" | "maxXY";
      orient?: "flatDesk" | "flatWall" | "upright";
      pos: [number, number, number];
      rotY?: number;
      parent?: THREE.Object3D;
      alignMinZ?: boolean;
      alignMinX?: boolean;
      colorOverride?: string;
      onLoaded?: (holder: THREE.Group, worldBox: THREE.Box3) => void;
    }) => {
      gltfLoader.load(
        opts.url,
        (gltf) => {
          const obj = gltf.scene;
          const rotWrap = new THREE.Group();
          rotWrap.add(obj);
          rotWrap.updateMatrixWorld(true);

          if (opts.orient) {
            const b0 = new THREE.Box3().setFromObject(rotWrap);
            const s0 = b0.getSize(new THREE.Vector3());
            if (opts.orient === "flatDesk") {
              // Make thinnest axis become Y (lying flat on desk)
              if (s0.z <= s0.x && s0.z <= s0.y) {
                rotWrap.rotation.x = -Math.PI / 2;
              } else if (s0.x <= s0.y && s0.x <= s0.z) {
                rotWrap.rotation.z = Math.PI / 2;
              }
            } else if (opts.orient === "flatWall") {
              // Make thinnest axis become Z (lying flat against back wall)
              if (s0.x <= s0.y && s0.x <= s0.z) {
                rotWrap.rotation.y = -Math.PI / 2;
              } else if (s0.y <= s0.x && s0.y <= s0.z) {
                rotWrap.rotation.x = Math.PI / 2;
              }
            } else if (opts.orient === "upright") {
              // Make longest axis become Y (standing upright)
              if (s0.z >= s0.x && s0.z >= s0.y) {
                rotWrap.rotation.x = -Math.PI / 2;
              } else if (s0.x >= s0.y && s0.x >= s0.z) {
                rotWrap.rotation.z = Math.PI / 2;
              }
            }
          }

          const wrap = new THREE.Group();
          wrap.add(rotWrap);
          if (opts.rotY) wrap.rotation.y = opts.rotY;
          wrap.updateMatrixWorld(true);

          const rawBox = new THREE.Box3().setFromObject(wrap);
          const rawSize = rawBox.getSize(new THREE.Vector3());
          const refDim =
            opts.axis === "maxXZ"
              ? Math.max(rawSize.x, rawSize.z) || 1
              : opts.axis === "maxXY"
                ? Math.max(rawSize.x, rawSize.y) || 1
                : rawSize.y || 1;
          wrap.scale.setScalar(opts.targetSize / refDim);
          wrap.updateMatrixWorld(true);

          const box = new THREE.Box3().setFromObject(wrap);
          const center = box.getCenter(new THREE.Vector3());
          wrap.position.set(
            opts.alignMinX ? -box.min.x : -center.x,
            -box.min.y,
            opts.alignMinZ ? -box.min.z : -center.z
          );

          const holder = new THREE.Group();
          holder.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
          holder.add(wrap);
          holder.traverse((c) => {
            const m = c as THREE.Mesh;
            if (m.isMesh) {
              m.castShadow = true;
              m.receiveShadow = true;
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              mats.forEach((mat) => {
                if (!mat) return;
                if (mat.transparent && mat.opacity === 0) {
                  mat.transparent = false;
                  mat.opacity = 1;
                }
                if (opts.colorOverride && "color" in mat && (mat as THREE.MeshStandardMaterial).color) {
                  (mat as THREE.MeshStandardMaterial).color.set(opts.colorOverride);
                }
              });
            }
          });
          (opts.parent ?? scene).add(holder);
          if (opts.onLoaded) {
            holder.updateMatrixWorld(true);
            opts.onLoaded(holder, new THREE.Box3().setFromObject(holder));
          }
        },
        undefined,
        (err) => console.error(`Failed to load ${opts.url}:`, err)
      );
    };

    const pcCaseTopY = 0.03 + 0.79;
    // 1. On top of PC Case
    placeGlbDecor({ url: "/models/miside-cactus.glb", targetSize: 0.19, pos: [0, pcCaseTopY, -0.15], parent: pcGroup });
    placeGlbDecor({ url: "/models/miside-airplane.glb", targetSize: 0.22, axis: "maxXZ", pos: [0, pcCaseTopY - 0.032, 0.15], rotY: 0.45, parent: pcGroup });

    // 2. On the Desk
    placeGlbDecor({
      url: "/models/miside-coffee.glb",
      targetSize: 0.14,
      pos: [-0.88, DESK_TOP_Y, -0.16],
      rotY: -0.4,
      onLoaded: (holder) => {
        let mugMesh: THREE.Mesh | null = null;
        holder.traverse((c) => {
          if ((c as THREE.Mesh).isMesh && !mugMesh) mugMesh = c as THREE.Mesh;
        });
        if (!mugMesh) return;
        (mugMesh as THREE.Mesh).updateMatrixWorld(true);
        // Raw mug bowl center is (0, 0, z) with outer radius ~0.0485 and height 0.111
        const liquidCenter = new THREE.Vector3(0, 0, 0.088).applyMatrix4((mugMesh as THREE.Mesh).matrixWorld);
        const coffeeLiquid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.050, 0.050, 0.004, 28),
          new THREE.MeshStandardMaterial({
            color: "#3b1f12",
            roughness: 0.14,
            metalness: 0.06,
          })
        );
        coffeeLiquid.position.copy(liquidCenter);
        coffeeLiquid.receiveShadow = true;
        scene.add(coffeeLiquid);
      },
    });

    // 3. On the Walls (Shelf moved clear of curtain, with books on top)
    placeGlbDecor({
      url: "/models/miside-shelf.glb",
      targetSize: 0.72,
      axis: "maxXZ",
      pos: [-2.99, 1.98, -0.92],
      rotY: Math.PI / 2,
      alignMinZ: true,
      onLoaded: (_holder, worldBox) => {
        const shelfTopY = worldBox.min.y + 0.142;
        const shelfCenterX = (worldBox.min.x + worldBox.max.x) / 2;
        const shelfCenterZ = (worldBox.min.z + worldBox.max.z) / 2;
        const booksGroup = new THREE.Group();
        booksGroup.position.set(shelfCenterX, shelfTopY, shelfCenterZ);

        const bookSpecs = [
          { w: 0.175, h: 0.27, t: 0.044, z: -0.24, color: "#e11d48", tilt: 0 },
          { w: 0.17, h: 0.25, t: 0.040, z: -0.195, color: "#2563eb", tilt: 0 },
          { w: 0.18, h: 0.28, t: 0.046, z: -0.148, color: "#f59e0b", tilt: 0 },
          { w: 0.165, h: 0.24, t: 0.038, z: -0.104, color: "#8b5cf6", tilt: 0 },
          { w: 0.175, h: 0.265, t: 0.042, z: -0.060, color: "#0ea5e9", tilt: 0 },
          { w: 0.165, h: 0.245, t: 0.038, z: 0.005, color: "#10b981", tilt: 0.22 },
        ];
        const pagesMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.85 });
        bookSpecs.forEach((b) => {
          const book = new THREE.Group();
          const coverMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.55 });
          const cover = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.t), coverMat);
          cover.position.y = b.h / 2;
          cover.castShadow = true;
          cover.receiveShadow = true;
          book.add(cover);
          const pages = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.012, b.h - 0.014, b.t - 0.010), pagesMat);
          pages.position.set(0.007, b.h / 2, 0);
          book.add(pages);
          const tiltYOffset = b.tilt ? Math.sin(Math.abs(b.tilt)) * (b.t / 2) + 0.002 : 0;
          book.position.set(0, tiltYOffset, b.z);
          book.rotation.x = b.tilt;
          booksGroup.add(book);
        });

        // 2 larger books stacked flat on the right side of the shelf
        const flatStack = [
          { w: 0.18, h: 0.24, t: 0.042, y: 0.021, z: 0.17, rotY: 0.08, color: "#ec4899" },
          { w: 0.165, h: 0.22, t: 0.036, y: 0.060, z: 0.17, rotY: -0.14, color: "#14b8a6" },
        ];
        flatStack.forEach((b) => {
          const book = new THREE.Group();
          const coverMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.55 });
          const cover = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.t, b.h), coverMat);
          cover.castShadow = true;
          cover.receiveShadow = true;
          book.add(cover);
          const pages = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.012, b.t - 0.010, b.h - 0.014), pagesMat);
          pages.position.set(0.007, 0, 0);
          book.add(pages);
          book.position.set(0, b.y, b.z);
          book.rotation.y = b.rotY;
          booksGroup.add(book);
        });

        scene.add(booksGroup);
      },
    });

    // Build Tecware Nexus M White Outer Chassis (height = 2/3 of main VSP monitor above desk)
    const caseW = 0.36;
    const caseH = 0.79;
    const caseFeetH = 0.03;
    const caseD = 0.68;
    const caseWhiteMat = new THREE.MeshStandardMaterial({
      color: "#f1f5f9",
      roughness: 0.38,
      metalness: 0.06,
    });
    const caseBlackMat = new THREE.MeshStandardMaterial({
      color: "#111827",
      roughness: 0.55,
      metalness: 0.18,
    });
    const slattedVentTex = createSlattedVentTexture();
    slattedVentTex.anisotropy = maxAniso;
    slattedVentTex.minFilter = THREE.LinearMipmapLinearFilter;
    slattedVentTex.magFilter = THREE.LinearFilter;
    const dustFilterTex = createDustFilterTexture();
    const topIoTex = createTopIoTexture();
    const glassCautionTex = createGlassCautionTexture();

    // 4 rubber feet
    const footGeo = new THREE.CylinderGeometry(0.03, 0.034, caseFeetH, 12);
    [
      [-caseW * 0.36, -caseD * 0.38],
      [caseW * 0.36, -caseD * 0.38],
      [-caseW * 0.36, caseD * 0.38],
      [caseW * 0.36, caseD * 0.38],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footGeo, caseBlackMat);
      foot.position.set(fx, caseFeetH / 2, fz);
      foot.castShadow = true;
      pcGroup.add(foot);
    });

    // Clean solid white front panel (Tecware Nexus M style)
    const frontPanel = new THREE.Mesh(
      new THREE.BoxGeometry(caseW, caseH, 0.036),
      caseWhiteMat
    );
    frontPanel.position.set(0, caseFeetH + caseH / 2, caseD / 2 - 0.018);
    frontPanel.castShadow = true;
    frontPanel.receiveShadow = true;
    pcGroup.add(frontPanel);

    // Side slatted intake vent strictly on the solid white side (+X plane, never bleeding onto front)
    const ventMat = new THREE.MeshStandardMaterial({
      map: slattedVentTex,
      roughness: 0.6,
      metalness: 0.1,
      side: THREE.FrontSide,
    });
    const ventStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.032, caseH - 0.02),
      ventMat
    );
    ventStrip.rotation.y = Math.PI / 2;
    ventStrip.position.set(
      caseW / 2 + 0.001,
      caseFeetH + caseH / 2,
      caseD / 2 - 0.018
    );
    pcGroup.add(ventStrip);

    // Top white panel + flush black magnetic dust filter + front-top I/O bar
    const topPanel = new THREE.Mesh(
      new THREE.BoxGeometry(caseW, 0.028, caseD),
      caseWhiteMat
    );
    topPanel.position.set(0, caseFeetH + caseH - 0.014, 0);
    topPanel.castShadow = true;
    topPanel.receiveShadow = true;
    pcGroup.add(topPanel);

    const topFilterPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(caseW * 0.64, caseD * 0.56),
      new THREE.MeshStandardMaterial({
        map: dustFilterTex,
        roughness: 0.85,
        metalness: 0.1,
      })
    );
    topFilterPlane.rotation.x = -Math.PI / 2;
    topFilterPlane.position.set(0, caseFeetH + caseH + 0.001, -caseD * 0.05);
    pcGroup.add(topFilterPlane);

    const topIoPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(caseW * 0.94, 0.072),
      new THREE.MeshStandardMaterial({
        map: topIoTex,
        roughness: 0.5,
        metalness: 0.15,
      })
    );
    topIoPlane.rotation.x = -Math.PI / 2;
    topIoPlane.position.set(0, caseFeetH + caseH + 0.001, caseD / 2 - 0.044);
    pcGroup.add(topIoPlane);

    // Bottom floor, right solid white panel, dark rear panel, and frosted tempered glass on the LEFT (-X)
    const bottomPanel = new THREE.Mesh(
      new THREE.BoxGeometry(caseW, 0.024, caseD),
      caseWhiteMat
    );
    bottomPanel.position.set(0, caseFeetH + 0.012, 0);
    pcGroup.add(bottomPanel);

    const rightSidePanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, caseH, caseD),
      caseWhiteMat
    );
    rightSidePanel.position.set(caseW / 2 - 0.012, caseFeetH + caseH / 2, 0);
    rightSidePanel.castShadow = true;
    rightSidePanel.receiveShadow = true;
    pcGroup.add(rightSidePanel);

    const rearPanel = new THREE.Mesh(
      new THREE.BoxGeometry(caseW - 0.02, caseH - 0.02, 0.024),
      caseBlackMat
    );
    rearPanel.position.set(0, caseFeetH + caseH / 2, -caseD / 2 + 0.012);
    rearPanel.castShadow = true;
    pcGroup.add(rearPanel);

    // Left-side Frosted / Smoked Tempered Glass Panel (-X) hiding interior completely
    const glassX = -caseW / 2 + 0.004;
    const glassPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, caseH - 0.04, caseD - 0.04),
      new THREE.MeshStandardMaterial({
        color: "#1e293b",
        roughness: 0.36,
        metalness: 0.18,
      })
    );
    glassPanel.position.set(glassX, caseFeetH + caseH / 2, 0);
    glassPanel.castShadow = true;
    glassPanel.receiveShadow = true;
    pcGroup.add(glassPanel);

    // Black tempered glass border strips
    const borderThick = 0.048;
    const topGlassBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, borderThick, caseD - 0.01),
      caseBlackMat
    );
    topGlassBorder.position.set(glassX - 0.002, caseFeetH + caseH - borderThick / 2 - 0.005, 0);
    pcGroup.add(topGlassBorder);

    const botGlassBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, borderThick, caseD - 0.01),
      caseBlackMat
    );
    botGlassBorder.position.set(glassX - 0.002, caseFeetH + borderThick / 2 + 0.005, 0);
    pcGroup.add(botGlassBorder);

    const frontGlassBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, caseH - 0.01, borderThick),
      caseBlackMat
    );
    frontGlassBorder.position.set(glassX - 0.002, caseFeetH + caseH / 2, caseD / 2 - borderThick / 2 - 0.005);
    pcGroup.add(frontGlassBorder);

    const backGlassBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, caseH - 0.01, borderThick),
      caseBlackMat
    );
    backGlassBorder.position.set(glassX - 0.002, caseFeetH + caseH / 2, -caseD / 2 + borderThick / 2 + 0.005);
    pcGroup.add(backGlassBorder);

    // 4 black thumbscrews + small caution sticker on left tempered glass
    const screwGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.016, 10);
    [
      [caseFeetH + 0.048, -caseD / 2 + 0.048],
      [caseFeetH + 0.048, caseD / 2 - 0.048],
      [caseFeetH + caseH - 0.048, -caseD / 2 + 0.048],
      [caseFeetH + caseH - 0.048, caseD / 2 - 0.048],
    ].forEach(([sy, sz]) => {
      const screw = new THREE.Mesh(screwGeo, caseBlackMat);
      screw.rotation.z = Math.PI / 2;
      screw.position.set(glassX - 0.007, sy, sz);
      pcGroup.add(screw);
    });

    const cautionSticker = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 0.11),
      new THREE.MeshBasicMaterial({ map: glassCautionTex })
    );
    cautionSticker.rotation.y = -Math.PI / 2;
    cautionSticker.position.set(glassX - 0.01, caseFeetH + caseH - 0.13, -caseD / 2 + 0.12);
    pcGroup.add(cautionSticker);

    // Load Office Chair GLB rotated 75 degrees in front of the desk
    gltfLoader.load(
      "/models/office-chair.glb",
      (gltf) => {
        const chair = gltf.scene;
        chair.traverse((child) => {
          const m = child as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
        chair.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(chair);
        const rawH = rawBox.getSize(new THREE.Vector3()).y || 1;
        chair.scale.setScalar(1.78 / rawH);
        chair.updateMatrixWorld(true);
        const finalBox = new THREE.Box3().setFromObject(chair);
        const c = finalBox.getCenter(new THREE.Vector3());
        chair.position.x -= c.x;
        chair.position.z -= c.z;
        chair.position.y -= finalBox.min.y;

        const chairGroup = new THREE.Group();
        chairGroup.position.set(0.28, 0, 0.88);
        chairGroup.rotation.y = THREE.MathUtils.degToRad(235);
        chairGroup.add(chair);
        scene.add(chairGroup);
      },
      undefined,
      (err) => {
        console.error("Failed to load office chair model:", err);
      }
    );

    // Load A4Tech Bloody V7 Gaming Mouse GLB
    gltfLoader.load(
      "/models/a4tech-mouse.glb",
      (gltf) => {
        const mouseRoot = gltf.scene;
        mouseRoot.traverse((child) => {
          const m = child as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
        mouseRoot.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(mouseRoot);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const maxHoriz = Math.max(rawSize.x, rawSize.z) || 1;
        mouseRoot.scale.setScalar(0.22 / maxHoriz);
        mouseRoot.updateMatrixWorld(true);
        const finalBox = new THREE.Box3().setFromObject(mouseRoot);
        const center = finalBox.getCenter(new THREE.Vector3());
        mouseRoot.position.x -= center.x;
        mouseRoot.position.z -= center.z;
        mouseRoot.position.y -= finalBox.min.y;
        mouseGroup.add(mouseRoot);
      },
      undefined,
      (err) => {
        console.error("Failed to load a4tech-mouse model:", err);
      }
    );

    gltfLoader.load(
      "/models/nitro-v15.glb",
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const maxHorizontal = Math.max(size.x, size.z) || 1;
        const targetWidth = 1.05;
        const scale = targetWidth / maxHorizontal;
        model.scale.setScalar(scale);

        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = scaledBox.getCenter(new THREE.Vector3());
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= scaledBox.min.y;

        let displayMesh: THREE.Mesh | null = null;
        model.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];

            let isTransparentMesh = false;
            if (mesh.name.toLowerCase().includes("back")) {
              mesh.visible = false;
            }
            for (const mat of mats) {
              if (!mat) continue;
              if (mat.name === "back (1)") {
                mesh.visible = false;
                isTransparentMesh = true;
              } else if (mat.name === "Glass") {
                mesh.visible = false;
                isTransparentMesh = true;
              } else if (mat.transparent) {
                mat.depthWrite = false;
                mat.side = THREE.DoubleSide;
                isTransparentMesh = true;
              } else {
                mat.side = THREE.DoubleSide;
                if (mat.name === "Display") {
                  displayMesh = mesh;
                }
              }
            }

            mesh.castShadow = !isTransparentMesh;
            mesh.receiveShadow = true;
          }
        });

        laptopTiltPivot.add(model);

        // Attach Nitro V15 back-lid graphic cleanly onto the back of the lid
        if (displayMesh) {
          const disp = displayMesh as THREE.Mesh;
          laptopTiltPivot.updateMatrixWorld(true);
          const dispBox = new THREE.Box3().setFromObject(disp);
          const invTilt = new THREE.Matrix4()
            .copy(laptopTiltPivot.matrixWorld)
            .invert();
          dispBox.applyMatrix4(invTilt);
          const dispSize = dispBox.getSize(new THREE.Vector3());
          const dispCenter = dispBox.getCenter(new THREE.Vector3());

          // Compute exact tilted front plane of Nitro V15 display in laptopTiltPivot local space
          const toTilt = new THREE.Matrix4().multiplyMatrices(
            invTilt,
            disp.matrixWorld
          );
          const posAttr = disp.geometry.attributes.position;
          let tiltX = 0;
          const planeW = dispSize.x;
          let planeH = dispSize.y;

          if (posAttr && posAttr.count > 0) {
            const v = new THREE.Vector3();
            let topZSum = 0,
              topYSum = 0,
              topCount = 0;
            let botZSum = 0,
              botYSum = 0,
              botCount = 0;
            const topThresh = dispBox.max.y - dispSize.y * 0.15;
            const botThresh = dispBox.min.y + dispSize.y * 0.15;

            for (let i = 0; i < posAttr.count; i++) {
              v.fromBufferAttribute(posAttr, i).applyMatrix4(toTilt);
              if (v.y >= topThresh) {
                topZSum += v.z;
                topYSum += v.y;
                topCount++;
              } else if (v.y <= botThresh) {
                botZSum += v.z;
                botYSum += v.y;
                botCount++;
              }
            }

            if (topCount > 0 && botCount > 0) {
              const dy = topYSum / topCount - botYSum / botCount;
              const dz = topZSum / topCount - botZSum / botCount;
              if (dy > 0.01) {
                tiltX = Math.atan2(dz, dy);
                planeH = Math.hypot(dy, dz);
              }
            }
          }

          const planeQuat = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(tiltX, 0, 0)
          );
          const avgNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(
            planeQuat
          );
          const screenPos = dispCenter
            .clone()
            .addScaledVector(avgNormal, 0.007);

          // Hide original Nitro display mesh so it never occludes the CSS3D IKKUN.OS screen
          disp.visible = false;

          // Mount IKKUN.OS CSS3D screen + WebGL texture/hole-punch flush onto Nitro V15 display
          const laptopCssObject = new CSS3DObject(laptopOsMount);
          laptopCssObject.scale.set(
            (planeW * 0.96) / 1280,
            (planeH * 0.95) / 800,
            1
          );
          laptopCssObject.position.copy(screenPos);
          laptopCssObject.quaternion.copy(planeQuat);
          laptopCssObject.visible = false;
          laptopTiltPivot.add(laptopCssObject);
          laptopCssObj = laptopCssObject;
          markCssDirty();

          laptopScreenHole = new THREE.Mesh(
            new THREE.PlaneGeometry(planeW * 0.96, planeH * 0.95),
            new THREE.MeshBasicMaterial({
              color: 0x0b0e1d,
              opacity: 1,
              blending: THREE.NormalBlending,
              side: THREE.FrontSide,
              polygonOffset: true,
              polygonOffsetFactor: -4,
              polygonOffsetUnits: -4,
            })
          );
          laptopScreenHole.position.copy(screenPos);
          laptopScreenHole.quaternion.copy(planeQuat);
          laptopScreenHole.renderOrder = 10;
          laptopTiltPivot.add(laptopScreenHole);

          laptopTiltPivot.updateMatrixWorld(true);
          laptopScreenHole.getWorldPosition(laptopTarget);
          const laptopNormal = new THREE.Vector3(0, 0, 1).transformDirection(
            laptopScreenHole.matrixWorld
          );
          laptopCamPos
            .copy(laptopTarget)
            .addScaledVector(laptopNormal, 1.12);
        }
      },
      undefined,
      (err) => {
        console.error("Failed to load Nitro V15 model:", err);
      }
    );

    // Standee image / animated GIF (hỗ trợ .jpg, .png, hoặc .gif)
    const STANDEE_IMAGE_URL = "/images/character/mascot.gif";
    const isStandeeGif =
      STANDEE_IMAGE_URL.toLowerCase().endsWith(".gif") ||
      STANDEE_IMAGE_URL.startsWith("data:image/gif");

    const standeeMat = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });

    let standeeTex: THREE.Texture | null = null;
    const standeeTextures: THREE.Texture[] = [];
    const standeeFrameMeshes: THREE.Mesh[] = [];
    let standeeGifIdx = -1;

    const mikuGroup = new THREE.Group();
    mikuGroup.position.set(-1.02, DESK_TOP_Y + 0.008, -0.74);
    mikuGroup.rotation.y = 0.25;
    scene.add(mikuGroup);

    const mikuAcrylic = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.29),
      standeeMat
    );
    mikuAcrylic.position.y = 0.145;
    mikuGroup.add(mikuAcrylic);

    if (isStandeeGif) {
      mikuAcrylic.visible = false;
      void (async () => {
        try {
          const resp = await fetch(STANDEE_IMAGE_URL);
          const buf = await resp.arrayBuffer();
          const gif = parseGIF(buf);
          const frames = decompressFrames(gif, true);
          if (!frames || frames.length === 0) return;

          const gw = gif.lsd.width || 512;
          const gh = gif.lsd.height || 512;
          const compBuf = new Uint8ClampedArray(gw * gh * 4);
          const frameGeo = new THREE.PlaneGeometry(0.22, 0.29);

          for (let i = 0; i < frames.length; i++) {
            const f = frames[i];
            if (i > 0 && frames[i - 1].disposalType === 2) {
              const prev = frames[i - 1].dims;
              for (let py = 0; py < prev.height; py++) {
                const rowStart = ((prev.top + py) * gw + prev.left) * 4;
                compBuf.fill(0, rowStart, rowStart + prev.width * 4);
              }
            }
            const { left, top, width: fw, height: fh } = f.dims;
            for (let py = 0; py < fh; py++) {
              for (let px = 0; px < fw; px++) {
                const srcIdx = (py * fw + px) * 4;
                const a = f.patch[srcIdx + 3];
                if (a === 0) continue;
                const dstIdx = ((top + py) * gw + (left + px)) * 4;
                compBuf[dstIdx] = f.patch[srcIdx];
                compBuf[dstIdx + 1] = f.patch[srcIdx + 1];
                compBuf[dstIdx + 2] = f.patch[srcIdx + 2];
                compBuf[dstIdx + 3] = a;
              }
            }

            const frameData = new Uint8Array(compBuf);
            const tex = new THREE.DataTexture(
              frameData,
              gw,
              gh,
              THREE.RGBAFormat
            );
            tex.flipY = true;
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.magFilter = THREE.NearestFilter;
            tex.minFilter = THREE.LinearFilter;
            tex.needsUpdate = true;
            standeeTextures.push(tex);

            const mat = new THREE.MeshBasicMaterial({
              map: tex,
              transparent: true,
              alphaTest: 0.08,
              side: THREE.DoubleSide,
            });
            const mesh = new THREE.Mesh(frameGeo, mat);
            mesh.position.y = 0.145;
            mesh.visible = i === 0;
            mikuGroup.add(mesh);
            standeeFrameMeshes.push(mesh);
          }
          standeeGifIdx = 0;
        } catch (err) {
          console.error("Standee GIF decode error:", err);
          standeeTex = textureLoader.load(STANDEE_IMAGE_URL);
          standeeTex.colorSpace = THREE.SRGBColorSpace;
          standeeMat.map = standeeTex;
          standeeMat.needsUpdate = true;
          mikuAcrylic.visible = true;
        }
      })();
    } else {
      standeeTex = textureLoader.load(STANDEE_IMAGE_URL);
      standeeTex.colorSpace = THREE.SRGBColorSpace;
      standeeMat.map = standeeTex;
      standeeMat.needsUpdate = true;
    }

    // Ambient Particles
    const particleCount = 40;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 7;
      pPositions[i * 3 + 1] = Math.random() * 3.5 + 0.5;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 5;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    const points = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        color: "#7dd3fc",
        size: 0.024,
        transparent: true,
        opacity: 0.42,
      })
    );
    scene.add(points);

    // SPECIAL EVENT: CHRISTMAS / NOEL DECORATIONS (Real 3D glTF Models, toggleable via "Event: Noel")
    const christmasGroup = new THREE.Group();
    scene.add(christmasGroup);

    // 1. Real 3D Christmas Tree (positioned cleanly to the right of the desk without clipping)
    const treeGroup = new THREE.Group();
    treeGroup.position.set(2.44, 0, -0.52);
    christmasGroup.add(treeGroup);

    const treeLight = new THREE.PointLight("#fbbf24", 3.8, 6.0);
    treeLight.position.set(2.2, 1.65, -0.35);
    christmasGroup.add(treeLight);

    // Wrapped Gift Boxes under the Tree
    const addGift = (
      x: number,
      z: number,
      w: number,
      h: number,
      d: number,
      boxColor: string,
      ribbonColor: string
    ) => {
      const gift = new THREE.Group();
      gift.position.set(x, h / 2, z);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: boxColor, roughness: 0.5 })
      );
      box.castShadow = true;
      gift.add(box);
      const rib1 = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.01, h + 0.01, 0.035),
        new THREE.MeshStandardMaterial({ color: ribbonColor, roughness: 0.35 })
      );
      gift.add(rib1);
      const rib2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, h + 0.01, d + 0.01),
        new THREE.MeshStandardMaterial({ color: ribbonColor, roughness: 0.35 })
      );
      gift.add(rib2);
      treeGroup.add(gift);
    };
    addGift(-0.34, 0.38, 0.24, 0.18, 0.22, "#dc2626", "#fde047");
    addGift(0.24, 0.42, 0.2, 0.22, 0.2, "#2563eb", "#f8fafc");
    addGift(-0.04, 0.5, 0.18, 0.14, 0.18, "#16a34a", "#ef4444");

    // 2. Festive Fairy String Lights draped along the Back Wall
    const fairyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.3, 3.15, -1.39),
      new THREE.Vector3(-1.2, 2.95, -1.39),
      new THREE.Vector3(0.0, 3.12, -1.39),
      new THREE.Vector3(1.2, 2.95, -1.39),
      new THREE.Vector3(2.4, 3.15, -1.39),
    ]);
    const fairyWire = new THREE.Mesh(
      new THREE.TubeGeometry(fairyCurve, 36, 0.008, 6, false),
      darkMetalMat
    );
    christmasGroup.add(fairyWire);

    const fairyColors = ["#fde047", "#ef4444", "#38bdf8", "#4ade80"];
    const fairyBulbs: { mesh: THREE.Mesh; phase: number }[] = [];
    for (let b = 0; b <= 18; b++) {
      const pt = fairyCurve.getPoint(b / 18);
      const col = fairyColors[b % fairyColors.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.026, 8, 8),
        new THREE.MeshBasicMaterial({ color: col })
      );
      bulb.position.set(pt.x, pt.y - 0.025, pt.z + 0.01);
      christmasGroup.add(bulb);
      fairyBulbs.push({ mesh: bulb, phase: b * 0.55 });
    }

    // 3. Falling Snow Particles inside the Room
    const snowCount = 120;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let s = 0; s < snowCount; s++) {
      snowPositions[s * 3] = (Math.random() - 0.5) * 6.5;
      snowPositions[s * 3 + 1] = Math.random() * 4.2 + 0.2;
      snowPositions[s * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(snowPositions, 3)
    );
    const snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        color: "#f8fafc",
        size: 0.032,
        transparent: true,
        opacity: 0.78,
      })
    );
    christmasGroup.add(snowPoints);

    // SPECIAL EVENT: NEW YEAR CELEBRATION (toggleable via "Event: New Year")
    const newYearGroup = new THREE.Group();
    newYearGroup.visible = Boolean(rigConfigRef.current.newYearEvent);
    scene.add(newYearGroup);

    // 1. Festive "HAPPY NEW YEAR 2027" + Live Countdown Back-Wall Board
    const nyTargetMs = Date.parse("2027-01-01T00:00:00+07:00");
    const nyBannerCanvas = document.createElement("canvas");
    nyBannerCanvas.width = 1024;
    nyBannerCanvas.height = 256;
    const nyCtx = nyBannerCanvas.getContext("2d");
    const nyBannerTex = new THREE.CanvasTexture(nyBannerCanvas);
    nyBannerTex.colorSpace = THREE.SRGBColorSpace;
    nyBannerTex.generateMipmaps = false;
    nyBannerTex.minFilter = THREE.LinearFilter;
    nyBannerTex.magFilter = THREE.LinearFilter;
    nyBannerTex.anisotropy = maxAniso;

    const drawNewYearBanner = (now: Date) => {
      if (!nyCtx) return;
      const W = 1024;
      const H = 256;
      const grad = nyCtx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, "#3b0712");
      grad.addColorStop(0.5, "#7f1d1d");
      grad.addColorStop(1, "#3b0712");
      nyCtx.fillStyle = grad;
      nyCtx.fillRect(0, 0, W, H);

      // Outer & inner gold foil borders
      nyCtx.strokeStyle = "#facc15";
      nyCtx.lineWidth = 7;
      nyCtx.strokeRect(10, 10, W - 20, H - 20);
      nyCtx.strokeStyle = "rgba(253, 224, 71, 0.45)";
      nyCtx.lineWidth = 2;
      nyCtx.strokeRect(22, 22, W - 44, H - 44);

      // Headline
      nyCtx.save();
      nyCtx.fillStyle = "#fef08a";
      nyCtx.font = "bold 42px Georgia, serif";
      nyCtx.textAlign = "center";
      nyCtx.textBaseline = "middle";
      nyCtx.shadowColor = "rgba(250, 204, 21, 0.7)";
      nyCtx.shadowBlur = 14;
      nyCtx.fillText("✦ HAPPY NEW YEAR 2027 ✦", W / 2, 64);
      nyCtx.restore();

      const diffSec = Math.max(0, Math.floor((nyTargetMs - now.getTime()) / 1000));
      if (diffSec <= 0) {
        nyCtx.save();
        nyCtx.fillStyle = "#fde047";
        nyCtx.font = "bold 48px Georgia, serif";
        nyCtx.textAlign = "center";
        nyCtx.textBaseline = "middle";
        nyCtx.shadowColor = "rgba(250, 204, 21, 0.85)";
        nyCtx.shadowBlur = 18;
        nyCtx.fillText(
          locale === "vi"
            ? "★ CHÚC MỪNG NĂM MỚI 2027 ★"
            : "★ WELCOME 2027 — HAPPY NEW YEAR ★",
          W / 2,
          168
        );
        nyCtx.restore();
      } else {
        const days = Math.floor(diffSec / 86400);
        const hrs = Math.floor((diffSec % 86400) / 3600);
        const mins = Math.floor((diffSec % 3600) / 60);
        const secs = diffSec % 60;
        const units =
          locale === "vi"
            ? [
                { val: String(days).padStart(2, "0"), lbl: "NGÀY" },
                { val: String(hrs).padStart(2, "0"), lbl: "GIỜ" },
                { val: String(mins).padStart(2, "0"), lbl: "PHÚT" },
                { val: String(secs).padStart(2, "0"), lbl: "GIÂY" },
              ]
            : [
                { val: String(days).padStart(2, "0"), lbl: "DAYS" },
                { val: String(hrs).padStart(2, "0"), lbl: "HRS" },
                { val: String(mins).padStart(2, "0"), lbl: "MIN" },
                { val: String(secs).padStart(2, "0"), lbl: "SEC" },
              ];

        const boxW = 156;
        const boxH = 114;
        const gap = 34;
        const totalW = units.length * boxW + (units.length - 1) * gap;
        const startX = (W - totalW) / 2;
        const boxY = 108;

        units.forEach((u, idx) => {
          const bx = startX + idx * (boxW + gap);
          nyCtx.fillStyle = "rgba(24, 4, 10, 0.78)";
          nyCtx.fillRect(bx, boxY, boxW, boxH);
          nyCtx.strokeStyle = "rgba(250, 204, 21, 0.78)";
          nyCtx.lineWidth = 2.5;
          nyCtx.strokeRect(bx, boxY, boxW, boxH);

          nyCtx.save();
          nyCtx.fillStyle = "#ffffff";
          nyCtx.font = "bold 54px monospace";
          nyCtx.textAlign = "center";
          nyCtx.textBaseline = "middle";
          nyCtx.shadowColor = "rgba(253, 224, 71, 0.65)";
          nyCtx.shadowBlur = 10;
          nyCtx.fillText(u.val, bx + boxW / 2, boxY + 46);
          nyCtx.restore();

          nyCtx.fillStyle = "#fde047";
          nyCtx.font = "bold 18px sans-serif";
          nyCtx.textAlign = "center";
          nyCtx.textBaseline = "middle";
          nyCtx.fillText(u.lbl, bx + boxW / 2, boxY + 94);

          if (idx < units.length - 1) {
            nyCtx.fillStyle = "#facc15";
            nyCtx.font = "bold 42px monospace";
            nyCtx.textAlign = "center";
            nyCtx.textBaseline = "middle";
            nyCtx.fillText(":", bx + boxW + gap / 2, boxY + 46);
          }
        });
      }
      nyBannerTex.needsUpdate = true;
    };
    drawNewYearBanner(new Date());

    const nyBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.02, 0.505),
      new THREE.MeshBasicMaterial({ map: nyBannerTex })
    );
    nyBanner.position.set(0.02, 3.10, -1.425);
    newYearGroup.add(nyBanner);

    // 2. Real 3D Red Lanterns (newyear-lantern.glb) with Back-Wall Mounting Brackets
    const nyLanterns: { group: THREE.Group; phase: number }[] = [];
    const lanternGoldMat = new THREE.MeshStandardMaterial({
      color: "#facc15",
      emissive: "#f59e0b",
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.65,
    });
    const bracketWoodMat = new THREE.MeshStandardMaterial({
      color: "#451a03",
      roughness: 0.6,
      metalness: 0.1,
    });

    const lanternMountConfigs = [
      { x: -2.05, y: 3.16, zWall: -1.44, armLen: 0.28, phase: 0 },
      { x: 2.22, y: 3.16, zWall: -1.44, armLen: 0.28, phase: 1.8 },
    ];
    const lanternPivots = lanternMountConfigs.map((cfgL) => {
      // Wall mounting plate (screwed flush to back wall)
      const wallPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.18, 0.02),
        bracketWoodMat
      );
      wallPlate.position.set(cfgL.x, cfgL.y - 0.03, cfgL.zWall + 0.01);
      wallPlate.castShadow = true;
      newYearGroup.add(wallPlate);

      // Horizontal wooden bracket arm extending from wall
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.032, cfgL.armLen),
        bracketWoodMat
      );
      arm.position.set(cfgL.x, cfgL.y + 0.02, cfgL.zWall + cfgL.armLen / 2 + 0.01);
      arm.castShadow = true;
      newYearGroup.add(arm);

      // Diagonal brace under the arm
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.022, 0.14),
        bracketWoodMat
      );
      brace.position.set(cfgL.x, cfgL.y - 0.03, cfgL.zWall + 0.065);
      brace.rotation.x = Math.PI / 4;
      newYearGroup.add(brace);

      // Brass hook / finial at the tip of the bracket arm
      const tipZ = cfgL.zWall + cfgL.armLen + 0.01;
      const hookRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.018, 0.005, 8, 16),
        lanternGoldMat
      );
      hookRing.position.set(cfgL.x, cfgL.y - 0.005, tipZ - 0.015);
      newYearGroup.add(hookRing);

      // Swaying pivot hanging directly from the brass hook
      const lPivot = new THREE.Group();
      lPivot.position.set(cfgL.x, cfgL.y - 0.01, tipZ - 0.015);
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6),
        lanternGoldMat
      );
      cord.position.y = -0.08;
      lPivot.add(cord);

      const lGlow = new THREE.PointLight("#ff6b35", 1.6, 4.2);
      lGlow.position.set(0, -0.32, 0.06);
      lPivot.add(lGlow);

      newYearGroup.add(lPivot);
      nyLanterns.push({ group: lPivot, phase: cfgL.phase });
      return lPivot;
    });

    gltfLoader.load(
      "/models/newyear-lantern.glb",
      (gltf) => {
        lanternPivots.forEach((lPivot) => {
          const model = gltf.scene.clone(true);
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const scale = 0.42 / (size.y || 1);
          model.scale.setScalar(scale);
          model.updateMatrixWorld(true);
          const sBox = new THREE.Box3().setFromObject(model);
          const center = sBox.getCenter(new THREE.Vector3());
          // Hang top of lantern directly at bottom of the 0.16m cord (-0.16)
          model.position.set(-center.x, -0.15 - sBox.max.y, -center.z);
          model.traverse((c) => {
            const m = c as THREE.Mesh;
            if (m.isMesh) {
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });
          lPivot.add(model);
        });
      },
      undefined,
      (err) => console.error("Failed to load newyear-lantern model:", err)
    );

    // 3. Detailed 3D Lucky Red Envelopes (Bao Lì Xì) Set on Right Front Corner of Desk
    const makeRedEnvelopeTexture = (symbol: string, footer: string) => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 860;
      const ctx = c.getContext("2d");
      if (ctx) {
        // Silk vermilion-crimson paper gradient
        const bg = ctx.createRadialGradient(256, 340, 40, 256, 430, 520);
        bg.addColorStop(0, "#dc2626");
        bg.addColorStop(0.6, "#b91c1c");
        bg.addColorStop(1, "#7f1d1d");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 512, 860);

        // Subtle golden brocade wave pattern
        ctx.strokeStyle = "rgba(253, 224, 71, 0.10)";
        ctx.lineWidth = 2;
        for (let row = 60; row < 820; row += 68) {
          for (let col = 32; col < 500; col += 88) {
            ctx.beginPath();
            ctx.arc(col + (row % 136 === 0 ? 44 : 0), row, 34, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
          }
        }

        // Curved golden envelope top flap seam
        ctx.beginPath();
        ctx.moveTo(28, 120);
        ctx.quadraticCurveTo(256, 255, 484, 120);
        ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
        ctx.lineWidth = 5;
        ctx.stroke();

        // Double gold-foil border with corner key-fret ornaments
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 8;
        ctx.strokeRect(26, 26, 460, 808);
        ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
        ctx.lineWidth = 3;
        ctx.strokeRect(40, 40, 432, 780);

        const corners = [
          [26, 26, 1, 1],
          [486, 26, -1, 1],
          [26, 834, 1, -1],
          [486, 834, -1, -1],
        ];
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 4;
        corners.forEach(([cx, cy, sx, sy]) => {
          ctx.strokeRect(cx + sx * 14, cy + sy * 14, sx * 36, sy * 36);
          ctx.strokeRect(cx + sx * 24, cy + sy * 24, sx * 16, sy * 16);
        });

        // Central embossed gold medallion seal
        const medalY = 395;
        const mg = ctx.createRadialGradient(244, medalY - 16, 12, 256, medalY, 118);
        mg.addColorStop(0, "#fef08a");
        mg.addColorStop(0.55, "#facc15");
        mg.addColorStop(1, "#b45309");
        ctx.beginPath();
        ctx.arc(256, medalY, 112, 0, Math.PI * 2);
        ctx.fillStyle = mg;
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = "#fef9c3";
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(256, medalY, 96, 0, Math.PI * 2);
        ctx.fillStyle = "#881313";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#facc15";
        ctx.stroke();

        // Gold calligraphy inside medallion
        ctx.save();
        ctx.fillStyle = "#fef08a";
        ctx.font = symbol.length > 2 ? "bold 56px Georgia, serif" : "bold 88px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(250, 204, 21, 0.7)";
        ctx.shadowBlur = 10;
        ctx.fillText(symbol, 256, medalY + 4);
        ctx.restore();

        // Four decorative 5-petal golden blossoms
        const drawBlossom = (bx: number, by: number, r: number) => {
          ctx.fillStyle = "#fde047";
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
            ctx.beginPath();
            ctx.arc(bx + Math.cos(a) * r, by + Math.sin(a) * r, r * 0.68, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.beginPath();
          ctx.arc(bx, by, r * 0.36, 0, Math.PI * 2);
          ctx.fillStyle = "#b91c1c";
          ctx.fill();
        };
        drawBlossom(104, 210, 15);
        drawBlossom(408, 210, 15);
        drawBlossom(104, 620, 15);
        drawBlossom(408, 620, 15);

        // Footer blessing banner
        ctx.fillStyle = "#fef08a";
        ctx.font = "bold 30px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(footer, 256, 725);
        ctx.font = "bold 22px monospace";
        ctx.fillStyle = "rgba(254, 240, 138, 0.82)";
        ctx.fillText("✦ 2027 ✦", 256, 772);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = maxAniso;
      return tex;
    };

    const makeRoundedRectShape = (w: number, h: number, r: number) => {
      const s = new THREE.Shape();
      const hw = w / 2;
      const hh = h / 2;
      s.moveTo(-hw + r, -hh);
      s.lineTo(hw - r, -hh);
      s.quadraticCurveTo(hw, -hh, hw, -hh + r);
      s.lineTo(hw, hh - r);
      s.quadraticCurveTo(hw, hh, hw - r, hh);
      s.lineTo(-hw + r, hh);
      s.quadraticCurveTo(-hw, hh, -hw, hh - r);
      s.lineTo(-hw, -hh + r);
      s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
      return s;
    };

    const envW = 0.088;
    const envH = 0.148;
    const envShape = makeRoundedRectShape(envW, envH, 0.006);
    const envBodyGeo = new THREE.ExtrudeGeometry(envShape, {
      depth: 0.0024,
      bevelEnabled: true,
      bevelThickness: 0.0006,
      bevelSize: 0.0006,
      bevelSegments: 2,
      curveSegments: 8,
    });
    envBodyGeo.center();
    const envPaperMat = new THREE.MeshStandardMaterial({
      color: "#b91c1c",
      roughness: 0.42,
      metalness: 0.08,
    });

    const createRedEnvelopeMesh = (symbol: string, footer: string) => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(envBodyGeo, envPaperMat);
      body.castShadow = true;
      body.receiveShadow = true;
      grp.add(body);

      const faceMat = new THREE.MeshStandardMaterial({
        map: makeRedEnvelopeTexture(symbol, footer),
        roughness: 0.34,
        metalness: 0.16,
      });
      const frontFace = new THREE.Mesh(
        new THREE.PlaneGeometry(envW - 0.002, envH - 0.002),
        faceMat
      );
      frontFace.position.z = 0.0019;
      grp.add(frontFace);
      return grp;
    };

    const deskEnvGroup = new THREE.Group();
    deskEnvGroup.position.set(1.83, DESK_TOP_Y, -0.09);
    newYearGroup.add(deskEnvGroup);

    // Two fanned envelopes lying flat on the desk (front face pointing +Y)
    const flatEnv1 = createRedEnvelopeMesh("LỘC", "TẤN TÀI TẤN LỘC");
    flatEnv1.rotation.order = "YXZ";
    flatEnv1.rotation.y = -0.44;
    flatEnv1.rotation.x = -Math.PI / 2;
    flatEnv1.position.set(-0.025, 0.002, 0.025);
    deskEnvGroup.add(flatEnv1);

    const flatEnv2 = createRedEnvelopeMesh("2027", "VẠN SỰ NHƯ Ý");
    flatEnv2.rotation.order = "YXZ";
    flatEnv2.rotation.y = -0.14;
    flatEnv2.rotation.x = -Math.PI / 2;
    flatEnv2.position.set(0.018, 0.0048, 0.035);
    deskEnvGroup.add(flatEnv2);

    // 5. Golden Sparkle / Confetti Particles inside Room
    const nySparkCount = 90;
    const nySparkPos = new Float32Array(nySparkCount * 3);
    for (let i = 0; i < nySparkCount; i++) {
      nySparkPos[i * 3] = (Math.random() - 0.5) * 6.2;
      nySparkPos[i * 3 + 1] = Math.random() * 4.0 + 0.3;
      nySparkPos[i * 3 + 2] = (Math.random() - 0.5) * 4.2 - 0.2;
    }
    const nySparkGeo = new THREE.BufferGeometry();
    nySparkGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(nySparkPos, 3)
    );
    const nySparkPoints = new THREE.Points(
      nySparkGeo,
      new THREE.PointsMaterial({
        color: "#fde047",
        size: 0.036,
        transparent: true,
        opacity: 0.82,
      })
    );
    newYearGroup.add(nySparkPoints);

    // 5. Outside-Window 2-Stage Chrysanthemum Fireworks (Rocket Ascent + Double-Ring Burst + Trails)
    const fwSpriteCanvas = document.createElement("canvas");
    fwSpriteCanvas.width = 64;
    fwSpriteCanvas.height = 64;
    const fwSpriteCtx = fwSpriteCanvas.getContext("2d");
    if (fwSpriteCtx) {
      const g = fwSpriteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255, 255, 255, 1)");
      g.addColorStop(0.22, "rgba(255, 255, 255, 0.92)");
      g.addColorStop(0.55, "rgba(255, 255, 255, 0.38)");
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      fwSpriteCtx.fillStyle = g;
      fwSpriteCtx.fillRect(0, 0, 64, 64);
    }
    const fwSpriteTex = new THREE.CanvasTexture(fwSpriteCanvas);
    fwSpriteTex.colorSpace = THREE.SRGBColorSpace;

    const fwConfigs = [
      { x: -3.52, burstY: 2.38, z: 0.12, outer: "#fde047", inner: "#fff7ed", speed: 0.34, offset: 0.0 },
      { x: -3.65, burstY: 2.56, z: 0.52, outer: "#fb7185", inner: "#fde047", speed: 0.31, offset: 0.42 },
      { x: -3.48, burstY: 2.22, z: 0.92, outer: "#38bdf8", inner: "#e0f2fe", speed: 0.36, offset: 0.78 },
      { x: -3.60, burstY: 2.50, z: 1.30, outer: "#c084fc", inner: "#fde047", speed: 0.33, offset: 0.21 },
      { x: -3.55, burstY: 2.30, z: -0.18, outer: "#34d399", inner: "#fef08a", speed: 0.29, offset: 0.61 },
    ];

    const nyFireworks = fwConfigs.map((fc, fIdx) => {
      // 72 primary rays * 2 trail segments = 144 glowing particles per shell
      const rayCount = 72;
      const trailSteps = 2;
      const count = rayCount * trailSteps;
      const dirs = new Float32Array(rayCount * 3);
      const speeds = new Float32Array(rayCount);
      const baseColors = new Float32Array(count * 3);
      const arr = new Float32Array(count * 3);
      const outerCol = new THREE.Color(fc.outer);
      const innerCol = new THREE.Color(fc.inner);

      for (let r = 0; r < rayCount; r++) {
        // Fibonacci sphere distribution for natural round chrysanthemum shell
        const isInner = r % 3 === 0;
        const u = (r + 0.5) / rayCount;
        const y = 1 - 2 * u;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = r * 2.39996323 + fIdx * 0.7;
        dirs[r * 3] = Math.cos(theta) * rad * 0.55; // flatter along X so it stays between window & sky plane
        dirs[r * 3 + 1] = y;
        dirs[r * 3 + 2] = Math.sin(theta) * rad;
        speeds[r] = (isInner ? 0.42 : 0.76) * (0.88 + ((r * 17) % 13) * 0.018);

        const c = isInner ? innerCol : outerCol;
        for (let s = 0; s < trailSteps; s++) {
          const idx = (r * trailSteps + s) * 3;
          const dim = s === 0 ? 1.0 : 0.68;
          baseColors[idx] = c.r * dim;
          baseColors[idx + 1] = c.g * dim;
          baseColors[idx + 2] = c.b * dim;
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(baseColors, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.16,
        map: fwSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
      });
      const pts = new THREE.Points(geo, mat);
      pts.position.set(fc.x, fc.burstY, fc.z);
      pts.frustumCulled = false;
      newYearGroup.add(pts);
      return {
        pts,
        geo,
        mat,
        dirs,
        speeds,
        rayCount,
        trailSteps,
        launchDrop: fc.burstY - 1.48,
        speed: fc.speed,
        offset: fc.offset,
      };
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.fov = detectMobileDevice() ? 52 : 40;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      webglRenderer.setSize(w, h);
      cssRenderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    // Keyboard navigation: WASD / Arrows to pan in room mode, ESC to close drawers or exit focus
    const keysPressed = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "Escape") {
        if (cameraModeRef.current !== "room") {
          returningToRoomRef.current = true;
          setCameraMode("room");
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (
        [
          "w",
          "a",
          "s",
          "d",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
        ].includes(k)
      ) {
        keysPressed.add(k);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let rafId = 0;
    const clock = new THREE.Clock();
    const moveForward = new THREE.Vector3();
    const moveRight = new THREE.Vector3();
    const wasdDelta = new THREE.Vector3();
    let lastClockUpdate = -1;
    let frameTick = 0;

    const lastCssMatrix = new THREE.Matrix4();
    let cssDirty = true;
    const markCssDirty = () => {
      cssDirty = true;
    };

    const tmpAmbColor = new THREE.Color();
    const tmpKeyColor = new THREE.Color();
    const tmpWinColor = new THREE.Color();
    const tmpSkyColor = new THREE.Color();
    const tmpBeamColor = new THREE.Color();
    const tmpFogColor = new THREE.Color();
    const dayAmbCol = new THREE.Color("#dbeafe");
    const aftAmbCol = new THREE.Color("#fed7aa");
    const nightAmbCol = new THREE.Color("#b8cce0");
    const dayKeyCol = new THREE.Color("#fffbeb");
    const aftKeyCol = new THREE.Color("#fdba74");
    const nightKeyCol = new THREE.Color("#fff7ed");
    const dayWinCol = new THREE.Color("#fff3c4");
    const aftWinCol = new THREE.Color("#fb923c");
    const nightWinCol = new THREE.Color("#bae6fd");
    const daySkyCol = new THREE.Color("#7dd3fc");
    const aftSkyCol = new THREE.Color("#fb923c");
    const nightSkyCol = new THREE.Color("#0b1120");
    const dayBeamCol = new THREE.Color("#fef08a");
    const aftBeamCol = new THREE.Color("#fdba74");
    const dayFogCol = new THREE.Color("#7dd3fc");
    const aftFogCol = new THREE.Color("#c2410c");
    const nightFogCol = new THREE.Color("#131c31");
    const dayOuterTop = new THREE.Color("#3b82f6");
    const aftOuterTop = new THREE.Color("#7c2d12");
    const nightOuterTop = new THREE.Color("#0f172a");
    const dayOuterBot = new THREE.Color("#bae6fd");
    const aftOuterBot = new THREE.Color("#fb923c");
    const nightOuterBot = new THREE.Color("#1e1b4b");
    const curOuterTop = new THREE.Color("#0f172a");
    const curOuterBot = new THREE.Color("#1e1b4b");
    const tmpOuterTop = new THREE.Color();
    const tmpOuterBot = new THREE.Color();
    let lastOuterBgCss = "";

    const animate = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(animate);
        return;
      }
      if (isLoadingRef.current && firstFrameAfterLoad) {
        rafId = requestAnimationFrame(animate);
        return;
      }
      const elapsed = clock.getElapsedTime();
      const cfg = rigConfigRef.current;

      // Live-update wall posters when edited in Dev Studio (supports static images + animated GIFs)
      const nextLeftUrl = cfg.wallPosterLeft || "/images/hero/pic2.jpg";
      if (nextLeftUrl !== activeWallLeftUrl) {
        activeWallLeftUrl = nextLeftUrl;
        applyWallPosterAsset(nextLeftUrl, "left");
      }
      const nextRightUrl = cfg.wallPosterRight || "/images/hero/pic1.jpg";
      if (nextRightUrl !== activeWallRightUrl) {
        activeWallRightUrl = nextRightUrl;
        applyWallPosterAsset(nextRightUrl, "right");
      }

      // Animate GIF wall posters when applicable
      (["left", "right"] as const).forEach((slot) => {
        const frames = wallGifFrames[slot];
        if (frames.length > 1) {
          const nextIdx = Math.floor((elapsed * 1000) / 150) % frames.length;
          if (nextIdx !== wallGifIdx[slot]) {
            wallGifIdx[slot] = nextIdx;
            const mat = slot === "left" ? wallArtLeftMat : wallArtRightMat;
            mat.map = frames[nextIdx];
            mat.needsUpdate = true;
          }
        }
      });

      // Toggleable Long Wall Light Bar + 3D Wall Switch (smooth transition)
      const lightActive = wallLightOnRef.current;
      wallWashLight.intensity +=
        ((lightActive ? 5.8 : 0) - wallWashLight.intensity) * 0.14;
      wallLightTubeMat.color.set(lightActive ? "#fffbeb" : "#334155");
      switchPaddle.rotation.x +=
        ((lightActive ? -0.22 : 0.22) - switchPaddle.rotation.x) * 0.25;
      switchLedMat.color.set(lightActive ? "#fbbf24" : "#475569");

      // Time-of-Day atmosphere (UTC+7 Auto or Manual) with gradual color & intensity transitions
      const modeSel = timeModeRef.current;
      let dayW = 0;
      let aftW = 0;
      let nightW = 0;
      if (modeSel === "auto") {
        const w = getUtc7TimeWeights();
        dayW = w.dayW;
        aftW = w.aftW;
        nightW = w.nightW;
      } else if (modeSel === "day") {
        dayW = 1;
      } else if (modeSel === "afternoon") {
        aftW = 1;
      } else {
        nightW = 1;
      }

      const blend3 = (
        out: THREE.Color,
        c1: THREE.Color,
        c2: THREE.Color,
        c3: THREE.Color
      ) =>
        out.setRGB(
          c1.r * dayW + c2.r * aftW + c3.r * nightW,
          c1.g * dayW + c2.g * aftW + c3.g * nightW,
          c1.b * dayW + c2.b * aftW + c3.b * nightW
        );

      blend3(tmpAmbColor, dayAmbCol, aftAmbCol, nightAmbCol);
      blend3(tmpKeyColor, dayKeyCol, aftKeyCol, nightKeyCol);
      blend3(tmpWinColor, dayWinCol, aftWinCol, nightWinCol);
      blend3(tmpSkyColor, daySkyCol, aftSkyCol, nightSkyCol);
      blend3(tmpFogColor, dayFogCol, aftFogCol, nightFogCol);
      blend3(tmpOuterTop, dayOuterTop, aftOuterTop, nightOuterTop);
      blend3(tmpOuterBot, dayOuterBot, aftOuterBot, nightOuterBot);

      const sunWeight = dayW + aftW;
      if (sunWeight > 0.001) {
        tmpBeamColor.copy(dayBeamCol).lerp(aftBeamCol, aftW / sunWeight);
      }

      const targetAmbInt = dayW * 0.64 + aftW * 0.42 + nightW * 0.24;
      const targetKeyInt = dayW * 1.55 + aftW * 1.28 + nightW * 1.15;
      const targetWinInt =
        1.0 + curtainOpenCurrent * (dayW * 6.8 + aftW * 5.2 + nightW * 3.6);
      const targetBeamOp =
        curtainOpenCurrent * (dayW * 0.14 + aftW * 0.11);
      const targetFloorOp =
        curtainOpenCurrent * (dayW * 0.15 + aftW * 0.11);

      const lerpRate = 0.05;
      ambientLight.color.lerp(tmpAmbColor, lerpRate);
      ambientLight.intensity += (targetAmbInt - ambientLight.intensity) * lerpRate;
      keyLight.color.lerp(tmpKeyColor, lerpRate);
      keyLight.intensity += (targetKeyInt - keyLight.intensity) * lerpRate;
      windowMoonLight.color.lerp(tmpWinColor, lerpRate);
      windowMoonLight.intensity +=
        (targetWinInt - windowMoonLight.intensity) * lerpRate;
      windowSkyMat.color.lerp(tmpSkyColor, lerpRate);
      sunbeamUniforms.uColor.value.lerp(tmpBeamColor, lerpRate);
      sunbeamUniforms.uOpacity.value +=
        (targetBeamOp - sunbeamUniforms.uOpacity.value) * lerpRate;
      sunFloorMat.color.lerp(tmpBeamColor, lerpRate);
      sunFloorMat.opacity += (targetFloorOp - sunFloorMat.opacity) * lerpRate;
      sunbeamGroup.visible = sunbeamUniforms.uOpacity.value > 0.004;
      sunFloorPatch.visible = sunFloorMat.opacity > 0.004;
      (points.material as THREE.PointsMaterial).opacity = 0.42 * nightW;
      points.visible = nightW > 0.05;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(tmpFogColor, lerpRate);
      }
      curOuterTop.lerp(tmpOuterTop, lerpRate);
      curOuterBot.lerp(tmpOuterBot, lerpRate);
      if (outerBgRef.current) {
        const nextBg = `linear-gradient(180deg, #${curOuterTop.getHexString()} 0%, #${curOuterBot.getHexString()} 100%)`;
        if (nextBg !== lastOuterBgCss) {
          lastOuterBgCss = nextBg;
          outerBgRef.current.style.background = nextBg;
        }
      }

      if (Math.abs(curtainOpenCurrent - curtainOpenTarget) > 0.001) {
        curtainOpenCurrent += (curtainOpenTarget - curtainOpenCurrent) * 0.14;
        updateCurtainVisuals(curtainOpenCurrent);
        webglRenderer.shadowMap.needsUpdate = true;
      }

      crtBackShell.visible = false;
      laptopGroup.visible = true;
      bezelMat.color.set("#0b0d14");

      mikuGroup.visible = true;
      if (christmasGroup.visible !== cfg.christmasEvent) {
        christmasGroup.visible = cfg.christmasEvent;
        webglRenderer.shadowMap.needsUpdate = true;
      }

      if (cfg.christmasEvent && cameraModeRef.current === "room") {
        fairyBulbs.forEach((b) => {
          const scale = 0.82 + Math.sin(elapsed * 4 + b.phase) * 0.25;
          b.mesh.scale.setScalar(scale);
        });
        const posArr = snowGeo.attributes.position.array as Float32Array;
        for (let s = 0; s < snowCount; s++) {
          posArr[s * 3 + 1] -= 0.008;
          posArr[s * 3] += Math.sin(elapsed + s) * 0.0015;
          if (posArr[s * 3 + 1] < 0.05) {
            posArr[s * 3 + 1] = 4.2;
          }
        }
        snowGeo.attributes.position.needsUpdate = true;
      }

      if (newYearGroup.visible !== Boolean(cfg.newYearEvent)) {
        newYearGroup.visible = Boolean(cfg.newYearEvent);
        webglRenderer.shadowMap.needsUpdate = true;
      }

      if (cfg.newYearEvent && cameraModeRef.current === "room") {
        nyLanterns.forEach((l) => {
          l.group.rotation.z = Math.sin(elapsed * 1.4 + l.phase) * 0.055;
        });
        const spArr = nySparkGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < nySparkCount; i++) {
          spArr[i * 3 + 1] -= 0.0055;
          spArr[i * 3] += Math.sin(elapsed * 1.3 + i) * 0.0018;
          if (spArr[i * 3 + 1] < 0.1) {
            spArr[i * 3 + 1] = 4.1;
          }
        }
        nySparkGeo.attributes.position.needsUpdate = true;

        nyFireworks.forEach((fw) => {
          const cycle = (elapsed * fw.speed + fw.offset) % 1;
          const pos = fw.geo.attributes.position.array as Float32Array;
          const launchEnd = 0.22;

          if (cycle < launchEnd) {
            // Stage 1: Rocket ascending with trailing sparks
            const lt = cycle / launchEnd;
            const easeUp = 1 - Math.pow(1 - lt, 1.8);
            const curY = -fw.launchDrop * (1 - easeUp);
            fw.mat.opacity = 0.95;
            fw.mat.size = 0.10;
            const total = fw.rayCount * fw.trailSteps;
            for (let i = 0; i < total; i++) {
              const tailFrac = (i % 12) / 12;
              const spread = tailFrac * 0.022;
              pos[i * 3] = Math.sin(i * 3.1 + elapsed * 18) * spread;
              pos[i * 3 + 1] = curY - tailFrac * 0.22;
              pos[i * 3 + 2] = Math.cos(i * 2.7 + elapsed * 18) * spread;
            }
          } else {
            // Stage 2: Double-ring chrysanthemum explosion with drag & gravity
            const bt = (cycle - launchEnd) / (1 - launchEnd);
            const shimmer = 0.88 + 0.12 * Math.sin(elapsed * 28 + fw.offset * 10);
            fw.mat.opacity = Math.max(0, Math.pow(1 - bt, 1.35) * shimmer);
            fw.mat.size = 0.14 * (1 - bt * 0.32);

            for (let r = 0; r < fw.rayCount; r++) {
              const sp = fw.speeds[r];
              const dx = fw.dirs[r * 3];
              const dy = fw.dirs[r * 3 + 1];
              const dz = fw.dirs[r * 3 + 2];
              for (let s = 0; s < fw.trailSteps; s++) {
                const st = Math.max(0, bt - s * 0.045);
                const dist = (1 - Math.pow(1 - st, 2.5)) * sp;
                const grav = 0.34 * st * st;
                const idx = (r * fw.trailSteps + s) * 3;
                pos[idx] = dx * dist;
                pos[idx + 1] = dy * dist - grav;
                pos[idx + 2] = dz * dist;
              }
            }
          }
          fw.geo.attributes.position.needsUpdate = true;
        });
      }

      const sec = Math.floor(elapsed);
      if (sec !== lastClockUpdate) {
        lastClockUpdate = sec;
        const now = new Date();
        if (cfg.newYearEvent) {
          drawNewYearBanner(now);
        }

        if (alarmClockCtx) {
          const hrs24 = now.getHours();
          const ampm = hrs24 >= 12 ? "PM" : "AM";
          const hrs12 = String(hrs24 % 12 || 12).padStart(2, "0");
          const mins = String(now.getMinutes()).padStart(2, "0");
          const colon = now.getSeconds() % 2 === 0 ? ":" : " ";

          alarmClockCtx.fillStyle = "#04060b";
          alarmClockCtx.fillRect(0, 0, 512, 512);

          alarmClockCtx.fillStyle = "#e0f2fe";
          alarmClockCtx.font = "bold 104px monospace";
          alarmClockCtx.textAlign = "center";
          alarmClockCtx.textBaseline = "middle";
          alarmClockCtx.fillText(`${hrs12}${colon}${mins}`, 246, 260);

          alarmClockCtx.font = "bold 26px monospace";
          alarmClockCtx.textAlign = "left";
          alarmClockCtx.fillStyle = "#7dd3fc";
          alarmClockCtx.fillText(ampm, 405, 224);

          alarmClockTex.needsUpdate = true;
        }
      }

      if (standeeFrameMeshes.length > 1) {
        const nextIdx =
          Math.floor((elapsed * 1000) / 210) % standeeFrameMeshes.length;
        if (nextIdx !== standeeGifIdx) {
          standeeGifIdx = nextIdx;
          for (let i = 0; i < standeeFrameMeshes.length; i++) {
            standeeFrameMeshes[i].visible = i === standeeGifIdx;
          }
        }
      }

      const mode = cameraModeRef.current;
      if (mode === "monitor") {
        controls.enabled = false;
        camera.position.lerp(monitorCamPos, 0.09);
        controls.target.lerp(monitorTarget, 0.09);
        camera.lookAt(controls.target);
      } else if (mode === "laptop") {
        controls.enabled = false;
        camera.position.lerp(laptopCamPos, 0.09);
        controls.target.lerp(laptopTarget, 0.09);
        camera.lookAt(controls.target);
      } else if (mode === "posterLeft") {
        controls.enabled = false;
        camera.position.lerp(posterLeftCamPos, 0.09);
        controls.target.lerp(posterLeftTarget, 0.09);
        camera.lookAt(controls.target);
      } else if (mode === "posterRight") {
        controls.enabled = false;
        camera.position.lerp(posterRightCamPos, 0.09);
        controls.target.lerp(posterRightTarget, 0.09);
        camera.lookAt(controls.target);
      } else if (returningToRoomRef.current) {
        controls.enabled = false;
        camera.position.lerp(roomCamPos, 0.09);
        controls.target.lerp(roomTarget, 0.09);
        camera.lookAt(controls.target);
        if (camera.position.distanceTo(roomCamPos) < 0.03) {
          camera.position.copy(roomCamPos);
          controls.target.copy(roomTarget);
          returningToRoomRef.current = false;
          controls.enabled = true;
        }
      } else {
        controls.enabled = !isDraggingCurtain;

        // Smooth WASD / Arrow / Mobile Joystick camera movement in Room Mode
        const joy = mobileJoystickRef.current;
        const hasJoy = Math.abs(joy.x) > 0.05 || Math.abs(joy.y) > 0.05;
        if (keysPressed.size > 0 || hasJoy) {
          const speed = 0.045;
          camera.getWorldDirection(moveForward);
          moveForward.y = 0;
          moveForward.normalize();
          moveRight.crossVectors(moveForward, camera.up).normalize();

          wasdDelta.set(0, 0, 0);
          if (keysPressed.has("w") || keysPressed.has("arrowup")) {
            wasdDelta.addScaledVector(moveForward, speed);
          }
          if (keysPressed.has("s") || keysPressed.has("arrowdown")) {
            wasdDelta.addScaledVector(moveForward, -speed);
          }
          if (keysPressed.has("a") || keysPressed.has("arrowleft")) {
            wasdDelta.addScaledVector(moveRight, -speed);
          }
          if (keysPressed.has("d") || keysPressed.has("arrowright")) {
            wasdDelta.addScaledVector(moveRight, speed);
          }
          if (hasJoy) {
            wasdDelta.addScaledVector(moveForward, joy.y * speed);
            wasdDelta.addScaledVector(moveRight, joy.x * speed);
          }

          const prevCamX = camera.position.x;
          const prevCamZ = camera.position.z;
          const nextCamX = THREE.MathUtils.clamp(prevCamX + wasdDelta.x, -2.15, 5.4);
          const nextCamZ = THREE.MathUtils.clamp(prevCamZ + wasdDelta.z, 1.1, 7.2);
          const appliedDx = nextCamX - prevCamX;
          const appliedDz = nextCamZ - prevCamZ;
          camera.position.x = nextCamX;
          camera.position.z = nextCamZ;
          controls.target.x += appliedDx;
          controls.target.z += appliedDz;
        }

        // Clamp target inside the cozy 3-sided cube before OrbitControls update
        controls.target.x = THREE.MathUtils.clamp(controls.target.x, -1.6, 2.0);
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.75, 2.3);
        controls.target.z = THREE.MathUtils.clamp(controls.target.z, -0.65, 2.0);

        controls.update();

        // Keep camera inside safe room/diorama bounds (never behind monitor/laptop or clipping CSS3D screens)
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -2.15, 5.4);
        camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.9, 6.0);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, 1.1, 7.2);

        // Prevent getting too close to the laptop/monitor CSS3D planes (avoids CSS3DRenderer matrix3d clipping)
        if (laptopScreenHole) {
          const distToLaptop = camera.position.distanceTo(laptopTarget);
          if (distToLaptop < 1.25 && distToLaptop > 0.001) {
            camera.position
              .sub(laptopTarget)
              .normalize()
              .multiplyScalar(1.25)
              .add(laptopTarget);
          }
        }
        const distToMonitor = camera.position.distanceTo(monitorTarget);
        if (distToMonitor < 1.35 && distToMonitor > 0.001) {
          camera.position
            .sub(monitorTarget)
            .normalize()
            .multiplyScalar(1.35)
            .add(monitorTarget);
        }
      }

      if (cameraModeRef.current === "room") {
        points.rotation.y = elapsed * 0.025;
      }

      // Keep laptop display rendered in crisp WebGL when in room mode (eliminates CSS3D near/oblique clipping)
      const nextLaptopWpUrl = cfg.laptopWallpaper || "/images/screen/laptop_screen.jpg";
      if (nextLaptopWpUrl !== activeLaptopWallpaperUrl) {
        activeLaptopWallpaperUrl = nextLaptopWpUrl;
        textureLoader.load(nextLaptopWpUrl, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.generateMipmaps = false;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = maxAniso;
          tex.needsUpdate = true;
          laptopWallpaperTex?.dispose();
          laptopWallpaperTex = tex;
          lastLaptopCssMode = null;
        });
      }
      const showLaptopCss = mode === "laptop" && !isMobileViewRef.current;
      if (laptopCssObj && laptopCssObj.visible !== showLaptopCss) {
        laptopCssObj.visible = showLaptopCss;
        markCssDirty();
      }
      if (laptopScreenHole && lastLaptopCssMode !== showLaptopCss) {
        lastLaptopCssMode = showLaptopCss;
        const mat = laptopScreenHole.material as THREE.MeshBasicMaterial;
        if (showLaptopCss) {
          mat.blending = THREE.NoBlending;
          mat.opacity = 0;
          mat.map = null;
          mat.color.setHex(0x000000);
        } else {
          mat.blending = THREE.NormalBlending;
          mat.opacity = 1;
          mat.map = laptopWallpaperTex;
          mat.color.setHex(laptopWallpaperTex ? 0xffffff : 0x0b0e1d);
        }
        mat.needsUpdate = true;
      }

      frameTick++;
      const settledInScreen =
        (mode === "monitor" && camera.position.distanceToSquared(monitorCamPos) < 0.002) ||
        (mode === "laptop" && camera.position.distanceToSquared(laptopCamPos) < 0.002);
      if (!settledInScreen || frameTick % 2 === 0) {
        webglRenderer.render(scene, camera);
      }
      camera.updateMatrixWorld();
      if (cssDirty || !lastCssMatrix.equals(camera.matrixWorld)) {
        cssRenderer.render(scene, camera);
        lastCssMatrix.copy(camera.matrixWorld);
        cssDirty = false;
      }

      if (assetsReady && !firstFrameAfterLoad) {
        firstFrameAfterLoad = true;
        applyMiSideToonPass(scene, miSideToonGrad);
        webglRenderer.shadowMap.needsUpdate = true;
        setLoadingProgress(100);
        setReadyToStart(true);
      }

      rafId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      webglRenderer.domElement.removeEventListener("pointerdown", onPointerDown);
      webglRenderer.domElement.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", handleResize);
      webglRenderer.domElement.removeEventListener("pointerdown", onPointerDown);
      webglRenderer.domElement.removeEventListener("pointerup", onPointerUp);
      webglRenderer.domElement.removeEventListener(
        "pointermove",
        onCanvasPointerMove
      );
      webglRenderer.domElement.removeEventListener(
        "pointerleave",
        onCanvasPointerLeave
      );
      cssRenderer.domElement.removeEventListener("pointerup", onCssPointerUp);
      window.removeEventListener("pointerup", onWindowPointerUp);
      cssRenderer.domElement.removeEventListener("scroll", resetCssScroll);
      cancelAnimationFrame(rafId);
      dracoLoader.dispose();
      controls.dispose();
      pmremGenerator.dispose();
      miSideToonGrad.dispose();
      envTexture.dispose();
      feltTex.dispose();
      woodDeskTex.dispose();
      marbleFloorTex.dispose();
      wallPlasterTex.dispose();
      vspBadgeTex.dispose();
      alarmClockTex.dispose();
      wallPosterBgTex?.dispose();
      wallPosterCharTex?.dispose();
      wallGifFrames.left.forEach((t) => t.dispose());
      wallGifFrames.right.forEach((t) => t.dispose());
      standeeTex?.dispose();
      standeeTextures.forEach((t) => t.dispose());
      standeeFrameMeshes.forEach((m) =>
        (m.material as THREE.Material).dispose()
      );
      standeeMat.dispose();
      sunFloorTex.dispose();
      slattedVentTex.dispose();
      dustFilterTex.dispose();
      topIoTex.dispose();
      glassCautionTex.dispose();
      sunbeamMat.dispose();
      sunFloorMat.dispose();
      webglRenderer.dispose();
      webglElRef.current = null;
      cssElRef.current = null;
      osMountElRef.current = null;
      laptopOsMountElRef.current = null;
      setOsContainer(null);
      setLaptopOsContainer(null);
      if (webglRenderer.domElement.parentNode === container) {
        container.removeChild(webglRenderer.domElement);
      }
      if (cssRenderer.domElement.parentNode === container) {
        container.removeChild(cssRenderer.domElement);
      }
    };
  }, [locale]);

  const activePhase: TimeOfDay = timeMode === "auto" ? autoPhase : timeMode;

  const nextTimeMode = () =>
    setTimeMode((prev) =>
      prev === "auto"
        ? "day"
        : prev === "day"
          ? "afternoon"
          : prev === "afternoon"
            ? "night"
            : "auto"
    );

  const phaseText =
    locale === "vi"
      ? activePhase === "day"
        ? "Sáng"
        : activePhase === "afternoon"
          ? "Chiều"
          : "Tối"
      : activePhase === "day"
        ? "Day"
        : activePhase === "afternoon"
          ? "Afternoon"
          : "Night";
  const timeOfDayLabel = timeMode === "auto" ? `Auto · ${phaseText}` : phaseText;

  return (
    <div
      ref={outerBgRef}
      style={{
        background:
          activePhase === "day"
            ? "linear-gradient(180deg, #3b82f6 0%, #bae6fd 100%)"
            : activePhase === "afternoon"
              ? "linear-gradient(180deg, #7c2d12 0%, #fb923c 100%)"
              : "linear-gradient(180deg, #0f172a 0%, #1e1b4b 100%)",
      }}
      className="relative w-screen h-screen overflow-hidden"
    >
      <Loading3DScreen
        progress={loadingProgress}
        logs={loadingLogs}
        readyToStart={readyToStart}
        visible={isLoading}
        locale={locale}
        onStart={() => {
          soundEngine.playBootChime();
          setIsLoading(false);
        }}
      />

      <div ref={mountRef} className="absolute inset-0" />

      {osContainer &&
        createPortal(
          <IkkunOS
            locale={locale}
            deviceLabel="IKKUN.OS"
            isFocused={cameraMode === "monitor"}
            rigConfig={rigConfig}
            onFocusMonitor={() => setCameraMode("monitor")}
            onToggleLocale={() => {
              const nextLocale = locale === "en" ? "vi" : "en";
              window.location.href = `/${nextLocale}/3d`;
            }}
          />,
          osContainer
        )}

      {laptopOsContainer &&
        createPortal(
          <IkkunOS
            locale={locale}
            variant="laptop"
            deviceLabel="NITRO V15"
            isFocused={cameraMode === "laptop"}
            autoStartMusic={!isLoading}
            rigConfig={rigConfig}
            onFocusMonitor={() => setCameraMode("laptop")}
            onToggleLocale={() => {
              const nextLocale = locale === "en" ? "vi" : "en";
              window.location.href = `/${nextLocale}/3d`;
            }}
          />,
          laptopOsContainer
        )}

      {/* Mobile Fullscreen Touch OS Overlay (bypasses CSS3D matrix3d touch bugs on phones) */}
      {isMobileView && (cameraMode === "monitor" || cameraMode === "laptop") && (
        <div
          data-workspace-hud="true"
          className="fixed inset-0 z-40 flex flex-col bg-[#080910]"
        >
          <div className="h-11 px-3 bg-[#0d1020] border-b border-white/10 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => {
                lastHoverExitRef.current = Date.now();
                hasEnteredMonitorRef.current = false;
                setCameraMode("room");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/15 px-3 py-1.5 font-mono text-xs text-light cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-spectral" />
              <span>{locale === "vi" ? "Thoát màn hình" : "Exit 3D"}</span>
            </button>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-spectral uppercase tracking-wider">
                {cameraMode === "laptop" ? "NITRO V15" : "IKKUN.OS"}
              </span>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setVolumeOpen((p) => !p)}
                  title={locale === "vi" ? "Âm lượng tổng" : "Master Volume"}
                  className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center text-light cursor-pointer"
                >
                  {rigConfig.soundEnabled && rigConfig.soundVolume > 0 ? (
                    <Volume2 className="h-4 w-4 text-spectral" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-muted" />
                  )}
                </button>
                {volumeOpen && (
                  <div
                    onMouseLeave={() => setVolumeOpen(false)}
                    className="absolute left-1/2 -translate-x-1/2 top-full pt-2 z-50"
                  >
                    <div className="w-11 py-3 rounded-2xl glass-panel-elevated border border-lavender/35 shadow-2xl flex flex-col items-center gap-2">
                      <span className="font-mono text-[10px] text-spectral tabular-nums select-none">
                        {rigConfig.soundEnabled ? `${rigConfig.soundVolume}%` : "0%"}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={rigConfig.soundEnabled ? rigConfig.soundVolume : 0}
                        onChange={(e) => {
                          const vol = Number(e.target.value);
                          updateRig({
                            soundVolume: vol,
                            soundEnabled: vol > 0,
                          });
                        }}
                        aria-label="Master Volume"
                        style={{ writingMode: "vertical-lr", direction: "rtl" }}
                        className="h-24 w-5 mx-auto block accent-[#7dd3fc] cursor-pointer"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            <IkkunOS
              locale={locale}
              variant={cameraMode === "laptop" ? "laptop" : "main"}
              deviceLabel={cameraMode === "laptop" ? "NITRO V15" : "IKKUN.OS"}
              isFocused={true}
              mobileMode={true}
              rigConfig={rigConfig}
              onFocusMonitor={() => { }}
              onToggleLocale={() => {
                const nextLocale = locale === "en" ? "vi" : "en";
                window.location.href = `/${nextLocale}/3d`;
              }}
            />
          </div>
        </div>
      )}

      {/* Top HUD Controls (moves to left when zoomed into a screen so top-right window buttons are never blocked) */}
      {!(isMobileView && cameraMode !== "room") && (
        <div
          data-workspace-hud="true"
          className={`pointer-events-none fixed top-0 inset-x-0 z-30 p-4 sm:p-6 flex items-center gap-3 ${cameraMode === "room" ? "justify-end" : "justify-start"
            }`}
        >
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            {cameraMode !== "room" && (
              <button
                type="button"
                onClick={() => {
                  lastHoverExitRef.current = Date.now();
                  hasEnteredMonitorRef.current = false;
                  setCameraMode("room");
                }}
                className="inline-flex items-center gap-1.5 rounded-full glass-panel hover:border-lavender/45 px-3.5 py-2 font-mono text-xs text-light cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-spectral" />
                <span>{locale === "vi" ? "Thoát màn hình" : "Exit Screen"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={nextTimeMode}
              title={
                locale === "vi"
                  ? "Đổi không gian: Auto (UTC+7) / Sáng / Chiều / Tối"
                  : "Switch Time: Auto (UTC+7) / Day / Afternoon / Night"
              }
              className="inline-flex items-center gap-1.5 rounded-full glass-panel hover:border-lavender/45 px-3 py-2 font-mono text-xs text-light transition-all cursor-pointer"
            >
              {activePhase === "day" ? (
                <Sun className="h-3.5 w-3.5 text-amber-300" />
              ) : activePhase === "afternoon" ? (
                <Sunset className="h-3.5 w-3.5 text-orange-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-spectral" />
              )}
              <span>{timeOfDayLabel}</span>
            </button>

            <div
              className="relative"
              onMouseLeave={() => setVolumeOpen(false)}
            >
              <button
                type="button"
                onClick={() => setVolumeOpen((p) => !p)}
                title={
                  locale === "vi"
                    ? `Âm lượng tổng: ${rigConfig.soundEnabled ? rigConfig.soundVolume : 0}%`
                    : `Master Volume: ${rigConfig.soundEnabled ? rigConfig.soundVolume : 0}%`
                }
                className="h-9 w-9 rounded-full glass-panel hover:border-lavender/45 flex items-center justify-center text-light cursor-pointer"
              >
                {rigConfig.soundEnabled && rigConfig.soundVolume > 0 ? (
                  <Volume2 className="h-4 w-4 text-spectral" />
                ) : (
                  <VolumeX className="h-4 w-4 text-muted" />
                )}
              </button>

              {volumeOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2 z-50">
                  <div className="w-11 py-3 rounded-2xl glass-panel-elevated border border-lavender/35 shadow-2xl flex flex-col items-center gap-2">
                    <span className="font-mono text-[10px] text-spectral tabular-nums select-none">
                      {rigConfig.soundEnabled ? `${rigConfig.soundVolume}%` : "0%"}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={rigConfig.soundEnabled ? rigConfig.soundVolume : 0}
                      onChange={(e) => {
                        const vol = Number(e.target.value);
                        updateRig({
                          soundVolume: vol,
                          soundEnabled: vol > 0,
                        });
                      }}
                      aria-label="Master Volume"
                      style={{ writingMode: "vertical-lr", direction: "rtl" }}
                      className="h-28 w-5 mx-auto block accent-[#7dd3fc] cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>

            {IS_DEV_MODE && (
              <button
                type="button"
                onClick={() => setDevOpen((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${devOpen
                  ? "bg-spectral/25 text-spectral border border-spectral/50"
                  : "glass-panel text-light hover:border-lavender/45"
                  }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dev Studio</span>
              </button>
            )}
          </div>
        </div>
      )}

      {IS_DEV_MODE && devOpen && (
        <DevStudioDrawer
          locale={locale}
          rigConfig={rigConfig}
          onUpdateRig={updateRig}
          onClose={() => setDevOpen(false)}
        />
      )}

      {/* Desktop-only translucent hover tooltip for interactive 3D objects */}
      <div
        ref={hoverPillRef}
        style={{ display: "none" }}
        className="pointer-events-none fixed z-40 hidden md:inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-3 py-1 font-mono text-[11px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
      />

      {/* Mobile Virtual Analog Joystick for 360° Room Navigation */}
      {isMobileView && cameraMode === "room" && !isLoading && (() => {
        const updateJoystick = (el: HTMLDivElement, clientX: number, clientY: number) => {
          const rect = el.getBoundingClientRect();
          const maxR = 28;
          let dx = clientX - (rect.left + rect.width / 2);
          let dy = clientY - (rect.top + rect.height / 2);
          const dist = Math.hypot(dx, dy);
          if (dist > maxR) {
            dx = (dx / dist) * maxR;
            dy = (dy / dist) * maxR;
          }
          if (joystickKnobRef.current) {
            joystickKnobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
          }
          mobileJoystickRef.current = { x: dx / maxR, y: -dy / maxR };
        };
        const resetJoystick = () => {
          joystickPointerIdRef.current = null;
          mobileJoystickRef.current = { x: 0, y: 0 };
          if (joystickKnobRef.current) {
            joystickKnobRef.current.style.transform = "translate(0px, 0px)";
          }
        };
        return (
          <div
            ref={joystickBaseRef}
            data-workspace-hud="true"
            role="application"
            aria-label={locale === "vi" ? "Joystick di chuyển" : "Movement Joystick"}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              joystickPointerIdRef.current = e.pointerId;
              updateJoystick(e.currentTarget, e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joystickPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              updateJoystick(e.currentTarget, e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joystickPointerIdRef.current !== e.pointerId) return;
              resetJoystick();
            }}
            onPointerCancel={resetJoystick}
            onLostPointerCapture={resetJoystick}
            className="fixed bottom-20 left-4 z-30 h-24 w-24 rounded-full glass-panel border border-white/25 shadow-[0_8px_28px_rgba(0,0,0,0.45)] flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
          >
            {/* Subtle inner ring */}
            <div className="pointer-events-none absolute inset-3 rounded-full border border-white/10" />
            {/* Draggable thumb knob */}
            <div
              ref={joystickKnobRef}
              className="pointer-events-none h-11 w-11 rounded-full bg-white/25 border border-white/50 shadow-[0_4px_14px_rgba(0,0,0,0.45)] flex items-center justify-center transition-transform duration-75"
            >
              <div className="h-2.5 w-2.5 rounded-full bg-spectral/90 shadow" />
            </div>
          </div>
        );
      })()}

      {cameraMode === "room" && !isLoading && (
        <div className="pointer-events-none fixed bottom-5 inset-x-0 z-30 flex justify-center px-4">
          <div className="rounded-full glass-panel px-5 py-2 font-mono text-[11px] tracking-wider text-muted text-center">
            {isMobileView
              ? locale === "vi"
                ? "Kéo để xoay · Kéo joystick để di chuyển · Chạm màn hình"
                : "Drag to look · Drag joystick to move · Tap monitor"
              : locale === "vi"
                ? "WASD / Kéo để di chuyển · Cuộn để thu phóng · Nhấn màn hình để vào IKKUN.OS · ESC để thoát"
                : "WASD / Drag to move · Scroll to zoom · Click monitor for IKKUN.OS · ESC to exit"}
          </div>
        </div>
      )}
    </div>
  );
}
