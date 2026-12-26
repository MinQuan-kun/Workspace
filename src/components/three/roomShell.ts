import * as THREE from "three";
import { unit, left, back, oakTexture, box, group, batchStatic } from "./roomKit";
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

function createWallPlasterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#e1ded9";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const rx = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const ry = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
    const x = Math.floor(rx * size);
    const y = Math.floor(ry * size);
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.018)" : "rgba(15,23,42,0.019)";
    ctx.fillRect(x, y, 1, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createShell(scene: THREE.Scene) {
  const cubeWidthX = 4.2 * unit,
    cubeDepthZ = 3.6 * unit,
    wallHeight = 2.7 * unit,
    wallThick = 0.18;
  const cubeCenterX = left + cubeWidthX / 2,
    cubeCenterZ = back + cubeDepthZ / 2;
  const floorTopMat = new THREE.MeshStandardMaterial({
    map: oakTexture(true),
    roughness: 0.58,
    metalness: 0.08,
    envMapIntensity: 0.65,
  });
  const floorEdgeMat = new THREE.MeshStandardMaterial({
    color: "#2b425c",
    roughness: 0.7,
    metalness: 0.15,
  });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(cubeWidthX, 0.24, cubeDepthZ), [
    floorEdgeMat,
    floorEdgeMat,
    floorTopMat,
    floorEdgeMat,
    floorEdgeMat,
    floorEdgeMat,
  ]);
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
  const rearWall = group(scene);
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(cubeWidthX, wallHeight, wallThick),
    wallMat
  );
  backWall.position.set(cubeCenterX, wallHeight / 2, -1.45 - wallThick / 2);
  backWall.receiveShadow = true;
  rearWall.add(backWall);

  const winHoleMinY = 2.12;
  const winHoleMaxY = 4.49;
  const winHoleMinZ = 0.86;
  const winHoleMaxZ = 4.34;
  const leftWallZMin = cubeCenterZ - cubeDepthZ / 2;
  const leftWallZMax = cubeCenterZ + cubeDepthZ / 2;

  const addLeftWallPart = (w: number, h: number, d: number, y: number, z: number) => {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    part.position.set(left - wallThick / 2, y, z);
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
    color: "#836456",
    roughness: 0.65,
    metalness: 0.12,
  });
  const backCap = new THREE.Mesh(
    new THREE.BoxGeometry(cubeWidthX + 0.02, 0.05, wallThick + 0.04),
    wallTrimMat
  );
  backCap.position.set(cubeCenterX, wallHeight + 0.025, -1.45 - wallThick / 2);
  rearWall.add(backCap);

  const leftCap = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick + 0.04, 0.05, cubeDepthZ + 0.02),
    wallTrimMat
  );
  leftCap.position.set(left - wallThick / 2, wallHeight + 0.025, cubeCenterZ);
  scene.add(leftCap);

  const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(cubeWidthX, 0.09, 0.025), wallTrimMat);
  backBaseboard.position.set(cubeCenterX, 0.045, -1.438);
  rearWall.add(backBaseboard);

  const leftBaseboard = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, cubeDepthZ), wallTrimMat);
  leftBaseboard.position.set(left + 0.012, 0.045, cubeCenterZ);
  scene.add(leftBaseboard);

  // PBR Materials & Procedural Textures
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: "#12141e",
    roughness: 0.58,
    metalness: 0.82,
  });
  // Long Linear Wall Light Bar above the Computer Wall (toggleable)
  const wallLightGroup = new THREE.Group();
  wallLightGroup.position.set(0.1, 4.775, -1.41);
  rearWall.add(wallLightGroup);

  const wallLightHousing = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.055, 0.06), darkMetalMat);
  wallLightGroup.add(wallLightHousing);

  const wallLightTubeMat = new THREE.MeshBasicMaterial({ color: "#fffbeb" });
  const wallLightTube = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.032, 0.036), wallLightTubeMat);
  wallLightTube.position.set(0, -0.018, 0.022);
  wallLightGroup.add(wallLightTube);

  const wallWashLight = new THREE.PointLight("#fff2d6", 5.8, 6.8, 1.5);
  wallWashLight.position.set(0.1, 4.48, -0.845);
  scene.add(wallWashLight);

  // 3D Wall Light Switch on the back wall (toggles wallWashLight + wallLightTube)
  const lightSwitchGroup = new THREE.Group();
  lightSwitchGroup.position.set(-1.893, 2.911, -1.435);
  rearWall.add(lightSwitchGroup);

  const switchPlateMat = new THREE.MeshStandardMaterial({
    color: "#f8fafc",
    roughness: 0.4,
    metalness: 0.05,
  });
  const switchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.21, 0.024), switchPlateMat);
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
  const switchLed = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.006), switchLedMat);
  switchLed.position.set(0, 0.036, 0.014);
  switchPaddle.add(switchLed);

  const lightSwitchHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.3, 0.12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  lightSwitchHit.position.set(0, 0, 0.03);
  lightSwitchGroup.add(lightSwitchHit);

  // 3D Window on the Left Wall
  const windowGroup = new THREE.Group();
  windowGroup.position.set(left + 0.01, 3.305, 2.6);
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
  const winW = 3.6;
  const winH = 2.49;

  const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.12, winH - 0.12), winGlassMat);
  winGlass.position.z = -0.05;
  windowGroup.add(winGlass);

  const winTop = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.07, wallThick + 0.03), winFrameMat);
  winTop.position.set(0, winH / 2 - 0.035, -0.05);
  windowGroup.add(winTop);

  const winBot = new THREE.Mesh(
    new THREE.BoxGeometry(winW + 0.1, 0.07, wallThick + 0.08),
    winFrameMat
  );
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
  curtainRod.position.set(0, curtainRodY, 0.22);
  windowGroup.add(curtainRod);

  [-curtainRodLen / 2, curtainRodLen / 2].forEach((fx) => {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), darkMetalMat);
    finial.position.set(fx, curtainRodY, 0.22);
    windowGroup.add(finial);
  });
  [-(winW / 2 + 0.1), winW / 2 + 0.1].forEach((bx) => {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 0.22), darkMetalMat);
    bracket.position.set(bx, curtainRodY, 0.11);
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
  curtainMat.color.set("#cfbfd5");
  const buildCurtainPanel = (dir: 1 | -1) => {
    const panel = group(windowGroup, -dir * (winW / 2 + 0.11), curtainRodY - 0.015, 0.22);
    const geo = new THREE.PlaneGeometry(1, 1, 96, 14),
      pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5,
        v = 0.5 - pos.getY(i),
        phase = u * 16 * Math.PI + 0.32 * Math.sin(v * 5 + u * 6);
      pos.setXYZ(
        i,
        dir * u * curtainPanelW,
        -v * (curtainH + 0.012 * Math.cos(phase)),
        0.037 + 0.057 * Math.cos(phase) + 0.013 * Math.sin(v * 3 + u * 5)
      );
    }
    geo.computeVertexNormals();
    const cloth = new THREE.Mesh(geo, curtainMat);
    cloth.castShadow = cloth.receiveShadow = true;
    panel.add(cloth);
    return panel;
  };

  const leftCurtainPanel = buildCurtainPanel(1);
  const rightCurtainPanel = buildCurtainPanel(-1);

  const updateCurtainVisuals = (openVal: number) => {
    const s = 1 - openVal * 0.76;
    leftCurtainPanel.scale.x = s;
    rightCurtainPanel.scale.x = s;
  };
  updateCurtainVisuals(0.82);
  const details = group(windowGroup);
  box(details, "#c19569", 0, -1.262, 0.025, 3.797, 0.072, 0.26, 0.023);
  box(details, "#a28763", 0.074, -0.082, 0.017, 0.032, 0.21, 0.045, 0.014);
  box(details, "#edd7ba", 0.131, -0.03, 0.042, 0.142, 0.034, 0.045, 0.011);
  const ac = group(details, 0, 2.001, 0.2);
  box(ac, "#f0ece6", 0, 0, 0, 1.967, 0.622, 0.456, 0.075);
  box(ac, "#555972", 0, -0.188, 0.224, 1.711, 0.129, 0.017, 0.008);
  for (let j = 0; j < 3; j++)
    box(ac, "#b6bdc6", 0, -0.236 + j * 0.042, 0.242, 1.688, 0.011, 0.059).rotation.x = 0.37;
  box(ac, "#c2c2c9", 0, 0.118, 0.229, 1.88, 0.009, 0.004);
  box(
    ac,
    new THREE.MeshBasicMaterial({ color: "#61edb8" }),
    0.767,
    -0.057,
    0.231,
    0.053,
    0.012,
    0.006
  );
  batchStatic(details);

  const windowMoonLight = new THREE.SpotLight("#bae6fd", 4.6, 7.2, Math.PI / 3.1, 0.72, 1.3);
  windowMoonLight.position.set(left + 0.3, 3.31, 2.6);
  windowMoonLight.target.position.set(0.3, 0.35, 0.45);
  scene.add(windowMoonLight);
  scene.add(windowMoonLight.target);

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
  sunbeamGroup.position.set(left + 0.05, 3.35, 2.6);
  sunbeamGroup.rotation.z = 0.78;
  sunbeamGroup.rotation.y = 0.12;
  scene.add(sunbeamGroup);

  const beamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.19, 1.39, 4.83, 28, 1, true),
    sunbeamMat
  );
  beamMesh.position.set(0, -2.4, 0);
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
  const sunFloorPatch = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 2.38), sunFloorMat);
  sunFloorPatch.rotation.x = -Math.PI / 2;
  sunFloorPatch.rotation.z = 0.12;
  sunFloorPatch.position.set(-1.04, 0.034, 3.66);
  scene.add(sunFloorPatch);

  return {
    rearWall,
    backWall,
    darkMetalMat,
    wallWashLight,
    wallLightTubeMat,
    switchPaddle,
    switchLedMat,
    lightSwitchHit,
    leftCurtainPanel,
    rightCurtainPanel,
    updateCurtainVisuals,
    windowMoonLight,
    sunbeamUniforms,
    sunbeamGroup,
    sunFloorPatch,
    sunFloorMat,
  };
}
