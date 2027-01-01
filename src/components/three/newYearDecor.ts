import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { softShadow } from "./roomKit";

// Repeated stems, petals and lights share geometry and a draw call per batch.
function batch(parent: THREE.Group, shape: THREE.BufferGeometry, count: number, unlit = false) {
  const material = unlit ? new THREE.MeshBasicMaterial({ toneMapped: false }) : new THREE.MeshStandardMaterial();
  const mesh = new THREE.InstancedMesh(shape, material, count);
  mesh.count = 0;
  parent.add(mesh);
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  return (position: THREE.Vector3, size: [number, number, number], tint: string, rotation?: THREE.Quaternion) => {
    transform.position.copy(position);
    transform.scale.set(...size);
    if (rotation) transform.quaternion.copy(rotation);
    else transform.quaternion.identity();
    transform.updateMatrix();
    mesh.setMatrixAt(mesh.count, transform.matrix);
    mesh.setColorAt(mesh.count++, color.set(tint));
  };
}

const up = new THREE.Vector3(0, 1, 0);
function branchBuilder(group: THREE.Group, count: number) {
  const cylinder = batch(group, new THREE.CylinderGeometry(.72, 1, 1, 7), count);
  return (a: THREE.Vector3, b: THREE.Vector3, radius: number, color: string) => {
    const dir = b.clone().sub(a);
    const length = dir.length();
    cylinder(a.clone().lerp(b, .5), [radius, length + radius * .4, radius], color,
      new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()));
  };
}

export function createBlossomTree(glow: THREE.Texture, compact = false) {
  const tree = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, .96),
    new THREE.MeshBasicMaterial({ map: glow, color: "#1b0a24", transparent: true, opacity: .65, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .006;
  tree.add(shadow);
  const stem = branchBuilder(tree, 280);
  const flowerShape = compact ? new THREE.OctahedronGeometry() : new THREE.IcosahedronGeometry();
  const petal = batch(tree, flowerShape, 2200);
  const pollen = batch(tree, flowerShape, 440, true);
  const paper = batch(tree, new THREE.BoxGeometry(), 40, true);
  const pot = batch(tree, new THREE.CylinderGeometry(1, .79, 1, 16), 4);
  pot(new THREE.Vector3(0, .235, 0), [.32, .47, .32], "#b61e36");
  pot(new THREE.Vector3(0, .445, 0), [.35, .085, .35], "#ee4040");
  pot(new THREE.Vector3(0, .49, 0), [.35, .021, .35], "#ffb23d");
  pot(new THREE.Vector3(0, .505, 0), [.31, .018, .31], "#361621");

  const random = THREE.MathUtils.seededRandom;
  random(2027);
  const V = THREE.Vector3;
  function flower(center: THREE.Vector3) {
    const size = .022 + random() * .024;
    const color = ["#ff89ab", "#ffb3c7", "#fff1e2", "#fa507e"][Math.floor(random() * 4)];
    const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 2 - 1, random() * 3 - 1.5, random()));
    for (let i = 0; i < 5; i++) {
      const angle = (i * 2 * Math.PI) / 5;
      const direction = new V(Math.sin(angle), Math.cos(angle), .25).applyQuaternion(orientation);
      petal(center.clone().addScaledVector(direction, size * .65), [size * .55, size * .78, size * .34], color,
        new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()));
    }
    pollen(center.clone().add(new V(0, 0, size * .35).applyQuaternion(orientation)), [.013, .013, .013], "#ffcb56");
  }
  const trunk = [new V(0, .5, 0), new V(.07, .76, .015), new V(-.04, 1.08, 0), new V(.06, 1.4, -.04), new V(0, 1.74, 0)];
  for (let i = 1; i < trunk.length; i++) stem(trunk[i - 1], trunk[i], .09 - i * .014, "#622536");
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.4;
    const reach = (.68 - i * .023) * (.8 + random() * .3);
    const start = trunk[1 + Math.floor(i / 4)];
    const end = new V(reach * Math.cos(angle), 1.42 + i * .055 + random() * .22, reach * Math.sin(angle) * .8);
    const bend = start.clone().lerp(end, .55).add(new V(.12 * Math.sin(angle), -.12, .06));
    stem(start, bend, .033, "#5c2935");
    stem(bend, end, .021, "#793439");
    for (let j = 0; j < 6; j++) {
      const base = bend.clone().lerp(end, j / 5);
      const tip = base.clone().add(new V(random() * .38 - .19, random() * .23 + .06, random() * .32 - .16));
      stem(base, tip, .009, "#81383a");
      for (let k = 0; k < 4; k++) {
        const position = base.clone().lerp(tip, .3 + k * .23);
        position.x += (k % 2 ? -.024 : .024);
        flower(position);
      }
    }
    if (i % 2 === 0) {
      const hook = end.clone().add(new V(0, -.16, 0));
      stem(end, hook, .004, "#ffbf52");
      paper(hook, [.085, .14, .018], "#db2336");
      paper(hook.clone().add(new V(0, .01, .01)), [.04, .04, .005], "#ffcf57", new THREE.Quaternion().setFromAxisAngle(new V(0,0,1), Math.PI / 4));
      paper(hook.clone().add(new V(0, -.055, .01)), [.085, .009, .005], "#ffce68");
    }
  }
  return tree;
}

export function addGarlands(parent: THREE.Group, glow: THREE.Texture) {
  const wire = branchBuilder(parent, 64);
  const bulb = batch(parent, new THREE.SphereGeometry(1, 10, 8), 24, true);
  const lights: number[] = [];
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? .46 : 1;
    const x = r * Math.sin(i * Math.PI / 5), y = r * Math.cos(i * Math.PI / 5);
    if (i) star.lineTo(x, y);
    else star.moveTo(x, y);
  }
  const charm = batch(parent, new THREE.ExtrudeGeometry(star, { depth: .15, bevelEnabled: false }), 8, true);
  for (const side of [-1, 1]) {
    const point = (t: number) => new THREE.Vector3(.02 + side * (1.02 + t * 3.54), 4.56 - .39 * Math.sin(t * Math.PI*2) + .64 * t, -1.32);
    for (let i = 1; i <= 18; i++) wire(point((i - 1) / 18), point(i / 18), .008, "#552b32");
    for (let i = 0; i < 12; i++) {
      const p = point((i + .5) / 12);
      const isStar = i % 4 === 1;
      const light = p.clone().add(new THREE.Vector3(0, isStar ? -.16 : -.05, 0));
      wire(p, light, .005, "#8b5440");
      if (isStar) charm(light, [.078, .078, .078], "#ffde72");
      else bulb(light, [.026, .038, .026], i % 3 ? "#fff2ae" : "#ff9276");
      lights.push(...light.toArray());
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(lights, 3));
  const halos = new THREE.PointsMaterial({ map: glow, size: .28, color: "#ff8934", transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending });
  parent.add(new THREE.Points(geometry, halos));
  return halos;
}

function makeCoupletTexture(words: string[], maxAniso: number) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext("2d");
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 1024);
    bg.addColorStop(0, "#7f1d1d");
    bg.addColorStop(0.5, "#991b1b");
    bg.addColorStop(1, "#6b1111");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 1024);

    // Subtle golden brocade arcs
    ctx.strokeStyle = "rgba(253, 224, 71, 0.11)";
    ctx.lineWidth = 2;
    for (let row = 40; row < 1000; row += 58) {
      for (let col = 16; col < 256; col += 64) {
        ctx.beginPath();
        ctx.arc(col + (row % 116 === 0 ? 32 : 0), row, 26, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    }

    // Double gold border + corner squares
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 228, 996);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(26, 26, 204, 972);

    const drawMiniBlossom = (bx: number, by: number, r: number) => {
      ctx.fillStyle = "#fde047";
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(a) * r, by + Math.sin(a) * r, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = "#7f1d1d";
      ctx.fill();
    };
    drawMiniBlossom(128, 76, 16);
    drawMiniBlossom(128, 948, 16);

    // Vertical Vietnamese calligraphy in warm glowing gold
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(69, 10, 10, 0.9)";
    ctx.shadowBlur = 8;
    words.forEach((word, i) => {
      const y = 218 + i * 196;
      const fontSize = word.length >= 6 ? 48 : word.length >= 5 ? 54 : 62;
      ctx.font = `bold ${fontSize}px Georgia, "Times New Roman", serif`;
      ctx.fillStyle = "#fef08a";
      ctx.fillText(word, 128, y, 184);
      if (i < words.length - 1) {
        ctx.fillStyle = "rgba(250, 204, 21, 0.55)";
        ctx.beginPath();
        ctx.arc(128, y + 98, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function addTetCouplets(parent: THREE.Group, maxAniso: number) {
  const scrollW = 0.28;
  const scrollH = 1.04;
  const rodMat = new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.45, metalness: 0.15 });
  const goldMat = new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.28, metalness: 0.72 });
  const tasselMat = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.65, metalness: 0.05 });

  // Left clears bedside ledge (-2.36) and light switch (-1.893); right clears right poster (+1.785) and bookshelf (+2.417).
  const configs: { x: number; words: string[] }[] = [
    { x: -2.14, words: ["AN", "KHANG", "THỊNH", "VƯỢNG"] },
    { x: 2.12, words: ["VẠN", "SỰ", "NHƯ", "Ý"] },
  ];

  configs.forEach(({ x, words }) => {
    const grp = new THREE.Group();
    grp.position.set(x, 2.9, -1.425);

    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(scrollW, scrollH),
      new THREE.MeshStandardMaterial({
        map: makeCoupletTexture(words, maxAniso),
        roughness: 0.58,
        metalness: 0.14,
        emissive: "#450a0a",
        emissiveIntensity: 0.22,
      })
    );
    cloth.castShadow = true;
    cloth.receiveShadow = true;
    grp.add(cloth);

    const rodGeo = new THREE.CylinderGeometry(0.016, 0.016, scrollW + 0.06, 12);
    rodGeo.rotateZ(Math.PI / 2);
    const capGeo = new THREE.SphereGeometry(0.02, 10, 8);

    for (const ry of [scrollH / 2, -scrollH / 2]) {
      const rod = new THREE.Mesh(rodGeo, rodMat);
      rod.position.set(0, ry, 0.008);
      rod.castShadow = true;
      grp.add(rod);
      for (const sx of [-1, 1]) {
        const cap = new THREE.Mesh(capGeo, goldMat);
        cap.position.set(sx * (scrollW / 2 + 0.036), ry, 0.008);
        grp.add(cap);
      }
    }

    // Gold hanging cord at top
    const hangLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.14, 6), goldMat);
    hangLeft.position.set(-0.045, scrollH / 2 + 0.055, 0.006);
    hangLeft.rotation.z = -0.62;
    grp.add(hangLeft);
    const hangRight = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.14, 6), goldMat);
    hangRight.position.set(0.045, scrollH / 2 + 0.055, 0.006);
    hangRight.rotation.z = 0.62;
    grp.add(hangRight);
    const nail = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), goldMat);
    nail.position.set(0, scrollH / 2 + 0.11, 0.006);
    grp.add(nail);

    // Bottom red-gold tassel
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), goldMat);
    knot.position.set(0, -scrollH / 2 - 0.042, 0.008);
    grp.add(knot);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 6), goldMat);
    cord.position.set(0, -scrollH / 2 - 0.02, 0.008);
    grp.add(cord);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.12, 12), tasselMat);
    tassel.position.set(0, -scrollH / 2 - 0.115, 0.008);
    grp.add(tassel);

    parent.add(grp);
  });
}

function makeDongLeafTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, "#2d6a3e");
    g.addColorStop(0.5, "#3a7d4a");
    g.addColorStop(1, "#245431");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "rgba(187, 247, 208, 0.16)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 256; i += 14) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i + 10);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(20, 48, 28, 0.4)";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 248);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTetStickerTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 40px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.save();
    ctx.translate(64, 64);
    ctx.rotate(-Math.PI / 4);
    ctx.fillText("TẾT", 0, 2);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTetDeskProps(deskY: number) {
  const root = new THREE.Group();

  // 1. Đĩa Bánh Chưng Xanh on right front corner of desk
  const bcGroup = new THREE.Group();
  bcGroup.position.set(1.78, deskY, -0.14);
  bcGroup.rotation.y = -0.28;
  root.add(bcGroup);

  const ceramicMat = new THREE.MeshStandardMaterial({ color: "#fdf6e7", roughness: 0.25, metalness: 0.04 });
  const goldMat = new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.28, metalness: 0.68 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.105, 0.018, 28), ceramicMat);
  plate.position.y = 0.009;
  plate.castShadow = true;
  plate.receiveShadow = true;
  bcGroup.add(plate);

  const plateRim = new THREE.Mesh(new THREE.TorusGeometry(0.133, 0.004, 8, 28), goldMat);
  plateRim.rotation.x = Math.PI / 2;
  plateRim.position.y = 0.018;
  bcGroup.add(plateRim);

  const cakeMat = new THREE.MeshStandardMaterial({
    map: makeDongLeafTexture(),
    roughness: 0.68,
    metalness: 0.03,
  });
  const cake = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.052, 0.145, 2, 0.01), cakeMat);
  cake.position.y = 0.018 + 0.026;
  cake.castShadow = true;
  cake.receiveShadow = true;
  bcGroup.add(cake);

  // 4 crossed bamboo ties (lạt) forming a # grid
  const latMat = new THREE.MeshStandardMaterial({ color: "#e7c873", roughness: 0.62, metalness: 0.04 });
  for (const offset of [-0.032, 0.032]) {
    const stripX = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.056, 0.007), latMat);
    stripX.position.set(0, 0.018 + 0.026, offset);
    stripX.castShadow = true;
    bcGroup.add(stripX);

    const stripZ = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.056, 0.15), latMat);
    stripZ.position.set(offset, 0.018 + 0.026, 0);
    stripZ.castShadow = true;
    bcGroup.add(stripZ);
  }

  // Crimson diamond sticker rotated 45° on top
  const sticker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.056, 0.056),
    new THREE.MeshStandardMaterial({
      map: makeTetStickerTexture(),
      roughness: 0.4,
      metalness: 0.12,
    })
  );
  sticker.rotation.x = -Math.PI / 2;
  sticker.rotation.z = Math.PI / 4;
  sticker.position.y = 0.018 + 0.052 + 0.003;
  bcGroup.add(sticker);
  softShadow(bcGroup, 0, 0, 0, 0.36, 0.36, 0.55);

  // 2. Khay Mứt Tết Lục Giác Đỏ between PC case & desk mat
  const trayGroup = new THREE.Group();
  trayGroup.position.set(-1.05, deskY, -0.45);
  trayGroup.rotation.y = 0.2;
  root.add(trayGroup);

  const lacquerMat = new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.28, metalness: 0.15 });
  const innerMat = new THREE.MeshStandardMaterial({ color: "#7f1d1d", roughness: 0.36, metalness: 0.1 });

  const outerBox = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.044, 6), lacquerMat);
  outerBox.position.y = 0.022;
  outerBox.castShadow = true;
  outerBox.receiveShadow = true;
  trayGroup.add(outerBox);

  const innerFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.112, 0.012, 6), innerMat);
  innerFloor.position.y = 0.039;
  innerFloor.receiveShadow = true;
  trayGroup.add(innerFloor);

  // Crisp gold hexagonal rim
  for (let i = 0; i < 6; i++) {
    const a1 = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const a2 = ((i + 1) / 6) * Math.PI * 2 + Math.PI / 6;
    const r = 0.121;
    const p1 = new THREE.Vector3(Math.sin(a1) * r, 0.045, Math.cos(a1) * r);
    const p2 = new THREE.Vector3(Math.sin(a2) * r, 0.045, Math.cos(a2) * r);
    const segLen = p1.distanceTo(p2);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.006, 0.008), goldMat);
    rim.position.copy(p1).lerp(p2, 0.5);
    rim.lookAt(trayGroup.localToWorld(p2.clone()));
    rim.rotation.set(0, Math.atan2(p2.x - p1.x, p2.z - p1.z) + Math.PI / 2, 0);
    trayGroup.add(rim);

    // Radial golden divider wall
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.016, 0.004), goldMat);
    const midR = 0.072;
    wall.position.set(Math.sin(a1) * midR, 0.042, Math.cos(a1) * midR);
    wall.rotation.y = Math.atan2(Math.sin(a1), Math.cos(a1)) + Math.PI / 2;
    trayGroup.add(wall);
  }

  // Central circular compartment + rim
  const centerCup = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.036, 16), innerMat);
  centerCup.position.y = 0.028;
  trayGroup.add(centerCup);
  const centerRim = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.003, 8, 20), goldMat);
  centerRim.rotation.x = Math.PI / 2;
  centerRim.position.y = 0.046;
  trayGroup.add(centerRim);

  // Populate 7 compartments with stylized Tết sweets
  const addCluster = (cx: number, cz: number, color: string, geoType: "box" | "sphere" | "oval", n = 5) => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.05 });
    for (let k = 0; k < n; k++) {
      const ka = (k / n) * Math.PI * 2 + cx * 10;
      const kr = k === 0 ? 0 : 0.014;
      const geo =
        geoType === "box"
          ? new RoundedBoxGeometry(0.016, 0.008, 0.024, 1, 0.002)
          : new THREE.SphereGeometry(0.01, 8, 6);
      const piece = new THREE.Mesh(geo, mat);
      if (geoType === "oval") piece.scale.set(0.7, 0.55, 1.35);
      piece.position.set(cx + Math.cos(ka) * kr, 0.048 + (k % 2) * 0.004, cz + Math.sin(ka) * kr);
      piece.rotation.set((k % 3) * 0.25, ka * 1.3, (k % 2) * 0.2);
      piece.castShadow = true;
      trayGroup.add(piece);
    }
  };

  const compartmentTypes: { color: string; geo: "box" | "sphere" | "oval" }[] = [
    { color: "#facc15", geo: "box" }, // mứt gừng
    { color: "#f8fafc", geo: "box" }, // mứt dừa
    { color: "#f59e0b", geo: "sphere" }, // hạt sen
    { color: "#a7f3d0", geo: "box" }, // mứt bí
    { color: "#dc2626", geo: "sphere" }, // táo tàu
    { color: "#3b1f1a", geo: "oval" }, // hạt dưa
  ];
  compartmentTypes.forEach((item, i) => {
    const a = ((i + 0.5) / 6) * Math.PI * 2 + Math.PI / 6;
    const dist = 0.073;
    addCluster(Math.sin(a) * dist, Math.cos(a) * dist, item.color, item.geo, 5);
  });
  addCluster(0, 0, "#fb923c", "sphere", 4); // quất hồng bì / mứt tắc ở giữa
  softShadow(trayGroup, 0, 0, 0, 0.34, 0.34, 0.55);

  return root;
}

export function createFallingPetals(count: number) {
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, -0.014);
  petalShape.quadraticCurveTo(0.013, -0.004, 0.01, 0.011);
  petalShape.quadraticCurveTo(0, 0.017, -0.01, 0.011);
  petalShape.quadraticCurveTo(-0.013, -0.004, 0, -0.014);

  const geo = new THREE.ShapeGeometry(petalShape, 6);
  const mat = new THREE.MeshBasicMaterial({
    color: "#ffffff",
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const palette = ["#ffb3c7", "#ff7aa2", "#ffe0eb"];
  const treeCount = Math.floor(count * 0.35);
  const seeds = Array.from({ length: count }, (_, i) => {
    const r = (k: number) => THREE.MathUtils.seededRandom(2027 + i * 31 + k);
    mesh.setColorAt(i, new THREE.Color(palette[i % palette.length]));
    const nearTree = i < treeCount;
    const yMax = nearTree ? 2.75 : 4.25;
    const yMin = nearTree ? 0.1 : 0.12;
    return {
      x: nearTree ? 3.15 + r(1) * 1.2 : -4.1 + r(1) * 7.9,
      y0: yMin + r(2) * (yMax - yMin),
      yMin,
      yMax,
      z: nearTree ? 0.65 + r(3) * 1.7 : -0.85 + r(3) * 5.55,
      fallSpeed: 0.24 + r(4) * 0.22,
      swayAmp: nearTree ? 0.08 + r(5) * 0.1 : 0.12 + r(5) * 0.12,
      swayFreq: 0.7 + r(6) * 0.8,
      rotSpeedX: 0.8 + r(7) * 1.4,
      rotSpeedY: 0.6 + r(8) * 1.2,
      phase: r(9) * Math.PI * 2,
      scale: 1.35 + r(10) * 0.75,
    };
  });
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const dummy = new THREE.Object3D();
  const update = (t: number) => {
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const hSpan = s.yMax - s.yMin;
      const y = s.yMax - (((s.yMax - s.y0) + t * s.fallSpeed) % hSpan);
      const x = THREE.MathUtils.clamp(
        s.x + Math.sin(t * s.swayFreq + s.phase) * s.swayAmp,
        -4.65,
        4.55
      );
      const z = THREE.MathUtils.clamp(
        s.z + Math.cos(t * s.swayFreq * 0.8 + s.phase) * s.swayAmp * 0.55,
        -1.25,
        6.45
      );
      dummy.position.set(x, y, z);
      dummy.rotation.set(
        t * s.rotSpeedX + s.phase,
        t * s.rotSpeedY + s.phase * 0.7,
        Math.sin(t * 1.3 + s.phase) * 0.6
      );
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}
