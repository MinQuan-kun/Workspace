import * as THREE from "three";
import { batchStatic, deskY } from "./roomKit";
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
export function createPC(scene: THREE.Scene, maxAniso: number) {
  const pcGroup = new THREE.Group();
  pcGroup.position.set(-1.44, deskY, -0.72);
  pcGroup.rotation.y = 0.105;
  pcGroup.scale.setScalar(1.205);
  scene.add(pcGroup);

  // Build Tecware Nexus M White Outer Chassis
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
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(caseW, caseH, 0.036), caseWhiteMat);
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
  const ventStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.032, caseH - 0.02), ventMat);
  ventStrip.rotation.y = Math.PI / 2;
  ventStrip.position.set(caseW / 2 + 0.001, caseFeetH + caseH / 2, caseD / 2 - 0.018);
  pcGroup.add(ventStrip);

  // Top white panel + flush black magnetic dust filter + front-top I/O bar
  const topPanel = new THREE.Mesh(new THREE.BoxGeometry(caseW, 0.028, caseD), caseWhiteMat);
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
  const bottomPanel = new THREE.Mesh(new THREE.BoxGeometry(caseW, 0.024, caseD), caseWhiteMat);
  bottomPanel.position.set(0, caseFeetH + 0.012, 0);
  pcGroup.add(bottomPanel);

  const rightSidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.024, caseH, caseD), caseWhiteMat);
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
  frontGlassBorder.position.set(
    glassX - 0.002,
    caseFeetH + caseH / 2,
    caseD / 2 - borderThick / 2 - 0.005
  );
  pcGroup.add(frontGlassBorder);

  const backGlassBorder = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, caseH - 0.01, borderThick),
    caseBlackMat
  );
  backGlassBorder.position.set(
    glassX - 0.002,
    caseFeetH + caseH / 2,
    -caseD / 2 + borderThick / 2 + 0.005
  );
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

  batchStatic(pcGroup);
  return { pcGroup, pcCaseTopY: topFilterPlane.position.y };
}
