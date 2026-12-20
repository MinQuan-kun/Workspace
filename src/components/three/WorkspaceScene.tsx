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
  ImagePlus,
  Lamp,
  Sliders,
  Snowflake,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { IkkunOS } from "@/components/three/IkkunOS";
import { Loading3DScreen } from "@/components/three/Loading3DScreen";
import {
  ACCENT_PRESETS,
  ALLOW_PERSONAL_CUSTOMIZE,
  DEFAULT_RIG_CONFIG,
  RIG_STORAGE_KEY,
  type DeskAccessory,
  type RigConfig,
  type ScreenWallpaperMode,
} from "@/components/three/rigConfig";
import { soundEngine } from "@/components/three/soundEngine";

type CameraMode = "room" | "monitor" | "laptop";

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

export function WorkspaceScene() {
  const locale = (useLocale() === "vi" ? "vi" : "en") as "en" | "vi";
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [cameraMode, setCameraMode] = useState<CameraMode>("room");
  const [rigConfig, setRigConfig] = useState<RigConfig>(DEFAULT_RIG_CONFIG);
  const [customizerOpen, setCustomizerOpen] = useState(false);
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
  const isLoadingRef = useRef(true);
  const lastHoverEnterRef = useRef(0);
  const lastHoverExitRef = useRef(0);
  const hasEnteredMonitorRef = useRef(false);
  const returningToRoomRef = useRef(false);
  const rigConfigRef = useRef<RigConfig>(DEFAULT_RIG_CONFIG);
  const applyLaptopScreenRef = useRef<((cfg: RigConfig) => void) | null>(null);
  const webglElRef = useRef<HTMLCanvasElement | null>(null);
  const cssElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    isLoadingRef.current = isLoading;
  }, [isLoading]);

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const raw = localStorage.getItem(RIG_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<RigConfig>;
          setRigConfig((prev) => ({ ...prev, ...parsed }));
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
        localStorage.setItem(RIG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Large custom GIFs may exceed localStorage quota; keep in memory for current session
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
    }
    cameraModeRef.current = cameraMode;
    if (cameraMode === "monitor" || cameraMode === "laptop") {
      lastHoverEnterRef.current = Date.now();
    } else {
      hasEnteredMonitorRef.current = false;
    }

    if (webglElRef.current && cssElRef.current) {
      const inScreen = cameraMode === "monitor" || cameraMode === "laptop";
      webglElRef.current.style.pointerEvents = inScreen ? "none" : "auto";
      cssElRef.current.style.pointerEvents = inScreen ? "auto" : "none";
    }
  }, [cameraMode]);

  useEffect(() => {
    rigConfigRef.current = rigConfig;
    soundEngine.enabled = rigConfig.soundEnabled;
    applyLaptopScreenRef.current?.(rigConfig);
  }, [rigConfig]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    setLoadingProgress(20);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2("#0b0c14", 0.045);

    const isMobile = width < 768;
    const camera = new THREE.PerspectiveCamera(
      isMobile ? 52 : 40,
      width / height,
      0.1,
      50
    );
    const roomCamPos = isMobile
      ? new THREE.Vector3(0.1, 1.85, 4.75)
      : new THREE.Vector3(0.18, 1.72, 3.35);
    const roomTarget = new THREE.Vector3(0.12, 1.18, -0.52);
    const monitorCamPos = isMobile
      ? new THREE.Vector3(0, 1.52, 1.65)
      : new THREE.Vector3(0, 1.52, 0.85);
    const monitorTarget = new THREE.Vector3(0, 1.52, -0.78);
    const rigCamPos = new THREE.Vector3(-0.28, 1.32, 0.58);
    const rigTarget = new THREE.Vector3(-1.38, 1.15, -0.72);

    camera.position.copy(roomCamPos);

    const webglRenderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    webglRenderer.setClearColor(0x000000, 0);
    webglRenderer.setSize(width, height);
    webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    webglRenderer.shadowMap.enabled = true;
    webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    webglRenderer.localClippingEnabled = true;
    webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    webglRenderer.toneMappingExposure = 1.12;
    webglRenderer.outputColorSpace = THREE.SRGBColorSpace;
    webglRenderer.domElement.style.position = "absolute";
    webglRenderer.domElement.style.inset = "0";
    webglRenderer.domElement.style.zIndex = "2";
    webglRenderer.domElement.style.pointerEvents = "auto";
    webglElRef.current = webglRenderer.domElement;
    container.appendChild(webglRenderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(webglRenderer);
    const envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.4;

    const cssRenderer = new CSS3DRenderer();
    cssRenderer.setSize(width, height);
    cssRenderer.domElement.style.position = "absolute";
    cssRenderer.domElement.style.inset = "0";
    cssRenderer.domElement.style.zIndex = "1";
    cssRenderer.domElement.style.pointerEvents = "none";
    cssElRef.current = cssRenderer.domElement;
    container.appendChild(cssRenderer.domElement);

    const controls = new OrbitControls(camera, webglRenderer.domElement);
    controls.target.copy(roomTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.2;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.25;
    controls.minAzimuthAngle = -Math.PI / 3.2;
    controls.maxAzimuthAngle = Math.PI / 3.4;

    // Realistic Multi-Point Lighting
    const ambientLight = new THREE.AmbientLight("#c4b5fd", 0.35);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight("#fff8f0", 1.25);
    keyLight.position.set(2.2, 5.0, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const backWallGlow = new THREE.PointLight("#7856c9", 6.5, 8.5);
    backWallGlow.position.set(0.35, 1.05, -1.28);
    scene.add(backWallGlow);

    const lightbarSpot = new THREE.SpotLight(
      "#f8fafc",
      3.8,
      4.5,
      Math.PI / 3,
      0.6,
      1.2
    );
    lightbarSpot.position.set(0, 2.15, -0.65);
    lightbarSpot.target.position.set(0.15, 0.8, -0.18);
    scene.add(lightbarSpot);
    scene.add(lightbarSpot.target);

    const pcInternalLight = new THREE.PointLight("#a78bfa", 2.8, 3.2);
    pcInternalLight.position.set(-1.72, 1.15, -0.2);
    scene.add(pcInternalLight);

    setLoadingProgress(50);

    // Room Floor + Corner Walls
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshStandardMaterial({
        color: "#0b0d18",
        roughness: 0.72,
        metalness: 0.18,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(14, 28, "#27203e", "#141628");
    grid.position.y = 0.005;
    scene.add(grid);

    const wallMat = new THREE.MeshStandardMaterial({
      color: "#1c1e2e",
      roughness: 0.9,
      metalness: 0.03,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), wallMat);
    backWall.position.set(0, 4, -1.42);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(2.85, 4, 0);
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-2.95, 4, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    // PBR Materials & Procedural Textures
    const whiteDeskMat = new THREE.MeshStandardMaterial({
      color: "#eaecf2",
      roughness: 0.42,
      metalness: 0.08,
    });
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
    const whitePbtMat = new THREE.MeshStandardMaterial({
      color: "#f8fafc",
      roughness: 0.42,
      metalness: 0.05,
    });
    const accentBasicMat = new THREE.MeshBasicMaterial({ color: "#7856c9" });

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
    const vspBadgeTex = createVspBadgeTexture();

    // CLEAN MODERN GAMING DESK (3.80 x 1.58, trimmed right side, flush to corner walls)
    const deskGroup = new THREE.Group();
    scene.add(deskGroup);

    const textureLoader = new THREE.TextureLoader(loadingManager);

    const cleanTabletop = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.06, 1.58),
      new THREE.MeshStandardMaterial({
        color: "#181a24",
        roughness: 0.62,
        metalness: 0.18,
      })
    );
    cleanTabletop.position.set(0.1, 0.77, -0.6);
    cleanTabletop.castShadow = true;
    cleanTabletop.receiveShadow = true;
    deskGroup.add(cleanTabletop);

    // Clean matte steel desk legs & frame (no glitchy baked textures or hanging bars)
    const legGeo = new THREE.BoxGeometry(0.07, 0.74, 1.38);
    const deskLegL = new THREE.Mesh(legGeo, darkMetalMat);
    deskLegL.position.set(-1.68, 0.37, -0.6);
    deskLegL.castShadow = true;
    deskGroup.add(deskLegL);

    const deskLegR = new THREE.Mesh(legGeo, darkMetalMat);
    deskLegR.position.set(1.88, 0.37, -0.6);
    deskLegR.castShadow = true;
    deskGroup.add(deskLegR);

    const crossBeam = new THREE.Mesh(
      new THREE.BoxGeometry(3.52, 0.06, 0.05),
      darkMetalMat
    );
    crossBeam.position.set(0.1, 0.71, -1.18);
    deskGroup.add(crossBeam);

    const rgbStrip = new THREE.Mesh(
      new THREE.BoxGeometry(3.76, 0.024, 0.03),
      accentBasicMat
    );
    rgbStrip.position.set(0.1, 0.77, -1.39);
    scene.add(rgbStrip);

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
    deskMatMesh.position.set(0.12, 0.804, -0.27);
    deskMatMesh.receiveShadow = true;
    scene.add(deskMatMesh);

    // RAZER HUNTSMAN MINI 60% KEYBOARD (centered in front of VSP monitor)
    const kbGroup = new THREE.Group();
    kbGroup.position.set(-0.04, 0.81, -0.29);
    scene.add(kbGroup);

    // A4TECH BLOODY V7 GAMING MOUSE (centered beside keyboard on deskmat)
    const mouseGroup = new THREE.Group();
    mouseGroup.position.set(0.68, 0.81, -0.25);
    scene.add(mouseGroup);

    // Under-Monitor Items: Puck + Soundbar + Mini Plant + Live Digital Clock
    const puck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.066, 0.042, 24),
      darkMetalMat
    );
    puck.position.set(-0.52, 0.822, -0.68);
    puck.castShadow = true;
    scene.add(puck);

    const soundbarGroup = new THREE.Group();
    soundbarGroup.position.set(-0.02, 0.802, -0.74);
    scene.add(soundbarGroup);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.09, 16),
      darkMetalMat
    );
    pot.position.set(0.45, 0.845, -0.7);
    pot.castShadow = true;
    scene.add(pot);

    const plant = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.065, 1),
      new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.72 })
    );
    plant.position.set(0.45, 0.92, -0.7);
    scene.add(plant);

    // 3D Alarm Clock (Real glTF Model + Live Local Time Display)
    const alarmClockGroup = new THREE.Group();
    alarmClockGroup.position.set(0.82, 0.802, -0.68);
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
    monitorGroup.position.set(0, 1.52, -0.82);
    scene.add(monitorGroup);

    const monitorStandGroup = new THREE.Group();
    monitorStandGroup.position.set(0, 0.802, -0.97);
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
      accentBasicMat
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

    const lightBarGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.009, 0.018),
      new THREE.MeshBasicMaterial({ color: "#f8fafc" })
    );
    lightBarGlow.position.y = -0.016;
    lightBarGroup.add(lightBarGlow);

    const crtBackShell = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.9, 0.55),
      new THREE.MeshStandardMaterial({ color: "#c8bfa8", roughness: 0.65 })
    );
    crtBackShell.position.set(0, 0, -0.31);
    crtBackShell.castShadow = true;
    monitorGroup.add(crtBackShell);

    // Live CSS3D Screen fitted inside 3-side frameless VSP G2718Q1 (1.72 x 0.944)
    const osMount = document.createElement("div");
    osMount.style.width = "1280px";
    osMount.style.height = "800px";
    osMount.style.overflow = "hidden";
    osMount.style.backfaceVisibility = "hidden";
    osMount.style.pointerEvents = "auto";
    setOsContainer(osMount);

    const cssObject = new CSS3DObject(osMount);
    cssObject.scale.set(0.00134, 0.00118, 0.00126);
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
    laptopOsMount.style.pointerEvents = "auto";
    setLaptopOsContainer(laptopOsMount);
    let laptopScreenHole: THREE.Mesh | null = null;
    const laptopCamPos = new THREE.Vector3(1.12, 1.15, 0.25);
    const laptopTarget = new THREE.Vector3(1.48, 1.05, -0.44);

    // Click or hover on monitor/laptop in room view -> Focus screen; move off -> Exit
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos.set(e.clientX, e.clientY);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (
        cameraModeRef.current === "monitor" ||
        cameraModeRef.current === "laptop"
      )
        return;
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (dist > 6) return;
      const rect = webglRenderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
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
      }
    };
    const onCanvasPointerMove = (e: PointerEvent) => {
      if (
        isLoadingRef.current ||
        cameraModeRef.current !== "room" ||
        e.buttons !== 0 ||
        Date.now() - lastHoverExitRef.current < 750
      ) {
        return;
      }
      const rect = webglRenderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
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
      }
    };
    const onOsMouseEnter = () => {
      if (
        cameraModeRef.current === "monitor" ||
        cameraModeRef.current === "laptop"
      ) {
        hasEnteredMonitorRef.current = true;
      }
    };
    const onOsMouseLeave = () => {
      if (
        (cameraModeRef.current === "monitor" ||
          cameraModeRef.current === "laptop") &&
        hasEnteredMonitorRef.current &&
        Date.now() - lastHoverEnterRef.current > 750
      ) {
        lastHoverExitRef.current = Date.now();
        hasEnteredMonitorRef.current = false;
        setCameraMode("room");
      }
    };
    webglRenderer.domElement.addEventListener("pointerdown", onPointerDown);
    webglRenderer.domElement.addEventListener("pointerup", onPointerUp);
    webglRenderer.domElement.addEventListener("pointermove", onCanvasPointerMove);
    osMount.addEventListener("mouseenter", onOsMouseEnter);
    osMount.addEventListener("mouseleave", onOsMouseLeave);
    laptopOsMount.addEventListener("mouseenter", onOsMouseEnter);
    laptopOsMount.addEventListener("mouseleave", onOsMouseLeave);

    // GAMING LAPTOP ON THE RIGHT (Real Acer Nitro V15 3D Model via GLTFLoader)
    const laptopGroup = new THREE.Group();
    laptopGroup.position.set(1.48, 0.802, -0.44);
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

    // Dynamic Laptop Screen Textures (glTF Display material uses flipY = false)
    let laptopDisplayMat: THREE.MeshStandardMaterial | null = null;
    let originalNitroMap: THREE.Texture | null = null;
    let originalNitroEmissiveMap: THREE.Texture | null = null;

    const laptopScreenCanvas = document.createElement("canvas");
    laptopScreenCanvas.width = 640;
    laptopScreenCanvas.height = 400;
    const laptopScreenCtx = laptopScreenCanvas.getContext("2d");
    const laptopCanvasTex = new THREE.CanvasTexture(laptopScreenCanvas);
    laptopCanvasTex.colorSpace = THREE.SRGBColorSpace;
    laptopCanvasTex.flipY = false;

    const heroArtTex = textureLoader.load("/images/hero/hero-bg.jpg");
    heroArtTex.colorSpace = THREE.SRGBColorSpace;
    heroArtTex.flipY = false;

    const wallPosterBgTex = textureLoader.load("/images/hero/hero-bg.jpg");
    wallPosterBgTex.colorSpace = THREE.SRGBColorSpace;
    const wallPosterCharTex = textureLoader.load(
      "/images/hero/hero-character.jpg"
    );
    wallPosterCharTex.colorSpace = THREE.SRGBColorSpace;

    // BACK WALL POSTERS (Framed anime & portfolio art)
    const createWallPoster = (
      tex: THREE.Texture,
      w: number,
      h: number,
      x: number,
      y: number
    ) => {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.03),
        darkMetalMat
      );
      frame.position.set(x, y, -1.4);
      frame.castShadow = true;
      scene.add(frame);

      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      art.position.set(x, y, -1.382);
      scene.add(art);
    };

    createWallPoster(wallPosterCharTex, 0.68, 0.9, -1.18, 2.38);
    createWallPoster(wallPosterBgTex, 1.08, 0.62, 1.18, 2.38);

    // MANGA / LIGHT NOVEL BOOKSHELF ("Tủ truyện") ON THE LEFT
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(-2.35, 0, -0.92);
    shelfGroup.rotation.y = 0.22;
    scene.add(shelfGroup);

    const shelfW = 0.88;
    const shelfH = 2.05;
    const shelfD = 0.38;

    const shelfBack = new THREE.Mesh(
      new THREE.BoxGeometry(shelfW, shelfH, 0.025),
      darkMetalMat
    );
    shelfBack.position.set(0, shelfH / 2, -shelfD / 2);
    shelfBack.castShadow = true;
    shelfGroup.add(shelfBack);

    const shelfSideGeo = new THREE.BoxGeometry(0.035, shelfH, shelfD);
    const shelfL = new THREE.Mesh(shelfSideGeo, darkMetalMat);
    shelfL.position.set(-shelfW / 2, shelfH / 2, 0);
    shelfL.castShadow = true;
    shelfGroup.add(shelfL);

    const shelfR = new THREE.Mesh(shelfSideGeo, darkMetalMat);
    shelfR.position.set(shelfW / 2, shelfH / 2, 0);
    shelfR.castShadow = true;
    shelfGroup.add(shelfR);

    const mangaColors = [
      "#e2e8f0",
      "#a78bfa",
      "#7dd3fc",
      "#f43f5e",
      "#38bdf8",
      "#fbbf24",
      "#c084fc",
      "#f8fafc",
    ];
    const shelfLevels = [0.04, 0.55, 1.05, 1.55, 2.02];
    shelfLevels.forEach((sy, levelIdx) => {
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(shelfW, 0.03, shelfD),
        darkMetalMat
      );
      plank.position.set(0, sy, 0);
      plank.castShadow = true;
      plank.receiveShadow = true;
      shelfGroup.add(plank);

      if (levelIdx < shelfLevels.length - 1) {
        let bx = -shelfW / 2 + 0.06;
        let idx = levelIdx * 7;
        while (bx < shelfW / 2 - 0.1) {
          const bw = 0.032 + ((idx * 13) % 3) * 0.008;
          const bh = 0.28 + ((idx * 7) % 4) * 0.03;
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(bw, bh, 0.24),
            new THREE.MeshStandardMaterial({
              color: mangaColors[idx % mangaColors.length],
              roughness: 0.55,
            })
          );
          book.position.set(bx + bw / 2, sy + 0.015 + bh / 2, 0.02);
          book.castShadow = true;
          shelfGroup.add(book);
          bx += bw + 0.006;
          idx++;
        }
      }
    });

    let customScreenTex: THREE.Texture | null = null;
    let lastCustomSrc = "";

    // Animated GIF Frame Player using WebCodecs ImageDecoder
    interface GifFrameItem {
      bitmap: ImageBitmap;
      durationMs: number;
    }
    let gifFrames: GifFrameItem[] = [];
    let gifFrameIdx = 0;
    let gifElapsedMs = 0;
    let gifActive = false;

    const clearGifFrames = () => {
      gifActive = false;
      gifFrames.forEach((f) => f.bitmap.close());
      gifFrames = [];
      gifFrameIdx = 0;
      gifElapsedMs = 0;
    };

    const decodeGifDataUrl = async (dataUrl: string) => {
      clearGifFrames();
      try {
        const ImageDecoderCtor = (
          window as unknown as {
            ImageDecoder?: new (init: {
              data: BufferSource;
              type: string;
            }) => {
              tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } };
              decode: (opts: { frameIndex: number }) => Promise<{
                image: {
                  duration?: number;
                  close: () => void;
                } & CanvasImageSource;
              }>;
              close: () => void;
            };
          }
        ).ImageDecoder;
        if (!ImageDecoderCtor) return false;

        const resp = await fetch(dataUrl);
        const buf = await resp.arrayBuffer();
        const decoder = new ImageDecoderCtor({ data: buf, type: "image/gif" });
        await decoder.tracks.ready;
        const count = Math.min(
          decoder.tracks.selectedTrack?.frameCount ?? 1,
          180
        );
        const decoded: GifFrameItem[] = [];
        for (let i = 0; i < count; i++) {
          const res = await decoder.decode({ frameIndex: i });
          const bitmap = await createImageBitmap(res.image);
          const durMs = Math.max(20, Math.round((res.image.duration ?? 80000) / 1000));
          res.image.close();
          decoded.push({ bitmap, durationMs: durMs });
        }
        decoder.close();

        if (decoded.length > 0 && rigConfigRef.current.laptopScreen === "custom") {
          gifFrames = decoded;
          gifFrameIdx = 0;
          gifElapsedMs = 0;
          gifActive = true;
          if (laptopDisplayMat) {
            laptopDisplayMat.map = laptopCanvasTex;
            laptopDisplayMat.emissiveMap = laptopCanvasTex;
            laptopDisplayMat.emissive = new THREE.Color("#ffffff");
            laptopDisplayMat.emissiveIntensity = 0.85;
            laptopDisplayMat.needsUpdate = true;
          }
          return true;
        }
        decoded.forEach((d) => d.bitmap.close());
      } catch (err) {
        console.warn("GIF decode fallback to static image:", err);
      }
      return false;
    };

    const applyLaptopScreen = (cfg: RigConfig) => {
      if (!laptopDisplayMat) return;
      let targetTex: THREE.Texture | null = null;

      if (cfg.laptopScreen !== "custom") {
        clearGifFrames();
      }

      if (cfg.laptopScreen === "nitro") {
        targetTex = originalNitroMap;
      } else if (cfg.laptopScreen === "hero-art") {
        targetTex = heroArtTex;
      } else if (cfg.laptopScreen === "custom" && cfg.laptopCustomImage) {
        const isGif = cfg.laptopCustomImage.startsWith("data:image/gif");
        if (cfg.laptopCustomImage !== lastCustomSrc) {
          lastCustomSrc = cfg.laptopCustomImage;
          if (isGif) {
            void decodeGifDataUrl(cfg.laptopCustomImage);
          } else {
            clearGifFrames();
            customScreenTex?.dispose();
      standeeTex?.dispose();
      standeeTextures.forEach((t) => t.dispose());
      standeeFrameMeshes.forEach((m) =>
        (m.material as THREE.Material).dispose()
      );
      standeeMat.dispose();
            customScreenTex = textureLoader.load(cfg.laptopCustomImage);
            customScreenTex.colorSpace = THREE.SRGBColorSpace;
            customScreenTex.flipY = false;
          }
        }
        targetTex = isGif && gifActive ? laptopCanvasTex : customScreenTex;
      } else {
        targetTex = laptopCanvasTex;
      }

      if (targetTex) {
        laptopDisplayMat.map = targetTex;
        if (cfg.laptopScreen === "nitro") {
          laptopDisplayMat.emissiveMap = originalNitroEmissiveMap;
        } else {
          laptopDisplayMat.emissiveMap = targetTex;
          laptopDisplayMat.emissive = new THREE.Color("#ffffff");
          laptopDisplayMat.emissiveIntensity = 0.85;
        }
        laptopDisplayMat.needsUpdate = true;
      }
    };
    applyLaptopScreenRef.current = applyLaptopScreen;

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/");
    const gltfLoader = new GLTFLoader(loadingManager);
    gltfLoader.setDRACOLoader(dracoLoader);
    // Load Q Acoustics M3 Soundbar GLB
    gltfLoader.load(
      "/models/soundbar.glb",
      (gltf) => {
        const sbModel = gltf.scene;
        const computeSbBox = () => {
          sbModel.updateMatrixWorld(true);
          const box = new THREE.Box3();
          sbModel.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh) return;
            const mName = mesh.name.toLowerCase();
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];
            const isFloor =
              mName === "plane" ||
              mName === "plane_0" ||
              mats.some((m) => m?.name?.toLowerCase() === "floor");
            if (isFloor) {
              mesh.visible = false;
              return;
            }
            box.expandByObject(mesh);
          });
          return box;
        };

        const rawBox = computeSbBox();
        const rawSize = rawBox.getSize(new THREE.Vector3());
        if (rawSize.z > rawSize.x) {
          sbModel.rotation.y = Math.PI / 2;
        }
        const alignedBox = computeSbBox();
        const alignedWidth = alignedBox.getSize(new THREE.Vector3()).x || 1;
        sbModel.scale.setScalar(0.68 / alignedWidth);

        const finalBox = computeSbBox();
        const center = finalBox.getCenter(new THREE.Vector3());
        sbModel.position.x -= center.x;
        sbModel.position.z -= center.z;
        sbModel.position.y -= finalBox.min.y;

        sbModel.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh && mesh.visible) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];
            for (const mat of mats) {
              if (!mat) continue;
              const std = mat as THREE.MeshStandardMaterial;
              std.map = null;
              std.color.setHex(0x14161f);
              std.roughness = 0.48;
              std.metalness = 0.32;
              std.envMapIntensity = 0.45;
              std.needsUpdate = true;
            }
          }
        });
        soundbarGroup.add(sbModel);
      },
      undefined,
      (err) => {
        console.error("Failed to load soundbar model:", err);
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

        // Snowman on left desk near Miku & PC, Stocking on bookshelf
        placeProp("WBA_Decoration_SnowmanOrnament", 0.17, [-1.34, 0.802, -0.02], 0.35);
        placeProp("WBA_Decoration_StockingCandyCane", 0.2, [-2.12, 1.565, -0.78], 0.22);

        // Santa on desk near LED clock & Star Topper on top of bookshelf
        placeProp("WBA_Decoration_SantaOrnament", 0.17, [1.02, 0.802, -0.52], -0.25);
        placeProp("WBA_Decoration_StarTopper", 0.22, [-2.35, 2.04, -0.92], 0.22);
      },
      undefined,
      (err) => {
        console.error("Failed to load christmas-decor model:", err);
      }
    );

    // Load Razer Huntsman Mini keyboard
    gltfLoader.load(
      "/models/razer-huntsman.glb",
      (gltf) => {
        const kbModel = gltf.scene;
        const computeBodyBox = () => {
          kbModel.updateMatrixWorld(true);
          const box = new THREE.Box3();
          kbModel.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh) return;
            const lowerName = mesh.name.toLowerCase();
            if (lowerName.includes("wire") || lowerName.includes("cable")) {
              mesh.visible = false;
              return;
            }
            box.expandByObject(mesh);
          });
          return box;
        };

        const refBox = computeBodyBox();
        const refSize = refBox.getSize(new THREE.Vector3());

        // Align keyboard horizontally along X axis
        if (refSize.z > refSize.x) {
          kbModel.rotation.y = Math.PI / 2;
        }

        const alignedRefBox = computeBodyBox();
        const alignedWidth = alignedRefBox.getSize(new THREE.Vector3()).x || 1;
        const scale = 0.9 / alignedWidth;
        kbModel.scale.setScalar(scale);

        // Center keyboard body at (0, 0, 0) inside kbGroup and rest bottom on deskmat
        const finalBodyBox = computeBodyBox();
        const bodyCenter = finalBodyBox.getCenter(new THREE.Vector3());
        kbModel.position.x -= bodyCenter.x;
        kbModel.position.z -= bodyCenter.z;
        kbModel.position.y -= finalBodyBox.min.y;

        kbModel.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh && mesh.visible) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        kbGroup.add(kbModel);
      },
      undefined,
      (err) => {
        console.error("Failed to load Razer Huntsman Mini model:", err);
      }
    );

    // Load PC Case from cyberpunk-desk GLB
    gltfLoader.load(
      "/models/cyberpunk-desk.glb",
      (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);

        const pcMesh = root.getObjectByName("Object_8") as
          | THREE.Mesh
          | undefined;

        const extractWithWorldTransform = (objs: THREE.Object3D[]) => {
          const wrap = new THREE.Group();
          for (const obj of objs) {
            const clone = obj.clone(true);
            clone.position.set(0, 0, 0);
            clone.rotation.set(0, 0, 0);
            clone.scale.set(1, 1, 1);
            clone.rotation.x = -Math.PI / 2;
            clone.traverse((c) => {
              const m = c as THREE.Mesh;
              if (m.isMesh) {
                m.castShadow = true;
                m.receiveShadow = true;
                const mats = Array.isArray(m.material)
                  ? m.material
                  : [m.material];
                mats.forEach((mat) => {
                  if (mat) mat.side = THREE.DoubleSide;
                });
              }
            });
            wrap.add(clone);
          }
          wrap.updateMatrixWorld(true);
          return wrap;
        };

        if (pcMesh) {
          const pcWrap = extractWithWorldTransform([pcMesh]);
          const pBox = new THREE.Box3().setFromObject(pcWrap);
          const pSize = pBox.getSize(new THREE.Vector3());
          const scale = 0.85 / (pSize.y || 1);
          pcWrap.scale.setScalar(scale);
          const finalBox = new THREE.Box3().setFromObject(pcWrap);
          const center = finalBox.getCenter(new THREE.Vector3());
          pcWrap.position.x -= center.x;
          pcWrap.position.z -= center.z - 0.02;
          pcWrap.position.y -= finalBox.min.y;
          pcGroup.add(pcWrap);

          // Clip only the far-rear / right-protruding power cord & outlet while keeping the full PC tower intact
          pcGroup.updateMatrixWorld(true);
          const clipRearPlane = new THREE.Plane(
            new THREE.Vector3(0, 0, 1),
            0.29
          ).applyMatrix4(pcGroup.matrixWorld);
          const clipCordRightPlane = new THREE.Plane(
            new THREE.Vector3(-1, 0, 0),
            0.24
          ).applyMatrix4(pcGroup.matrixWorld);
          pcWrap.traverse((c) => {
            const m = c as THREE.Mesh;
            if (m.isMesh) {
              const mats = Array.isArray(m.material)
                ? m.material
                : [m.material];
              mats.forEach((mat) => {
                if (mat) {
                  mat.clippingPlanes = [clipRearPlane, clipCordRightPlane];
                  mat.needsUpdate = true;
                }
              });
            }
          });
        }
      },
      undefined,
      (err) => {
        console.error("Failed to load cyberpunk-desk model:", err);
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
              } else if (mat.name === "Glass" || mat.transparent) {
                mat.depthWrite = false;
                mat.side = THREE.DoubleSide;
                isTransparentMesh = true;
              } else {
                mat.side = THREE.DoubleSide;
                if (mat.name === "Display") {
                  displayMesh = mesh;
                  laptopDisplayMat = mat as THREE.MeshStandardMaterial;
                  originalNitroMap = laptopDisplayMat.map;
                  originalNitroEmissiveMap = laptopDisplayMat.emissiveMap;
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
            .addScaledVector(avgNormal, 0.004);

          // Hide original Nitro display mesh so it never occludes the CSS3D IKKUN.OS screen
          disp.visible = false;
          if (laptopDisplayMat) {
            laptopDisplayMat.map = null;
            laptopDisplayMat.emissiveMap = null;
            laptopDisplayMat.color.setHex(0x05060b);
            laptopDisplayMat.emissive.setHex(0x000000);
            laptopDisplayMat.needsUpdate = true;
          }

          // Mount IKKUN.OS CSS3D screen + WebGL hole-punch flush onto Nitro V15 display
          const laptopCssObject = new CSS3DObject(laptopOsMount);
          laptopCssObject.scale.set(
            (planeW * 0.96) / 1280,
            (planeH * 0.95) / 800,
            1
          );
          laptopCssObject.position.copy(screenPos);
          laptopCssObject.quaternion.copy(planeQuat);
          laptopTiltPivot.add(laptopCssObject);
          markCssDirty();

          laptopScreenHole = new THREE.Mesh(
            new THREE.PlaneGeometry(planeW * 0.96, planeH * 0.95),
            new THREE.MeshBasicMaterial({
              color: 0x000000,
              opacity: 0,
              blending: THREE.NoBlending,
              side: THREE.FrontSide,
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

        applyLaptopScreen(rigConfigRef.current);
      },
      undefined,
      (err) => {
        console.error("Failed to load Nitro V15 model:", err);
      }
    );

    // CYBERPUNK PC CASE ON THE LEFT (closer to back wall & monitor)
    const pcGroup = new THREE.Group();
    pcGroup.position.set(-1.38, 0.802, -0.72);
    pcGroup.rotation.y = 0.16;
    scene.add(pcGroup);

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
    mikuGroup.position.set(-1.02, 0.81, -0.74);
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

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.fov = w < 768 ? 52 : 40;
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
        setCustomizerOpen((open) => {
          if (open) return false;
          if (cameraModeRef.current !== "room") {
            setCameraMode("room");
          }
          return false;
        });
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
    let lastClockUpdate = -1;
    let lastFrameTime = performance.now();

    const lastCssMatrix = new THREE.Matrix4();
    let cssDirty = true;
    const markCssDirty = () => {
      cssDirty = true;
    };

    const animate = () => {
      if (document.hidden) {
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(animate);
        return;
      }
      if (isLoadingRef.current && firstFrameAfterLoad) {
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(animate);
        return;
      }
      const nowMs = performance.now();
      const dtMs = Math.min(100, nowMs - lastFrameTime);
      lastFrameTime = nowMs;
      const elapsed = clock.getElapsedTime();
      const cfg = rigConfigRef.current;

      accentBasicMat.color.set(cfg.accentColor);
      backWallGlow.color.set(cfg.accentColor);
      pcInternalLight.color.set(cfg.accentColor);

      crtBackShell.visible = false;
      laptopGroup.visible = true;
      bezelMat.color.set("#0b0d14");

      mikuGroup.visible =
        cfg.deskAccessory === "both" || cfg.deskAccessory === "miku-standee";
      christmasGroup.visible = cfg.christmasEvent;

      if (cfg.christmasEvent) {
        fairyBulbs.forEach((b) => {
          const scale = 0.82 + Math.sin(elapsed * 4 + b.phase) * 0.25;
          b.mesh.scale.setScalar(scale);
        });
        const posArr = snowGeo.attributes.position
          .array as Float32Array;
        for (let s = 0; s < snowCount; s++) {
          posArr[s * 3 + 1] -= 0.008;
          posArr[s * 3] += Math.sin(elapsed + s) * 0.0015;
          if (posArr[s * 3 + 1] < 0.05) {
            posArr[s * 3 + 1] = 4.2;
          }
        }
        snowGeo.attributes.position.needsUpdate = true;
      }

      const sec = Math.floor(elapsed);
      if (sec !== lastClockUpdate || cfg.laptopScreen === "telemetry") {
        if (sec !== lastClockUpdate) {
          lastClockUpdate = sec;
          const now = new Date();
          const timeStr = now.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          });
          const dayStr = now
            .toLocaleDateString("en-US", { weekday: "long" })
            .toUpperCase();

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
            if (alarmClockMat) {
              alarmClockMat.needsUpdate = true;
            }
          }

          if (laptopScreenCtx && cfg.laptopScreen === "monday-clock") {
            const grad = laptopScreenCtx.createLinearGradient(0, 0, 640, 400);
            grad.addColorStop(0, "#1e3a8a");
            grad.addColorStop(0.55, "#60a5fa");
            grad.addColorStop(1, cfg.accentColor);
            laptopScreenCtx.fillStyle = grad;
            laptopScreenCtx.fillRect(0, 0, 640, 400);

            laptopScreenCtx.fillStyle = "rgba(255,255,255,0.2)";
            laptopScreenCtx.beginPath();
            laptopScreenCtx.ellipse(320, 260, 400, 75, -0.08, 0, Math.PI * 2);
            laptopScreenCtx.fill();

            laptopScreenCtx.fillStyle = "#ffffff";
            laptopScreenCtx.font = "bold 42px sans-serif";
            laptopScreenCtx.textAlign = "center";
            laptopScreenCtx.fillText(dayStr, 320, 175);
            laptopScreenCtx.font = "20px monospace";
            laptopScreenCtx.fillText(`IKKUN // ${timeStr}`, 320, 220);
            laptopCanvasTex.needsUpdate = true;
          }
        }

        if (
          laptopScreenCtx &&
          cfg.laptopScreen === "telemetry" &&
          Math.floor(elapsed * 12) % 2 === 0
        ) {
          laptopScreenCtx.fillStyle = "#080910";
          laptopScreenCtx.fillRect(0, 0, 640, 400);
          laptopScreenCtx.fillStyle = cfg.accentColor;
          laptopScreenCtx.font = "bold 24px monospace";
          laptopScreenCtx.textAlign = "left";
          laptopScreenCtx.fillText("NITRO V15 // IKKUN.SYS", 36, 54);

          laptopScreenCtx.fillStyle = "#7dd3fc";
          laptopScreenCtx.font = "18px monospace";
          laptopScreenCtx.fillText(
            `GPU: RTX · ${Math.floor(44 + Math.sin(elapsed) * 5)}°C`,
            36,
            98
          );
          laptopScreenCtx.fillText("RESONANCE ENGINE: ACTIVE", 36, 130);

          for (let b = 0; b < 22; b++) {
            const barH =
              25 + Math.abs(Math.sin(elapsed * 2.8 + b * 0.5)) * 165;
            laptopScreenCtx.fillStyle =
              b % 3 === 0 ? "#7dd3fc" : cfg.accentColor;
            laptopScreenCtx.fillRect(36 + b * 26, 360 - barH, 16, barH);
          }
          laptopCanvasTex.needsUpdate = true;
        }
      }

      // Render animated GIF frame onto Laptop screen when custom GIF is active
      if (
        gifActive &&
        gifFrames.length > 0 &&
        laptopScreenCtx &&
        cfg.laptopScreen === "custom"
      ) {
        gifElapsedMs += dtMs;
        const current = gifFrames[gifFrameIdx];
        if (gifElapsedMs >= current.durationMs) {
          gifElapsedMs = 0;
          gifFrameIdx = (gifFrameIdx + 1) % gifFrames.length;
        }
        laptopScreenCtx.clearRect(0, 0, 640, 400);
        laptopScreenCtx.drawImage(gifFrames[gifFrameIdx].bitmap, 0, 0, 640, 400);
        laptopCanvasTex.needsUpdate = true;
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

      const targetIntensity = cfg.lampOn ? 6.5 : 0.4;
      backWallGlow.intensity +=
        (targetIntensity - backWallGlow.intensity) * 0.1;
      lightbarSpot.intensity = cfg.lampOn ? 3.8 : 0.3;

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
        controls.enabled = true;

        // Smooth WASD / Arrow camera movement in Room Mode
        if (keysPressed.size > 0) {
          const speed = 0.045;
          camera.getWorldDirection(moveForward);
          moveForward.y = 0;
          moveForward.normalize();
          moveRight.crossVectors(moveForward, camera.up).normalize();

          const delta = new THREE.Vector3();
          if (keysPressed.has("w") || keysPressed.has("arrowup")) {
            delta.addScaledVector(moveForward, speed);
          }
          if (keysPressed.has("s") || keysPressed.has("arrowdown")) {
            delta.addScaledVector(moveForward, -speed);
          }
          if (keysPressed.has("a") || keysPressed.has("arrowleft")) {
            delta.addScaledVector(moveRight, -speed);
          }
          if (keysPressed.has("d") || keysPressed.has("arrowright")) {
            delta.addScaledVector(moveRight, speed);
          }

          camera.position.add(delta);
          controls.target.add(delta);
        }

        controls.update();

        // Hard wall collision bounds so camera never clips outside left/right/back walls
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -2.55, 2.45);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, 0.15, 4.9);
        controls.target.x = THREE.MathUtils.clamp(controls.target.x, -2.1, 2.0);
        controls.target.z = THREE.MathUtils.clamp(controls.target.z, -1.15, 1.2);
      }

      points.rotation.y = elapsed * 0.025;

      webglRenderer.render(scene, camera);
      camera.updateMatrixWorld();
      if (cssDirty || !lastCssMatrix.equals(camera.matrixWorld)) {
        cssRenderer.render(scene, camera);
        lastCssMatrix.copy(camera.matrixWorld);
        cssDirty = false;
      }

      if (assetsReady && !firstFrameAfterLoad) {
        firstFrameAfterLoad = true;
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
      osMount.removeEventListener("mouseenter", onOsMouseEnter);
      osMount.removeEventListener("mouseleave", onOsMouseLeave);
      laptopOsMount.removeEventListener("mouseenter", onOsMouseEnter);
      laptopOsMount.removeEventListener("mouseleave", onOsMouseLeave);
      cancelAnimationFrame(rafId);
      dracoLoader.dispose();
      controls.dispose();
      pmremGenerator.dispose();
      envTexture.dispose();
      applyLaptopScreenRef.current = null;
      clearGifFrames();
      feltTex.dispose();
      vspBadgeTex.dispose();
      alarmClockTex.dispose();
      laptopCanvasTex.dispose();
      heroArtTex.dispose();
      wallPosterBgTex.dispose();
      wallPosterCharTex.dispose();
      customScreenTex?.dispose();
      standeeTex?.dispose();
      standeeTextures.forEach((t) => t.dispose());
      standeeFrameMeshes.forEach((m) =>
        (m.material as THREE.Material).dispose()
      );
      standeeMat.dispose();
      webglRenderer.dispose();
      webglElRef.current = null;
      cssElRef.current = null;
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

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0c14]">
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
            screenMode={rigConfig.monitorScreen}
            customWallpaper={rigConfig.monitorCustomImage}
            isFocused={cameraMode === "monitor"}
            rigConfig={rigConfig}
            onUpdateRig={updateRig}
            onFocusMonitor={() => setCameraMode("monitor")}
            onExitMonitor={() => setCameraMode("room")}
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
            screenMode={rigConfig.laptopScreen}
            customWallpaper={rigConfig.laptopCustomImage}
            isFocused={cameraMode === "laptop"}
            rigConfig={rigConfig}
            onUpdateRig={updateRig}
            onFocusMonitor={() => setCameraMode("laptop")}
            onExitMonitor={() => setCameraMode("room")}
            onToggleLocale={() => {
              const nextLocale = locale === "en" ? "vi" : "en";
              window.location.href = `/${nextLocale}/3d`;
            }}
          />,
          laptopOsContainer
        )}

      {/* Top HUD Controls */}
      <div className="pointer-events-none fixed top-0 inset-x-0 z-30 p-4 sm:p-6 flex items-center justify-end gap-3">
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => updateRig({ soundEnabled: !rigConfig.soundEnabled })}
            title="Toggle Sound SFX"
            className="h-9 w-9 rounded-full glass-panel hover:border-lavender/45 flex items-center justify-center text-light cursor-pointer"
          >
            {rigConfig.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-spectral" />
            ) : (
              <VolumeX className="h-4 w-4 text-muted" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              updateRig({ christmasEvent: !rigConfig.christmasEvent })
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${rigConfig.christmasEvent
                ? "bg-emerald-600/85 text-white border border-amber-300/60 shadow-[0_0_16px_rgba(16,185,129,0.45)]"
                : "glass-panel text-muted hover:text-white"
              }`}
          >
            <Snowflake className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Event: Noel</span>
          </button>

          <button
            type="button"
            onClick={() => updateRig({ lampOn: !rigConfig.lampOn })}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${rigConfig.lampOn
                ? "bg-resonance/80 text-white border border-lavender/50"
                : "glass-panel text-muted"
              }`}
          >
            <Lamp className="h-3.5 w-3.5" />
            <span className="hidden md:inline">
              {locale === "vi" ? "Đèn" : "Lamp"}
            </span>
          </button>

          {ALLOW_PERSONAL_CUSTOMIZE && (
            <button
              type="button"
              onClick={() => setCustomizerOpen((p) => !p)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${customizerOpen
                  ? "bg-spectral/25 text-spectral border border-spectral/50"
                  : "glass-panel text-light hover:border-lavender/45"
                }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {locale === "vi" ? "Thiết kế PC" : "Customize PC"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 3D PC Customizer Floating Drawer */}
      {ALLOW_PERSONAL_CUSTOMIZE && customizerOpen && cameraMode === "room" && (
        <div className="fixed top-28 sm:top-20 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-80 max-h-[70vh] overflow-y-auto rounded-2xl glass-panel-elevated p-5 space-y-4 shadow-2xl border border-lavender/35">
          <div className="flex items-center justify-between">
            <div className="font-mono text-xs uppercase tracking-widest text-spectral">
              {locale === "vi" ? "TÙY BIẾN GÓC MÁY 3D" : "3D RIG STUDIO"}
            </div>
            <button
              type="button"
              onClick={() => setCustomizerOpen(false)}
              className="text-muted hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[11px] text-muted uppercase">
              Desk Setup
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["both", "All"],
                  ["crystal-lamp", "Crystal"],
                  ["miku-standee", "Miku"],
                ] as [DeskAccessory, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateRig({ deskAccessory: id })}
                  className={`py-1.5 rounded-lg font-mono text-xs cursor-pointer ${rigConfig.deskAccessory === id
                      ? "bg-resonance text-white"
                      : "bg-void/60 text-muted hover:text-white"
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[11px] text-muted uppercase">
              {locale === "vi" ? "Màn hình chính (VSP)" : "Main Monitor"}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ["hero-art", "Anime World"],
                  ["monday-clock", "Windows Blue"],
                  ["telemetry", "Cyber Dark"],
                  ["nitro", "Avatar"],
                ] as [ScreenWallpaperMode, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateRig({ monitorScreen: id })}
                  className={`py-1.5 px-2 rounded-lg font-mono text-[11px] cursor-pointer ${rigConfig.monitorScreen === id
                      ? "bg-resonance text-white"
                      : "bg-void/60 text-muted hover:text-white"
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="mt-1.5 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-spectral/35 bg-void/70 hover:bg-spectral/15 py-1.5 font-mono text-[11px] text-spectral cursor-pointer transition-colors">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>
                {locale === "vi"
                  ? "Tải ảnh / GIF màn hình chính..."
                  : "Upload Main Monitor Image / GIF..."}
              </span>
              <input
                type="file"
                accept="image/*,.gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === "string") {
                      updateRig({
                        monitorScreen: "custom",
                        monitorCustomImage: reader.result,
                      });
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[11px] text-muted uppercase">
              {locale === "vi" ? "Màn hình Laptop" : "Laptop Screen"}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ["monday-clock", "Windows Blue"],
                  ["hero-art", "Anime World"],
                  ["telemetry", "Cyber Dark"],
                  ["nitro", "Avatar"],
                ] as [ScreenWallpaperMode, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateRig({ laptopScreen: id })}
                  className={`py-1.5 px-2 rounded-lg font-mono text-[11px] cursor-pointer ${rigConfig.laptopScreen === id
                      ? "bg-resonance text-white"
                      : "bg-void/60 text-muted hover:text-white"
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="mt-1.5 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-spectral/35 bg-void/70 hover:bg-spectral/15 py-1.5 font-mono text-[11px] text-spectral cursor-pointer transition-colors">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>
                {locale === "vi"
                  ? "Tải ảnh / GIF màn hình laptop..."
                  : "Upload Laptop Image / GIF..."}
              </span>
              <input
                type="file"
                accept="image/*,.gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === "string") {
                      updateRig({
                        laptopScreen: "custom",
                        laptopCustomImage: reader.result,
                      });
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[11px] text-muted uppercase">
              {locale === "vi" ? "Sự kiện đặc biệt" : "Special Event"}
            </div>
            <button
              type="button"
              onClick={() =>
                updateRig({ christmasEvent: !rigConfig.christmasEvent })
              }
              className={`w-full py-2 px-3 rounded-lg font-mono text-xs flex items-center justify-between cursor-pointer transition-colors ${rigConfig.christmasEvent
                  ? "bg-emerald-600/85 text-white border border-amber-300/50"
                  : "bg-void/60 text-muted hover:text-white"
                }`}
            >
              <span>{locale === "vi" ? "Giáng Sinh / Noel" : "Christmas / Noel"}</span>
              <span>{rigConfig.christmasEvent ? "ON" : "OFF"}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[11px] text-muted uppercase">
              RGB Lighting
            </div>
            <div className="flex items-center gap-2.5">
              {ACCENT_PRESETS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => updateRig({ accentColor: c.hex })}
                  title={c.name}
                  style={{ backgroundColor: c.hex }}
                  className={`h-7 w-7 rounded-full cursor-pointer border-2 transition-transform ${rigConfig.accentColor === c.hex
                      ? "border-white scale-110"
                      : "border-transparent opacity-75"
                    }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {cameraMode === "room" && !isLoading && (
        <div className="pointer-events-none fixed bottom-5 inset-x-0 z-30 flex justify-center px-4">
          <div className="rounded-full glass-panel px-5 py-2 font-mono text-[11px] tracking-wider text-muted text-center">
            {locale === "vi"
              ? "WASD / Kéo để di chuyển · Cuộn để thu phóng · Nhấn màn hình để vào IKKUN.OS · ESC để thoát"
              : "WASD / Drag to move · Scroll to zoom · Click monitor for IKKUN.OS · ESC to exit"}
          </div>
        </div>
      )}
    </div>
  );
}
