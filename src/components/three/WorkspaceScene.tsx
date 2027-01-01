"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { decompressFrames, parseGIF } from "gifuct-js";
import { CSS3DRenderer } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { useLocale } from "next-intl";
import {
  ArrowLeft,
  Monitor,
  House,
  Leaf,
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
import { drawNewYearSign, type FestiveMode } from "./newYear";
import {
  addGarlands,
  addTetCouplets,
  createBlossomTree,
  createFallingPetals,
  createTetDeskProps,
} from "./newYearDecor";
import {
  DEFAULT_RIG_CONFIG,
  IS_DEV_MODE,
  isVideo,
  wallpaperPoster,
  RIG_STORAGE_KEY,
  type RigConfig,
} from "@/components/three/rigConfig";
import { deskY, softShadow } from "./roomKit";
import { roomLighting, type TimeMode, type TimeOfDay, getUtc7TimeWeights } from "./roomLighting";
import { furnish, placeChair } from "./cozyFurniture";
import { roomCamera, focusScreen, type RoomView } from "./roomCamera";
import { createPC } from "./pcCase";
import { createDevices } from "./workspaceDevices";
import { createShell } from "./roomShell";
import { createMita } from "./mita";
import { MitaPanel } from "./MitaPanel";
import { useLaptopEgg } from "./useLaptopEgg";
import { roomImageUrl, roomPhotos } from "./roomPhotos";
import { initialLite, qualityKey, roomPerformance } from "./roomPerformance";
import { soundEngine } from "@/components/three/soundEngine";

type CameraMode = "room" | "monitor" | "laptop" | "poster";
function createFeltDeskmatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#424660";
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.18)";
    ctx.fillRect(x, y, 2, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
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

  const [roomView, setRoomView] = useState<RoomView | null>("desk");
  const [mita, setMita] = useState<ReturnType<typeof createMita> | null>(null);
  const viewActions = useRef<ReturnType<typeof roomCamera> | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>("room");
  const [wallLightOn, setWallLightOn] = useState(true);
  const [timeMode, setTimeMode] = useState<TimeMode>("auto");
  const [autoPhase, setAutoPhase] = useState<TimeOfDay>(() => getUtc7TimeWeights().phase);
  const [isMobileView, setIsMobileView] = useState(false);
  const [lite, setLite] = useState(false);
  const liteRef = useRef(false);
  const liteLabel = locale === "vi" ? "Chế độ nhẹ" : "Lite mode";
  function toggleLite() {
    liteRef.current = !lite;
    setLite(!lite);
    try {
      localStorage.setItem(qualityKey, !lite ? "on" : "off");
    } catch {}
  }
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [rigConfig, setRigConfig] = useState<RigConfig>(DEFAULT_RIG_CONFIG);
  const [devOpen, setDevOpen] = useState(false);
  const egg = useLaptopEgg(rigConfig.laptopEgg, devOpen);
  const scheduleReady = !!egg.slot;
  const [failedSecret, setFailedSecret] = useState("");
  const [mitaLine, setMitaLine] = useState(false);
  const secret = egg.secret && !!rigConfig.secretWallpaper &&
    rigConfig.secretWallpaper !== rigConfig.laptopWallpaper && failedSecret !== rigConfig.secretWallpaper;
  const laptopConfig = useMemo(() => secret
    ? { ...rigConfig, laptopWallpaper: rigConfig.secretWallpaper }
    : rigConfig, [rigConfig, secret]);
  const readyWallpaper = useRef("");
  const laptopDisplay = useRef({ poster: "", animatedImage: false, react: false });
  const laptopVideo = useRef<HTMLVideoElement>(null);
  const keysRef = useRef(new Set<string>());
  const blockNavigation = useRef(false);
  const [osContainer, setOsContainer] = useState<HTMLDivElement | null>(null);
  const [laptopOsContainer, setLaptopOsContainer] = useState<HTMLDivElement | null>(null);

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
  const resetJoystick = useCallback(() => {
    joystickPointerIdRef.current = null;
    mobileJoystickRef.current = { x: 0, y: 0 };
    if (joystickKnobRef.current) joystickKnobRef.current.style.transform = "translate(0px, 0px)";
  }, []);
  const stopMoving = useCallback(() => {
    keysRef.current.clear();
    resetJoystick();
  }, [resetJoystick]);
  useEffect(() => {
    blockNavigation.current = devOpen;
    stopMoving();
  }, [cameraMode, isMobileView, devOpen, stopMoving]);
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

    if (webglElRef.current && cssElRef.current) {
      const inScreen = cameraMode === "monitor" || cameraMode === "laptop";
      cssElRef.current.style.zIndex = inScreen && isMobileView ? "3" : "1";
      webglElRef.current.style.pointerEvents = inScreen ? "none" : "auto";
      cssElRef.current.style.pointerEvents = inScreen ? "auto" : "none";
      cssElRef.current.scrollLeft = 0;
      cssElRef.current.scrollTop = 0;
    }
    if (osMountElRef.current) {
      osMountElRef.current.style.pointerEvents =
        cameraMode === "monitor" ? "auto" : "none";
    }
    if (laptopOsMountElRef.current) {
      laptopOsMountElRef.current.style.pointerEvents =
        cameraMode === "laptop" ? "auto" : "none";
    }
  }, [cameraMode, isMobileView]);

  useEffect(() => {
    rigConfigRef.current = laptopConfig;
    const src = laptopConfig.laptopWallpaper;
    const animatedImage = /\.(gif|apng)(?:[?#]|$)/i.test(src);
    laptopDisplay.current = {
      poster: !scheduleReady ? "" : isVideo(src) || animatedImage || !src ? wallpaperPoster(src, true) : src,
      animatedImage,
      react: secret && rigConfig.laptopEgg.react,
    };
    soundEngine.enabled = rigConfig.soundEnabled && rigConfig.soundVolume > 0;
    soundEngine.volume = rigConfig.soundVolume / 100;
  }, [rigConfig, secret, laptopConfig, scheduleReady]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    setLoadingProgress(20);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2("#131c31", 0.012);

    const isMobile = detectMobileDevice();
    const compact = initialLite(isMobile);
    liteRef.current = compact;
    setLite(compact);
    const aspect = width / Math.max(1, height);
    const camera = new THREE.PerspectiveCamera(isMobile ? 52 : 42, aspect, 0.035, 90);
    const DESK_TOP_Y = deskY;

    const webglRenderer = new THREE.WebGLRenderer({
      antialias: !compact,
      alpha: true,
      powerPreference: "high-performance",
    });
    webglRenderer.setClearColor(0x000000, 0);
    webglRenderer.setSize(width, height);
    const budget = roomPerformance(webglRenderer, isMobile, compact);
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

    const pmremGenerator = new THREE.PMREMGenerator(webglRenderer);
    const environment = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(environment, 0.04, 0.1, 100, { size: compact ? 64 : 256 });
    environment.dispose();
    const envTexture = envTarget.texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.3;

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

    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.screenSpacePanning = false;
    controls.minDistance = 1.4;
    controls.maxDistance = 48;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.28;
    controls.minAzimuthAngle = -Math.PI / 2.8;
    controls.maxAzimuthAngle = Math.PI;

    const tour = roomCamera(camera, controls, setRoomView);
    const roomCamPos = tour.eye,
      roomTarget = tour.look;
    viewActions.current = tour;
    const shell = createShell(scene);
    const {
      rearWall,
      darkMetalMat,
      lightSwitchHit,
      leftCurtainPanel,
      rightCurtainPanel,
      updateCurtainVisuals,
    } = shell;
    const updateLights = roomLighting(scene, isMobile || compact, shell);
    let curtainOpenTarget = 0.82,
      curtainOpenCurrent = 0.82;
    const furniture = furnish(scene, rearWall);
    const { dial } = furniture;
    const gallery = roomPhotos(furniture, compact);
    let photoSources = rigConfigRef.current.roomPhotos;
    gallery.update(photoSources);
    // LoadingManager tracks ALL glTF models + textures before hiding Loading3DScreen
    let assetsReady = false;
    let firstFrameAfterLoad = false;

    const loadingManager = new THREE.LoadingManager();
    loadingManager.onProgress = (url, itemsLoaded, itemsTotal) => {
      const pct = itemsTotal > 0 ? Math.round((itemsLoaded / itemsTotal) * 78) + 20 : 20;
      setLoadingProgress((progress) => Math.max(progress, Math.min(98, pct)));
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
    const textureLoader = new THREE.TextureLoader(loadingManager);
    // Runtime wallpaper swaps must not restart the room loading manager.
    const wallpaperLoader = new THREE.TextureLoader();
    // Deskmat centered in front of VSP monitor
    const deskMatMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.64, 0.012, 0.607),
      new THREE.MeshStandardMaterial({
        color: "#ffffff",
        map: feltTex,
        roughness: 0.9,
        metalness: 0.04,
      })
    );
    deskMatMesh.position.set(0, DESK_TOP_Y + 0.006, -0.216);
    deskMatMesh.receiveShadow = true;
    scene.add(deskMatMesh);

    // A4TECH BLOODY V7 GAMING MOUSE (centered beside keyboard on deskmat)
    const mouseGroup = new THREE.Group();
    mouseGroup.position.set(0.564, DESK_TOP_Y + 0.012, -0.215);
    scene.add(mouseGroup);

    // 3D Alarm Clock (Real glTF Model + Live Local Time Display)
    const alarmClockGroup = new THREE.Group();
    alarmClockGroup.position.set(0.518, DESK_TOP_Y, -0.638);
    alarmClockGroup.rotation.y = -0.14;
    scene.add(alarmClockGroup);
    softShadow(alarmClockGroup, 0, 0, 0.002, 0.56, 0.307, 0.75);
    softShadow(mouseGroup, 0, 0, 0, 0.298, 0.408, 0.69);

    const alarmClockCanvas = document.createElement("canvas");
    alarmClockCanvas.width = 512;
    alarmClockCanvas.height = 512;
    const alarmClockCtx = alarmClockCanvas.getContext("2d");
    const alarmClockTex = new THREE.CanvasTexture(alarmClockCanvas);
    alarmClockTex.colorSpace = THREE.SRGBColorSpace;
    alarmClockTex.flipY = true;
    const { main, secondary, renderDisplays } = createDevices(scene);
    const { el: osMount, hit: screenHole } = main;
    const { el: laptopOsMount, hit: laptopScreenHole, css: laptopCssObj } = secondary;
    osMountElRef.current = osMount;
    setOsContainer(osMount);
    laptopOsMountElRef.current = laptopOsMount;
    setLaptopOsContainer(laptopOsMount);
    const monitorView = focusScreen(camera, screenHole),
      laptopView = focusScreen(camera, laptopScreenHole);
    const { pos: monitorCamPos, target: monitorTarget } = monitorView;
    const { pos: laptopCamPos, target: laptopTarget } = laptopView;
    const companion = createMita(scene, camera, [monitorTarget, laptopTarget], setMitaLine);
    setMita(companion);
    let laptopWallpaperTex: THREE.Texture | null = null;
    let liveTexture: THREE.VideoTexture | null = null;
    let activeLaptopWallpaperUrl = "";
    let lastLaptopCssMode: boolean | null = null;
    let fadeStart = -1;
    let lastWallpaper = "";

    // Click or hover on monitor/laptop in room view -> Focus screen; drag/click curtains -> Slide horizontally
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = new THREE.Vector2();
    let isDraggingCurtain = false;
    let draggingCurtainSide: "left" | "right" = "left";
    let dragStartClientX = 0;
    let dragStartCurtain = curtainOpenTarget;
    let curtainDidDrag = false;

    let activeWallLeftUrl = rigConfigRef.current.wallPosterLeft || "/images/hero/TheMoneyCat.jpg";
    let activeWallRightUrl = rigConfigRef.current.wallPosterRight || "/images/hero/CoffeeCat.jpg";

    const stopTour = () => {
      if (cameraModeRef.current === "room" && !isLoadingRef.current) {
        tour.cancel();
        returningToRoomRef.current = false;
        controls.enabled = true;
      }
    };
    webglRenderer.domElement.addEventListener("wheel", stopTour, { capture: true, passive: true });
    const onPointerDown = (e: PointerEvent) => {
      stopTour();
      pointerDownPos.set(e.clientX, e.clientY);
      if (cameraModeRef.current !== "room" || isLoadingRef.current) return;
      const rect = webglRenderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      if (companion.hit(raycaster.ray)) return;
      const hitLeft = raycaster.intersectObject(leftCurtainPanel, true).length > 0;
      const hitRight = !hitLeft && raycaster.intersectObject(rightCurtainPanel, true).length > 0;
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
      if (cameraModeRef.current === "monitor" || cameraModeRef.current === "laptop") return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      const maxTapDist = e.pointerType === "touch" ? 14 : 6;
      if (dist > maxTapDist) return;
      const rect = webglRenderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);

      if (cameraModeRef.current === "poster") {
        if (!raycaster.intersectObject(activePoster.art, false).length) {
          lastHoverExitRef.current = Date.now();
          returningToRoomRef.current = true;
          setCameraMode("room");
        }
        return;
      }

      if (companion.hit(raycaster.ray)) {
        setHoverPill(null);
        companion.onClick();
        return;
      }
      if (raycaster.intersectObject(screenHole, false).length > 0) {
        lastHoverEnterRef.current = Date.now();
        hasEnteredMonitorRef.current = true;
        setCameraMode("monitor");
        return;
      }
      if (laptopScreenHole && raycaster.intersectObject(laptopScreenHole, false).length > 0) {
        lastHoverEnterRef.current = Date.now();
        hasEnteredMonitorRef.current = true;
        setCameraMode("laptop");
        return;
      }
      if (rearWall.visible && raycaster.intersectObject(lightSwitchHit, false).length > 0) {
        const nextOn = !wallLightOnRef.current;
        wallLightOnRef.current = nextOn;
        setWallLightOn(nextOn);
        soundEngine.playClick();
        setHoverPill(
          locale === "vi" ? (nextOn ? "Tắt đèn" : "Bật đèn") : nextOn ? "Turn Off" : "Turn On",
          e.clientX,
          e.clientY
        );
        return;
      }
      const poster = hitPoster();
      if (poster) {
        activePoster = poster;
        setCameraMode("poster");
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
          draggingCurtainSide === "left" ? dragStartCurtain - delta : dragStartCurtain + delta;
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
      if (companion.hit(raycaster.ray)) {
        document.body.style.cursor = "pointer";
        setHoverPill("Mita", e.clientX, e.clientY);
        return;
      }
      if (
        raycaster.intersectObject(leftCurtainPanel, true).length > 0 ||
        raycaster.intersectObject(rightCurtainPanel, true).length > 0
      ) {
        document.body.style.cursor = "grab";
        setHoverPill(locale === "vi" ? "Kéo / Bấm rèm" : "Slide Curtain", e.clientX, e.clientY);
        return;
      }
      if (rearWall.visible && raycaster.intersectObject(lightSwitchHit, false).length > 0) {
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
      if (hitPoster()) {
        document.body.style.cursor = "pointer";
        setHoverPill(locale === "vi" ? "Xem" : "View", e.clientX, e.clientY);
        return;
      }
      if (raycaster.intersectObject(screenHole, false).length > 0) {
        document.body.style.cursor = "pointer";
        setHoverPill(locale === "vi" ? "Dùng" : "Use", e.clientX, e.clientY);
        return;
      }
      if (laptopScreenHole && raycaster.intersectObject(laptopScreenHole, false).length > 0) {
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

    const maxAniso = Math.min(compact ? 2 : 16, webglRenderer.capabilities.getMaxAnisotropy() || 8);
    const isGifUrl = (url: string) =>
      url.toLowerCase().split("?")[0].endsWith(".gif") || url.startsWith("data:image/gif");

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
      const tex = textureLoader.load(roomImageUrl(url, compact));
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
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.03), darkMetalMat);
      frame.position.set(x, y, -1.4);
      frame.castShadow = true;
      rearWall.add(frame);

      const artMat = new THREE.MeshBasicMaterial();
      const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), artMat);
      art.position.set(x, y, -1.382);
      rearWall.add(art);
      return { art, artMat };
    };

    const leftPoster = createWallPoster(0.82, 1.085, -1.18, 3.39);
    const rightPoster = createWallPoster(1.21, 0.9075, 1.18, 3.39);
    const posters = [leftPoster.art, rightPoster.art, ...furniture.photos].map((art) => ({
      art,
      view: focusScreen(camera, art, 0.77),
      onRearWall: !!rearWall.getObjectById(art.id),
    }));
    let activePoster = posters[0];
    function hitPoster() {
      return posters.find(({ art, onRearWall }) =>
        (rearWall.visible || !onRearWall) && raycaster.intersectObject(art, false).length > 0
      );
    }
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

    gltfLoader.load("/models/mita/figure.glb", ({ scene: figure }) => {
      furniture.figureMount.add(figure);
    });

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
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) {
              if (mat && mat.name === "material") {
                const std = mat as THREE.MeshStandardMaterial;
                std.map = alarmClockTex;
                std.emissiveMap = alarmClockTex;
                std.emissive = new THREE.Color("#7dd3fc");
                std.emissiveIntensity = 1.4;
                std.needsUpdate = true;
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

    // Dev Studio can switch events without reloading the room.
    const loadChristmas = IS_DEV_MODE || rigConfigRef.current.christmasEvent;
    const loadFestive =
      IS_DEV_MODE ||
      Boolean(rigConfigRef.current.newYearEvent || rigConfigRef.current.tetEvent);
    if (loadChristmas) gltfLoader.load(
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
            if (m.material instanceof THREE.MeshStandardMaterial) {
              if (m.material.name === "xmaslights") m.material.emissiveIntensity = 4;
              if (m.material.name === "gold") m.material.emissive.set("#ffc23a");
            }
          }
        });

        treeGroup.add(treeModel);
        // Wrap the existing fir in a spiral of small glass ornaments.
        const ornaments = new THREE.InstancedMesh(
          new THREE.SphereGeometry(1, 10, 8),
          new THREE.MeshStandardMaterial({
            metalness: 0.31,
            roughness: 0.27,
            emissive: "#823821",
            emissiveIntensity: 0.36,
          }),
          40
        );
        const transform = new THREE.Matrix4();
        const palette = ["#ffcd50", "#ef3c42", "#78dedb", "#fff0c9"];
        for (let i = 0; i < ornaments.count; i++) {
          const t = i / ornaments.count,
            theta = 8.5 * Math.PI * t,
            r = 0.487 - 0.37 * t,
            y = 0.38 + 1.57 * t;
          const size = i % 3 === 0 ? 0.055 : 0.038;
          ornaments.setMatrixAt(
            i,
            transform
              .makeScale(size, size, size)
              .setPosition(r * Math.cos(theta), y, r * Math.sin(theta))
          );
          ornaments.setColorAt(i, new THREE.Color(palette[i % 4]));
        }
        treeGroup.add(ornaments);
      },
      undefined,
      (err) => {
        console.error("Failed to load christmas-tree model:", err);
      }
    );

    // Load Real MiSide Potted Plant (Plant 1_249) in the left corner
    gltfLoader.load(
      "/models/miside-plant-v2.glb",
      (gltf) => {
        const plant = gltf.scene;
        const box = new THREE.Box3().setFromObject(plant);
        const size = box.getSize(new THREE.Vector3());
        const scale = 1.53 / (size.y || 1);
        plant.scale.setScalar(scale);
        const scaledBox = new THREE.Box3().setFromObject(plant);
        const center = scaledBox.getCenter(new THREE.Vector3());
        plant.position.x += -4.105 - center.x;
        plant.position.z += 4.26 - center.z;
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
        softShadow(scene, -4.105, 0, 4.26, 1.39, 1.23, 0.68);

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
                if (r < botR * 1.5 && r > maxRimR) maxRimR = r;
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

    // Load Real 3D Christmas Decorations (Santa, Snowman, Bow, Stocking, Candy Cane, Baubles)
    if (loadChristmas) gltfLoader.load(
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
          const node =
            decorRoot.getObjectByName(nodeName) ??
            decorRoot.getObjectByName(nodeName + "_WBA_MAT_Christmas_Atlas_0");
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
        placeProp("WBA_Decoration_SnowmanOrnament", 0.17, [-1.12, DESK_TOP_Y, -0.02], 0.35);
        placeProp("WBA_Decoration_SantaOrnament", 0.17, [0.936, DESK_TOP_Y, -0.19], -0.25);
      },
      undefined,
      (err) => {
        console.error("Failed to load christmas-decor model:", err);
      }
    );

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

          // Rotated mesh bounds extend below the airplane wheels. Align to the actual vertices.
          const box = new THREE.Box3().setFromObject(wrap, true);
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
                if (
                  opts.colorOverride &&
                  "color" in mat &&
                  (mat as THREE.MeshStandardMaterial).color
                ) {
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

    const { pcGroup, pcCaseTopY } = createPC(scene, maxAniso);
    // 1. On top of PC Case
    placeGlbDecor({
      url: "/models/miside-cactus.glb",
      targetSize: 0.19,
      pos: [0, pcCaseTopY, -0.15],
      parent: pcGroup,
    });
    placeGlbDecor({
      url: "/models/miside-airplane.glb",
      targetSize: 0.22,
      axis: "maxXZ",
      pos: [0, pcCaseTopY, 0.1],
      rotY: 0.45,
      parent: pcGroup,
    });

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
        const liquidCenter = new THREE.Vector3(0, 0, 0.088).applyMatrix4(
          (mugMesh as THREE.Mesh).matrixWorld
        );
        const coffeeLiquid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 0.004, 28),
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

    // Angle the chair away from the keyboard.
    gltfLoader.load(
      "/models/office-chair.glb",
      (gltf) => {
        placeChair(scene, gltf.scene);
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
        mouseRoot.scale.setScalar(0.29 / maxHoriz);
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
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.093, 0.098, 0.016, 28),
      new THREE.MeshStandardMaterial({ color: "#93caca", metalness: 0.23, roughness: 0.35 })
    );
    base.scale.z = 0.65;
    mikuGroup.add(base);
    softShadow(mikuGroup, 0, -0.008, 0, 0.295, 0.25);

    const mikuAcrylic = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.29), standeeMat);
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
            const tex = new THREE.DataTexture(frameData, gw, gh, THREE.RGBAFormat);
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
    christmasGroup.visible = rigConfigRef.current.christmasEvent;
    scene.add(christmasGroup);

    // 1. Real 3D Christmas Tree (positioned cleanly to the right of the desk without clipping)
    const treeGroup = new THREE.Group();
    treeGroup.position.set(4.029, 0, 1.482);
    christmasGroup.add(treeGroup);

    const treeLight = new THREE.PointLight("#fbbf24", 3.8, 6.0);
    treeLight.position.set(3.88, 1.65, 1.592);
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
    const fairyLights = new THREE.Group();
    christmasGroup.add(fairyLights);
    const fairyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.64, 4.77, -1.39),
      new THREE.Vector3(-1.2, 4.23, -1.39),
      new THREE.Vector3(0.0, 4.51, -1.39),
      new THREE.Vector3(1.2, 4.23, -1.39),
      new THREE.Vector3(4.42, 4.92, -1.39),
    ]);
    const fairyWire = new THREE.Mesh(
      new THREE.TubeGeometry(fairyCurve, 36, 0.008, 6, false),
      darkMetalMat
    );
    fairyLights.add(fairyWire);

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
      fairyLights.add(bulb);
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
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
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

    // SPECIAL EVENTS: NEW YEAR (01/01) & TẾT NGUYÊN ĐÁN (06/02)
    const initTet = Boolean(rigConfigRef.current.tetEvent);
    const initFestive = initTet || Boolean(rigConfigRef.current.newYearEvent);
    const newYearGroup = new THREE.Group();
    newYearGroup.visible = initFestive;
    scene.add(newYearGroup);

    // 1. Festive Back-Wall Board (switches between New Year & Tết Đinh Mùi)
    const yearArt = new Image();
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

    const drawNewYearBanner = (now: Date, mode: FestiveMode) => {
      if (!nyCtx) return;
      drawNewYearSign(nyCtx, yearArt, now.getTime(), locale, mode);
      nyBannerTex.needsUpdate = true;
    };
    yearArt.onload = () => {
      drawNewYearBanner(new Date(), rigConfigRef.current.tetEvent ? "tet" : "newYear");
    };
    if (loadFestive) yearArt.src = "/images/new-year/year.png";
    drawNewYearBanner(new Date(), initTet ? "tet" : "newYear");

    const nyBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.88, 0.47),
      new THREE.MeshBasicMaterial({ map: nyBannerTex, toneMapped: false })
    );
    nyBanner.position.set(0.02, 4.23, -1.425);
    const festiveWall = new THREE.Group();
    newYearGroup.add(festiveWall);
    festiveWall.add(nyBanner);

    const tetWallGroup = new THREE.Group();
    tetWallGroup.visible = initTet;
    festiveWall.add(tetWallGroup);
    addTetCouplets(tetWallGroup, maxAniso);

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
      { x: -2.05, y: 4.36, zWall: -1.44, armLen: 0.28, phase: 0 },
      { x: 2.045, y: 4.36, zWall: -1.44, armLen: 0.28, phase: 1.8 },
    ];
    const lanternPivots = lanternMountConfigs.map((cfgL) => {
      // Wall mounting plate (screwed flush to back wall)
      const wallPlate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.02), bracketWoodMat);
      wallPlate.position.set(cfgL.x, cfgL.y - 0.03, cfgL.zWall + 0.01);
      wallPlate.castShadow = true;
      festiveWall.add(wallPlate);

      // Horizontal wooden bracket arm extending from wall
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, cfgL.armLen), bracketWoodMat);
      arm.position.set(cfgL.x, cfgL.y + 0.02, cfgL.zWall + cfgL.armLen / 2 + 0.01);
      arm.castShadow = true;
      festiveWall.add(arm);

      // Diagonal brace under the arm
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.14), bracketWoodMat);
      brace.position.set(cfgL.x, cfgL.y - 0.03, cfgL.zWall + 0.065);
      brace.rotation.x = Math.PI / 4;
      festiveWall.add(brace);

      // Brass hook / finial at the tip of the bracket arm
      const tipZ = cfgL.zWall + cfgL.armLen + 0.01;
      const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 16), lanternGoldMat);
      hookRing.position.set(cfgL.x, cfgL.y - 0.005, tipZ - 0.015);
      festiveWall.add(hookRing);

      // Swaying pivot hanging directly from the brass hook
      const lPivot = new THREE.Group();
      lPivot.position.set(cfgL.x, cfgL.y - 0.01, tipZ - 0.015);
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6),
        lanternGoldMat
      );
      cord.position.y = -0.08;
      lPivot.add(cord);

      const lGlow = new THREE.PointLight("#ff572b", 1.05, 3.6);
      lGlow.position.set(0, -0.32, 0.06);
      lPivot.add(lGlow);

      festiveWall.add(lPivot);
      nyLanterns.push({ group: lPivot, phase: cfgL.phase });
      return lPivot;
    });

    if (loadFestive) gltfLoader.load(
      "/models/newyear-lantern.glb",
      (gltf) => {
        // Paper lanterns glow through the centre, with dimmer edges and horizontal ribs.
        const paper = new THREE.ShaderMaterial({
          uniforms: { centre: { value: new THREE.Vector3() } },
          vertexShader: `uniform vec3 centre;varying vec3 vSurface;
 void main(){vSurface=normalMatrix*(position-centre);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
          fragmentShader: `varying vec3 vSurface;
 void main(){vec3 n=normalize(vSurface);float glow=pow(max(0.,n.z),2.7);vec3 col=mix(vec3(.68,.013,.018),vec3(1.,.51,.105),glow);gl_FragColor=vec4(col*(.96+.04*cos(n.y*36.)),1.);
 #include <colorspace_fragment>
 }`,
        });
        gltf.scene.traverse((part) => {
          if (part instanceof THREE.Mesh && part.material.name === "mat8") {
            part.geometry.computeBoundingBox();
            part.geometry.boundingBox.getCenter(paper.uniforms.centre.value);
            part.material = paper;
          }
        });
        lanternPivots.forEach((lPivot) => {
          const model = gltf.scene.clone(true);
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const scale = 0.54 / (size.y || 1);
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
    deskEnvGroup.position.set(initTet ? 1.46 : 1.614, DESK_TOP_Y, initTet ? 0.03 : -0.022);
    deskEnvGroup.scale.setScalar(1.45);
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
    nySparkGeo.setAttribute("position", new THREE.BufferAttribute(nySparkPos, 3));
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

    const blossomTree = createBlossomTree(fwSpriteTex, compact);
    blossomTree.position.set(4.029, 0, 1.482);
    newYearGroup.add(blossomTree);
    for (const pivot of lanternPivots) {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: fwSpriteTex,
          color: "#ff9c38",
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.46,
        })
      );
      glow.scale.set(0.72, 0.72, 1);
      glow.position.set(0, -0.424, 0);
      pivot.add(glow);
      const tassel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.02, 0.113, 8),
        lanternGoldMat
      );
      tassel.position.y = -0.739;
      pivot.add(tassel);
    }
    const halos = addGarlands(festiveWall, fwSpriteTex);
    const tetRoomGroup = new THREE.Group();
    tetRoomGroup.visible = initTet;
    newYearGroup.add(tetRoomGroup);
    tetRoomGroup.add(createTetDeskProps(DESK_TOP_Y));
    const tetPetals = createFallingPetals(compact ? 24 : 48);
    tetRoomGroup.add(tetPetals.mesh);
    nySparkPoints.material.map = fwSpriteTex;
    nySparkPoints.material.depthWrite = false;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fwConfigs = [
      {
        x: -3.52,
        burstY: 2.38,
        z: 0.12,
        outer: "#fde047",
        inner: "#b8c6ff",
        speed: 0.34,
        offset: 0.0,
      },
      {
        x: -3.65,
        burstY: 2.56,
        z: 0.52,
        outer: "#fb7185",
        inner: "#fde047",
        speed: 0.31,
        offset: 0.42,
      },
      {
        x: -3.48,
        burstY: 2.22,
        z: 0.92,
        outer: "#38bdf8",
        inner: "#e0f2fe",
        speed: 0.36,
        offset: 0.78,
      },
      {
        x: -3.6,
        burstY: 2.5,
        z: 1.3,
        outer: "#c084fc",
        inner: "#fde047",
        speed: 0.33,
        offset: 0.21,
      },
      {
        x: -3.55,
        burstY: 2.3,
        z: -0.18,
        outer: "#34d399",
        inner: "#fef08a",
        speed: 0.29,
        offset: 0.61,
      },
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
      pts.position.set(fc.x - 1.95, fc.burstY + 0.89, fc.z + 1.46);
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
      camera.fov = detectMobileDevice() ? 52 : 42;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      webglRenderer.setSize(w, h);
      budget.resize();
      cssRenderer.setSize(w, h);
      monitorView.resize();
      laptopView.resize();
      posters.forEach(({ view }) => view.resize());
      tour.resize(cameraModeRef.current === "room" && !returningToRoomRef.current);
      markCssDirty();
    };
    window.addEventListener("resize", handleResize);

    // Keyboard navigation: WASD / Arrows to pan in room mode, ESC to close drawers or exit focus
    const keysPressed = keysRef.current;
    const directions: Record<string, string> = {
      KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", ArrowUp: "arrowup",
      ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright",
    };
    const resetInput = () => {
      stopMoving();
      if (isDraggingCurtain) {
        isDraggingCurtain = false;
        document.body.style.cursor = "";
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || document.activeElement?.closest(
        'input,textarea,select,[contenteditable="true"],dialog,[data-dev-studio="true"]'
      )) return;

      if (e.key === "Escape") {
        if (cameraModeRef.current !== "room") {
          returningToRoomRef.current = true;
          setCameraMode("room");
        }
        return;
      }

      const key = directions[e.code];
      if (!key || cameraModeRef.current !== "room" || blockNavigation.current ||
          isLoadingRef.current || document.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat) return;
      stopTour();
      keysPressed.add(key);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(directions[e.code]);
    };
    const onTodoExit = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data !== "miku-todo:exit-screen") return;
      const frame = document.activeElement;
      if (frame instanceof HTMLIFrameElement && frame.contentWindow === event.source &&
          frame.getAttribute("src") === "/miku-todo/index.html") {
        frame.blur();
        setCameraMode("room");
      }
    };
    window.addEventListener("message", onTodoExit);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", resetInput);
    window.addEventListener("pagehide", resetInput);
    document.addEventListener("visibilitychange", resetInput);
    document.addEventListener("focusin", stopMoving);

    let rafId = 0;
    const clock = new THREE.Timer();
    clock.connect(document);
    const moveForward = new THREE.Vector3();
    const moveRight = new THREE.Vector3();
    const wasdDelta = new THREE.Vector3();
    let lastClockUpdate = -1;
    let lastBannerMode: FestiveMode | "" = "";
    let lastDisplay: typeof main | null = null;
    let lastMobile = false;
    let frameTick = 0;

    const lastCssMatrix = new THREE.Matrix4();
    let cssDirty = true;
    const markCssDirty = () => {
      cssDirty = true;
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const mode = cameraModeRef.current;
      const light = liteRef.current;
      // Mobile OS covers the canvas. Leave its last frame intact until exit or resize.
      const inMobileOS = isMobileViewRef.current && lastMobile && !cssDirty &&
        ((mode === "monitor" && lastDisplay === main) || (mode === "laptop" && lastDisplay === secondary));
      if (document.hidden || (isLoadingRef.current && firstFrameAfterLoad) || inMobileOS) {
        clock.reset();
        budget.reset();
        return;
      }
      if (!budget.tick(performance.now(), light, mode === "room" && !isLoadingRef.current)) return;
      clock.update();
      const elapsed = clock.getElapsed();
      const cfg = rigConfigRef.current;
      if (photoSources !== cfg.roomPhotos) {
        photoSources = cfg.roomPhotos;
        gallery.update(photoSources);
      }

      // Live-update wall posters when edited in Dev Studio (supports static images + animated GIFs)
      const nextLeftUrl = cfg.wallPosterLeft || "/images/hero/TheMoneyCat.jpg";
      if (nextLeftUrl !== activeWallLeftUrl) {
        activeWallLeftUrl = nextLeftUrl;
        applyWallPosterAsset(nextLeftUrl, "left");
      }
      const nextRightUrl = cfg.wallPosterRight || "/images/hero/CoffeeCat.jpg";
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

      const tetActive = Boolean(cfg.tetEvent);
      const newYearActive = Boolean(cfg.newYearEvent);
      const festiveActive = tetActive || newYearActive;
      const bannerMode: FestiveMode = tetActive ? "tet" : "newYear";

      const nightW = updateLights(
        timeModeRef.current,
        wallLightOnRef.current,
        festiveActive,
        curtainOpenCurrent,
        outerBgRef.current,
        frameTick < 2 ? 1 : 1 - Math.exp(-6 * clock.getDelta())
      );
      points.material.opacity = 0.42 * nightW;
      points.visible = nightW > 0.05;
      if (Math.abs(curtainOpenCurrent - curtainOpenTarget) > 0.001) {
        curtainOpenCurrent += (curtainOpenTarget - curtainOpenCurrent) * 0.14;
        updateCurtainVisuals(curtainOpenCurrent);
        webglRenderer.shadowMap.needsUpdate = true;
      }

      mikuGroup.visible = true;
      if (christmasGroup.visible !== cfg.christmasEvent) {
        christmasGroup.visible = cfg.christmasEvent;
        webglRenderer.shadowMap.needsUpdate = true;
      }

      if (cfg.christmasEvent && cameraModeRef.current === "room" && !reduceMotion.matches) {
        fairyBulbs.forEach((b) => {
          const scale = 0.82 + Math.sin(elapsed * 4 + b.phase) * 0.25;
          b.mesh.scale.setScalar(scale);
        });
        const posArr = snowGeo.attributes.position.array as Float32Array;
        for (let s = 0; s < snowCount; s++) {
          posArr[s * 3 + 1] -= 0.48 * Math.min(clock.getDelta(), 0.05);
          posArr[s * 3] += Math.sin(elapsed + s) * 0.09 * Math.min(clock.getDelta(), 0.05);
          if (posArr[s * 3 + 1] < 0.05) {
            posArr[s * 3 + 1] = 4.2;
          }
        }
        snowGeo.attributes.position.needsUpdate = true;
      }

      if (
        newYearGroup.visible !== festiveActive ||
        tetWallGroup.visible !== tetActive ||
        tetRoomGroup.visible !== tetActive
      ) {
        newYearGroup.visible = festiveActive;
        tetWallGroup.visible = tetActive;
        tetRoomGroup.visible = tetActive;
        deskEnvGroup.position.set(tetActive ? 1.46 : 1.614, DESK_TOP_Y, tetActive ? 0.03 : -0.022);
        webglRenderer.shadowMap.needsUpdate = true;
      }

      if (festiveActive && bannerMode !== lastBannerMode) {
        lastBannerMode = bannerMode;
        drawNewYearBanner(new Date(), bannerMode);
      }

      dial.frame.visible = !festiveActive;
      blossomTree.visible = !cfg.christmasEvent;
      if (festiveActive && cameraModeRef.current === "room") {
        const festiveTime = reduceMotion.matches ? 1.2 : elapsed;
        halos.opacity = 0.52 + 0.13 * Math.sin(festiveTime * 2);
        nyLanterns.forEach((l) => {
          l.group.rotation.z = Math.sin(festiveTime * 1.4 + l.phase) * 0.055;
        });
        tetPetals.mesh.visible = tetActive && !light;
        if (tetActive && !light) {
          tetPetals.update(festiveTime);
        }
        const spArr = nySparkGeo.attributes.position.array;
        for (let i = 0; i < nySparkCount; i++) {
          spArr[i * 3 + 1] = 4.1 - ((festiveTime * 0.23 + i * 1.618) % 4);
        }
        nySparkGeo.attributes.position.needsUpdate = true;

        nyFireworks.forEach((fw, index) => {
          fw.pts.visible = !light || index % 2 === 0;
          if (!fw.pts.visible) return;
          const cycle = (festiveTime * fw.speed + fw.offset) % 1;
          const pos = fw.geo.attributes.position.array as Float32Array;
          const launchEnd = 0.22;

          if (cycle < launchEnd) {
            // Stage 1: Rocket ascending with trailing sparks
            const lt = cycle / launchEnd;
            const easeUp = 1 - Math.pow(1 - lt, 1.8);
            const curY = -fw.launchDrop * (1 - easeUp);
            fw.mat.opacity = 0.95;
            fw.mat.size = 0.1;
            const total = fw.rayCount * fw.trailSteps;
            for (let i = 0; i < total; i++) {
              const tailFrac = (i % 12) / 12;
              const spread = tailFrac * 0.022;
              pos[i * 3] = Math.sin(i * 3.1 + festiveTime * 18) * spread;
              pos[i * 3 + 1] = curY - tailFrac * 0.22;
              pos[i * 3 + 2] = Math.cos(i * 2.7 + festiveTime * 18) * spread;
            }
          } else {
            // Stage 2: Double-ring chrysanthemum explosion with drag & gravity
            const bt = (cycle - launchEnd) / (1 - launchEnd);
            const shimmer = 0.88 + 0.12 * Math.sin(festiveTime * 28 + fw.offset * 10);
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
        dial.update(now);
        if (festiveActive && bannerMode === "newYear") {
          drawNewYearBanner(now, bannerMode);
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
        const nextIdx = Math.floor((elapsed * 1000) / 210) % standeeFrameMeshes.length;
        if (nextIdx !== standeeGifIdx) {
          standeeGifIdx = nextIdx;
          for (let i = 0; i < standeeFrameMeshes.length; i++) {
            standeeFrameMeshes[i].visible = i === standeeGifIdx;
          }
        }
      }

      const focusRate = reduceMotion.matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(0.1, clock.getDelta()));
      let focusedDisplay: typeof main | null = null;
      if (mode === "monitor" || mode === "laptop") {
        controls.enabled = false;
        const view = mode === "monitor" ? monitorView : laptopView;
        camera.position.lerp(view.pos, focusRate);
        controls.target.lerp(view.target, focusRate);
        if (
          camera.position.distanceToSquared(view.pos) < 1e-6 &&
          controls.target.distanceToSquared(view.target) < 1e-6
        ) {
          camera.position.copy(view.pos);
          controls.target.copy(view.target);
          if (!isMobileViewRef.current) focusedDisplay = mode === "monitor" ? main : secondary;
        }
        camera.lookAt(controls.target);
      } else if (mode === "poster") {
        controls.enabled = false;
        camera.position.lerp(activePoster.view.pos, focusRate);
        controls.target.lerp(activePoster.view.target, focusRate);
        camera.lookAt(controls.target);
      } else if (!isLoadingRef.current && tour.step()) {
        controls.enabled = true;
      } else if (returningToRoomRef.current) {
        controls.enabled = false;
        camera.position.lerp(roomCamPos, focusRate);
        controls.target.lerp(roomTarget, focusRate);
        camera.lookAt(controls.target);
        if (camera.position.distanceTo(roomCamPos) < 0.03) {
          camera.position.copy(roomCamPos);
          controls.target.copy(roomTarget);
          tour.restoreSelection();
          returningToRoomRef.current = false;
          controls.enabled = true;
        }
      } else {
        controls.enabled = !isDraggingCurtain;

        // Smooth WASD / Arrow / Mobile Joystick camera movement in Room Mode
        const joy = mobileJoystickRef.current;
        const hasJoy = Math.abs(joy.x) > 0.05 || Math.abs(joy.y) > 0.05;
        if (keysPressed.size > 0 || hasJoy) {
          const speed = 2.7 * Math.min(clock.getDelta(), 0.05);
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
          const nextCamX = THREE.MathUtils.clamp(prevCamX + wasdDelta.x, -4.6, 45);
          const nextCamZ = THREE.MathUtils.clamp(prevCamZ + wasdDelta.z, -48, 48);
          const appliedDx = nextCamX - prevCamX;
          const appliedDz = nextCamZ - prevCamZ;
          camera.position.x = nextCamX;
          camera.position.z = nextCamZ;
          controls.target.x += appliedDx;
          controls.target.z += appliedDz;
        }

        // Keep the orbit pivot inside the open room.
        controls.target.x = THREE.MathUtils.clamp(controls.target.x, -4.1, 4.24);
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.75, 5.5);
        controls.target.z = THREE.MathUtils.clamp(controls.target.z, -1.3, 5.95);

        controls.update();

        // Limit panning without blocking the rear inspection angle.
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -4.6, 45);
        camera.position.y = THREE.MathUtils.clamp(camera.position.y, 1.25, 46);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -48, 48);

        // Prevent getting too close to the laptop/monitor CSS3D planes (avoids CSS3DRenderer matrix3d clipping)
        if (laptopScreenHole) {
          const distToLaptop = camera.position.distanceTo(laptopTarget);
          if (distToLaptop < 1.25 && distToLaptop > 0.001) {
            camera.position.sub(laptopTarget).normalize().multiplyScalar(1.25).add(laptopTarget);
          }
        }
        const distToMonitor = camera.position.distanceTo(monitorTarget);
        if (distToMonitor < 1.35 && distToMonitor > 0.001) {
          camera.position.sub(monitorTarget).normalize().multiplyScalar(1.35).add(monitorTarget);
        }
      }

      if (cameraModeRef.current === "room" && !reduceMotion.matches) {
        points.rotation.y = elapsed * 0.025;
      }

      // Cut away the back wall when orbiting behind the devices.
      const front = camera.position.z > -1.31;
      if (rearWall.visible !== front) {
        rearWall.visible = festiveWall.visible = front;
        webglRenderer.shadowMap.needsUpdate = true;
      }
      fairyLights.visible = front && !festiveActive;
      // Keep laptop display rendered in crisp WebGL when in room mode (eliminates CSS3D near/oblique clipping)
      const video = laptopVideo.current;
      if (liveTexture && liveTexture.image !== video) {
        liveTexture.dispose();
        liveTexture = null;
        lastLaptopCssMode = null;
      }
      if (!light && !liveTexture && video && video.readyState >= 2) {
        liveTexture = new THREE.VideoTexture(video);
        liveTexture.colorSpace = THREE.SRGBColorSpace;
        lastLaptopCssMode = null;
      }
      const { animatedImage, poster: nextLaptopWpUrl, react } = laptopDisplay.current;
      if (nextLaptopWpUrl !== activeLaptopWallpaperUrl) {
        activeLaptopWallpaperUrl = nextLaptopWpUrl;
        wallpaperLoader.load(nextLaptopWpUrl, (tex) => {
          if (nextLaptopWpUrl !== activeLaptopWallpaperUrl) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.generateMipmaps = true;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = maxAniso;
          tex.needsUpdate = true;
          laptopWallpaperTex?.dispose();
          laptopWallpaperTex = tex;
          lastLaptopCssMode = null;
        });
      }
      const showLaptopCss = mode === "laptop" || (!light && animatedImage && !reduceMotion.matches);
      if (isMobileViewRef.current && (mode === "laptop" || mode === "monitor")) {
        focusedDisplay = mode === "laptop" ? secondary : main;
      }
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
          mat.map = liveTexture ?? laptopWallpaperTex;
          mat.color.setHex(mat.map ? 0xffffff : 0x0b0e1d);
        }
        mat.needsUpdate = true;
      }

      if (lastWallpaper !== cfg.laptopWallpaper) {
        lastWallpaper = cfg.laptopWallpaper;
        fadeStart = elapsed;
      }
      if (!showLaptopCss && laptopScreenHole && fadeStart >= 0) {
        const mat = laptopScreenHole.material as THREE.MeshBasicMaterial;
        const value = reduceMotion.matches || !cfg.laptopEgg.fade ? 1 : THREE.MathUtils.smoothstep(elapsed - fadeStart, 0, 0.32);
        if (mat.map) mat.color.setScalar(value);
        if (value === 1) fadeStart = -1;
      }
      companion.step(
        clock.getDelta(),
        mode === "room",
        camera.position.distanceToSquared(roomCamPos) < 0.1 && roomTarget.z < 0,
        !isLoadingRef.current && react && readyWallpaper.current === cfg.laptopWallpaper
      );
      frameTick++;
      const settledInScreen =
        (mode === "monitor" && camera.position.distanceToSquared(monitorCamPos) < 0.002) ||
        (mode === "laptop" && camera.position.distanceToSquared(laptopCamPos) < 0.002);
      if (isMobileViewRef.current || !settledInScreen || frameTick % (light ? 5 : 2) === 0) {
        webglRenderer.render(scene, camera);
      }
      camera.updateMatrixWorld();
      if (cssDirty || !lastCssMatrix.equals(camera.matrixWorld) || lastDisplay !== focusedDisplay || lastMobile !== isMobileViewRef.current) {
        lastDisplay = focusedDisplay;
        lastMobile = isMobileViewRef.current;
        renderDisplays(cssRenderer, camera, focusedDisplay, lastMobile);
        lastCssMatrix.copy(camera.matrixWorld);
        cssDirty = false;
      }

      if (assetsReady && !firstFrameAfterLoad) {
        firstFrameAfterLoad = true;

        webglRenderer.shadowMap.needsUpdate = true;
        setLoadingProgress(100);
        setReadyToStart(true);
      }

    };

    animate();

    return () => {
      webglRenderer.domElement.removeEventListener("pointerdown", onPointerDown);
      webglRenderer.domElement.removeEventListener("pointerup", onPointerUp);
      webglRenderer.domElement.removeEventListener("wheel", stopTour, true);
      window.removeEventListener("message", onTodoExit);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", resetInput);
      window.removeEventListener("pagehide", resetInput);
      document.removeEventListener("visibilitychange", resetInput);
      document.removeEventListener("focusin", stopMoving);
      resetInput();
      window.removeEventListener("resize", handleResize);
      webglRenderer.domElement.removeEventListener("pointermove", onCanvasPointerMove);
      webglRenderer.domElement.removeEventListener("pointerleave", onCanvasPointerLeave);
      cssRenderer.domElement.removeEventListener("pointerup", onCssPointerUp);
      window.removeEventListener("pointerup", onWindowPointerUp);
      cssRenderer.domElement.removeEventListener("scroll", resetCssScroll);
      cancelAnimationFrame(rafId);
      clock.dispose();
      companion.dispose();
      dracoLoader.dispose();
      controls.dispose();
      pmremGenerator.dispose();
      envTarget.dispose();
      gallery.dispose();
      activeLaptopWallpaperUrl = "";
      liveTexture?.dispose();
      laptopWallpaperTex?.dispose();
      wallGifFrames.left.forEach((t) => t.dispose());
      wallGifFrames.right.forEach((t) => t.dispose());
      standeeTextures.forEach((t) => t.dispose());
      viewActions.current = null;
      scene.traverse((item) => {
        if (item instanceof THREE.InstancedMesh) item.dispose();
        if (item instanceof THREE.Light) item.dispose();
        if (
          item instanceof THREE.Mesh ||
          item instanceof THREE.Points ||
          item instanceof THREE.Sprite
        ) {
          item.geometry.dispose();
          const materials = Array.isArray(item.material) ? item.material : [item.material];
          for (const mat of materials) {
            for (const value of Object.values(mat)) {
              if (value instanceof THREE.Texture) value.dispose();
            }
            mat.dispose();
          }
        }
      });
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
  }, [locale, stopMoving]);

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
        newYearEvent={Boolean(rigConfig.newYearEvent)}
        tetEvent={Boolean(rigConfig.tetEvent)}
        soundOn={rigConfig.soundEnabled && rigConfig.soundVolume > 0}
        onToggleSound={() =>
          updateRig({
            soundEnabled: !rigConfig.soundEnabled || rigConfig.soundVolume === 0,
            soundVolume: rigConfig.soundVolume || DEFAULT_RIG_CONFIG.soundVolume,
          })
        }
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
            mobileMode={isMobileView && cameraMode === "monitor"}
            deviceLabel="IKKUN.OS"
            lite={lite}
            wallpaperActive={!isLoading && (cameraMode === "room" || cameraMode === "monitor")}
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

      {laptopOsContainer && scheduleReady &&
        createPortal(
          <IkkunOS
            locale={locale}
            variant="laptop"
            mobileMode={isMobileView && cameraMode === "laptop"}
            deviceLabel="NITRO V15"
            lite={lite}
            videoRef={laptopVideo}
            wallpaperActive={!isLoading && (cameraMode === "room" || cameraMode === "laptop")}
            isFocused={cameraMode === "laptop"}
            autoStartMusic={!isLoading}
            rigConfig={laptopConfig}
            onWallpaperResult={(ok) => {
              readyWallpaper.current = ok ? laptopConfig.laptopWallpaper : "";
              if (!ok && secret) setFailedSecret(rigConfig.secretWallpaper);
            }}
            onFocusMonitor={() => setCameraMode("laptop")}
            onToggleLocale={() => {
              const nextLocale = locale === "en" ? "vi" : "en";
              window.location.href = `/${nextLocale}/3d`;
            }}
          />,
          laptopOsContainer
        )}

      {/* Show the same OS portals full-screen below this header on touch devices. */}
      {isMobileView && (cameraMode === "monitor" || cameraMode === "laptop") && (
        <div data-workspace-hud="true" className="fixed inset-x-0 top-0 z-40 bg-[#080910]">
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
        </div>
      )}

      {/* Top HUD Controls (moves to left when zoomed into a screen so top-right window buttons are never blocked) */}
      {!isLoading && !(isMobileView && (cameraMode === "monitor" || cameraMode === "laptop")) && (
        <div
          data-workspace-hud="true"
          className={`pointer-events-none fixed top-0 inset-x-0 z-30 p-4 sm:p-6 flex items-center gap-3 ${
            cameraMode === "room" ? "justify-end" : "justify-start"
          }`}
        >
          {cameraMode === "room" && (
            <div className="pointer-events-auto absolute left-4 top-4 max-[390px]:top-16 sm:left-6 sm:top-6 flex items-center gap-1 rounded-full glass-panel p-1">
              {(["wide", "desk"] as const).map((v) => {
                const Icon = v === "wide" ? House : Monitor;
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={roomView === v}
                    onClick={() => {
                      returningToRoomRef.current = false;
                      viewActions.current?.go(v);
                    }}
                    className="inline-flex items-center gap-1.5 cursor-pointer rounded-full py-1.5 px-3 font-mono text-xs text-light hover:bg-white/10 aria-pressed:bg-lavender/25"
                  >
                    <Icon className="h-3.5 w-3.5 text-spectral" />
                    <span className="sr-only sm:not-sr-only">
                      {v === "wide"
                        ? locale === "vi"
                          ? "Toàn cảnh"
                          : "Room"
                        : locale === "vi"
                          ? "Góc máy"
                          : "Desk"}
                    </span>
                  </button>
                );
              })}
              {mita && (
                <MitaPanel
                  controller={mita}
                  lite={lite}
                  locale={locale}
                  phase={activePhase}
                  newYear={!!rigConfig.newYearEvent}
                  tet={!!rigConfig.tetEvent}
                  christmas={rigConfig.christmasEvent}
                  showRoom={() => {
                    returningToRoomRef.current = false;
                    viewActions.current?.go("wide");
                  }}
                />
              )}
            </div>
          )}
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            {cameraMode === "room" && (
              <button
                type="button"
                aria-label={liteLabel}
                title={liteLabel}
                aria-pressed={lite}
                onClick={toggleLite}
                className="h-9 min-w-9 sm:px-3 gap-1.5 rounded-full glass-panel hover:border-lavender/45 flex items-center justify-center text-light aria-pressed:bg-emerald-400/20 aria-pressed:text-emerald-200 font-mono text-xs cursor-pointer"
              >
                <Leaf className="h-4 w-4" />
                <span className="hidden sm:inline">{liteLabel}</span>
              </button>
            )}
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
                <span>{cameraMode === "poster"
                  ? locale === "vi" ? "Về phòng" : "Back to room"
                  : locale === "vi" ? "Thoát màn hình" : "Exit Screen"}</span>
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
              <span className="hidden min-[440px]:inline">{timeOfDayLabel}</span>
              <span className="min-[440px]:hidden">{phaseText}</span>
            </button>

            <div className="relative" onMouseLeave={() => setVolumeOpen(false)}>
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
                onClick={() => { egg.setPreview("auto"); setDevOpen((p) => !p); }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${
                  devOpen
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

      {mitaLine && secret && cameraMode === "room" && (
        <div role="status" className={`pointer-events-none fixed ${isMobileView ? "bottom-48" : "bottom-24"} left-1/2 -translate-x-1/2 z-30 rounded-2xl bg-[#111426]/90 px-5 py-3 text-sm text-white w-max max-w-[90vw]`}>
          <b className="text-pink-200">Mita</b>　{locale === "vi" ? "Ơ… Cậu cũng nhìn thấy nó à?" : "Oh… Did you see that too?"}
        </div>
      )}
      {IS_DEV_MODE && devOpen && (
        <DevStudioDrawer
          preview={egg.preview}
          slot={egg.slot}
          secretFailed={failedSecret === rigConfig.secretWallpaper}
          setPreview={(mode) => { setFailedSecret(""); egg.setPreview(mode); }}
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
      {isMobileView &&
        cameraMode === "room" &&
        !isLoading &&
        (() => {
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
          return (
            <div
              ref={joystickBaseRef}
              data-workspace-hud="true"
              role="application"
              aria-label={locale === "vi" ? "Joystick di chuyển" : "Movement Joystick"}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (joystickPointerIdRef.current !== null || blockNavigation.current) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                viewActions.current?.cancel();
                returningToRoomRef.current = false;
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
