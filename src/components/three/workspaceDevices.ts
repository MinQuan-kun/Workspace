import styles from "./workspaceDevices.module.css";
import * as T from "three";
import { CSS3DObject } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import {
  batchStatic,
  box,
  deskY,
  finish,
  group,
  oval,
  paint,
  panel,
  shape,
  softShadow,
  tube,
  unit,
} from "./roomKit";

function display(parent: T.Group, w: number, laptop = false) {
  const el = document.createElement("div");
  Object.assign(el.style, {
    width: "1280px",
    height: "720px",
    overflow: "hidden",
    backfaceVisibility: "hidden",
    pointerEvents: "none",
  });
  const css = new CSS3DObject(el);
  css.scale.setScalar(w / 1280);
  css.visible = !laptop;
  const hit = new T.Mesh(
    new T.PlaneGeometry(w, (w * 9) / 16),
    new T.MeshBasicMaterial({
      color: laptop ? 0x0b0e1d : 0,
      opacity: laptop ? 1 : 0,
      blending: laptop ? T.NormalBlending : T.NoBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  hit.renderOrder = 10;
  parent.add(hit);
  hit.updateWorldMatrix(true, false);
  hit.matrixWorld.decompose(css.position, css.quaternion, new T.Vector3());
  return { el, css, hit };
}
function keyboard(parent: T.Group, width: number, notebook: boolean) {
  const keys = group(parent);
  keys.scale.setScalar(width);
  const rows = [
    "Esc 1 2 3 4 5 6 7 8 9 0 - = Back",
    "Tab Q W E R T Y U I O P [ ] |",
    "Caps A S D F G H J K L : ” Enter",
    "Shift Z X C V B N M , . / ↑ Shift",
    "Ctrl Fn ◆ Alt ␣ Alt Ctrl ← ↓ →",
  ];
  if (notebook) rows[0] = rows[0].replace("Esc", "~");
  if (notebook) rows.unshift("Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Del");
  const pad = ["Home End Ins", "Num / *", "7 8 9", "4 5 6", "1 2 3", "0 . ↵"];
  const pitch = 1 / (notebook ? 18 : 15),
    depth = pitch * rows.length;
  box(keys, notebook ? "#141722" : "#525775", 0, 0, 0, 1.02, 0.032, depth + 0.025, 0.014);
  const caps = finish(notebook ? "#292c36" : "#3c425b", 0.56);
  const glow = new T.MeshBasicMaterial({ color: notebook ? "#b3bcd3" : "#948dff" });
  box(keys, glow, 0, 0.022, 0, 1, 0.002, depth);
  const texture = paint(1536, Math.round(1536 * depth), (c) => {
    c.fillStyle = "#ecf8ff";
    c.textAlign = "center";
    c.textBaseline = "middle";
    rows.forEach((line, i) => {
      const labels = line.split(" ");
      const weights: number[] = labels.map((l) => (l === "␣" ? 5.8 : l.length > 2 ? 1.48 : 1));
      const total = weights.reduce((a, b) => a + b);
      let x = 0;
      const add = (k: string, d: number) => {
        const u = x + d / 2,
          v = (i + 0.5) * pitch;
        box(
          keys,
          !notebook && k === "Esc" ? "#73d1cb" : caps,
          u - 0.5,
          0.027,
          v - depth / 2,
          d - 0.003,
          0.024,
          pitch - 0.003,
          0.003
        );
        c.font = "bold " + (k.length > 2 ? 16 : 24) + "px sans-serif";
        if (k !== "␣") c.fillText(k, u * 1536, v * 1536);
        x += d;
      };
      labels.forEach((k, j) => add(k, (weights[j] / total) * (notebook ? 14.8 * pitch : 1)));
      if (notebook) {
        x = 15 * pitch;
        pad[i].split(" ").forEach((k) => add(k, pitch));
      }
    });
  });
  panel(keys, texture, 0, 0.0395, 0, 1, depth).rotation.x = -Math.PI / 2;
}
export function createDevices(scene: T.Scene) {
  const root = group(scene, 0, deskY, 0);
  const plastic = finish("#242631", 0.58, 0.12),
    metal = finish("#525465", 0.33, 0.6),
    black = finish("#10121a", 0.57);
  const ink = new T.MeshBasicMaterial({ color: "#fff3cc" });
  const vsp = group(root, 0, 0, -0.87);
  vsp.name = "VSP G2718Q1 · IPS 180 Hz";
  const width = 0.614 * unit,
    top = 0.453 * unit,
    screenW = 0.5977 * unit;
  const badge = paint(320, 80, (c) => {
    c.fillStyle = "#e3e5e8";
    c.font = "italic 900 78px Arial";
    c.textAlign = "center";
    c.fillText("VSP", 160, 68);
  });
  box(vsp, black, 0, top - 0.414, 0, width, 0.828, 0.044, 0.012);
  box(vsp, plastic, 0, top - 0.805, 0.021, width - 0.004, 0.046, 0.009, 0.003);
  panel(vsp, badge, 0, top - 0.806, 0.026, 0.11, 0.028);
  oval(vsp, ink, 0.676, top - 0.804, 0.026, 0.004, 0.002, 0.002);
  box(vsp, plastic, 0, top - 0.593, -0.058, 1.37, 0.411, 0.083, 0.032);
  panel(vsp, badge, 0, top - 0.224, -0.024, 0.39, 0.098).rotation.y = Math.PI;
  for (let i = 0; i < 70; i++)
    box(vsp, black, (i - 34.5) * 0.018, top - 0.54, -0.101, 0.009, 0.079, 0.004).rotation.z = 0.26;
  for (let i = 0; i < 4; i++)
    box(vsp, black, -0.19 - i * 0.091, 0.308, -0.102, 0.07, 0.034, 0.008, 0.003);
  oval(vsp, metal, 0.58, 0.322, -0.115, 0.022, 0.022, 0.02);
  box(vsp, "#a73139", 0, 0.411, -0.107, 0.113, 0.239, 0.028, 0.014);
  box(vsp, black, 0, 0.411, -0.13, 0.093, 0.215, 0.043, 0.018);
  // The original V-foot tapers into a backwards-leaning neck.
  const neck = shape(
    vsp,
    new T.CylinderGeometry(0.037, 0.069, 0.413, 12),
    plastic,
    0,
    0.223,
    -0.163
  );
  neck.rotation.x = 0.16;
  neck.scale.z = 0.68;
  for (const sign of [-1, 1]) {
    const foot = shape(
      vsp,
      new T.CylinderGeometry(0.015, 0.046, 0.452, 12),
      plastic,
      sign * 0.193,
      0.026,
      -0.081
    );
    foot.rotation.order = "YXZ";
    foot.rotation.y = sign * 1.05;
    foot.rotation.x = 1.63;
    foot.scale.z = 0.52;
  }
  box(vsp, plastic, 0, top + 0.015, 0.01, 0.093, 0.067, 0.093, 0.012);
  shape(
    vsp,
    new T.CylinderGeometry(0.021, 0.021, 0.91, 20),
    metal,
    0,
    top + 0.04,
    0.072
  ).rotation.z = Math.PI / 2;
  box(vsp, ink, 0, top + 0.023, 0.079, 0.85, 0.006, 0.014);
  const main = display(group(vsp, 0, top - 0.018 - (screenW * 9) / 32, 0.0225), screenW);
  softShadow(root, 0, 0, -0.89, 1.42, 0.807, 0.61);
  const deck = group(root, -0.05, 0.022, -0.24);
  keyboard(deck, 0.72, false);
  for (const side of [-1, 1]) {
    const sp = group(root, 0.806 * side, 0, -0.84);
    sp.rotation.y = -side * 0.16;
    softShadow(sp, 0, 0, 0.01, 0.35, 0.31, 0.69);
    box(sp, plastic, 0, 0.141, 0, 0.169, 0.282, 0.168, 0.017);
    for (const [y, r] of [
      [0.177, 0.065],
      [0.058, 0.027],
    ]) {
      shape(sp, new T.TorusGeometry(r, 0.006, 6, 22), metal, 0, y, 0.084);
      oval(sp, black, 0, y, 0.083, r, r, 0.015);
      oval(sp, metal, 0, y, 0.099, r * 0.42, r * 0.42, 0.009);
    }
    box(sp, ink, 0, 0.013, 0.085, 0.026, 0.003, 0.003);
  }
  const laptop = group(root, 1.42, 0, -0.62);
  laptop.name = "Acer Nitro V 15 · ANV15-51";
  laptop.rotation.y = -0.36;
  box(laptop, metal, 0, 0.017, 0, 0.57, 0.034, 0.447, 0.017);
  for (const s of [-1, 1]) {
    box(laptop, metal, s * 0.165, 0.154, -0.04, 0.045, 0.31, 0.068, 0.012).rotation.x = -0.32;
    shape(
      laptop,
      new T.CylinderGeometry(0.048, 0.048, 0.065, 16),
      black,
      s * 0.165,
      0.278,
      -0.083
    ).rotation.z = Math.PI / 2;
  }
  const chassis = group(laptop, 0, 0.326, 0);
  chassis.rotation.x = 0.18;
  box(chassis, metal, 0, -0.023, 0, 0.687, 0.037, 0.51, 0.015);
  for (const s of [-1, 1]) box(chassis, metal, s * 0.256, 0.003, 0.28, 0.071, 0.069, 0.022, 0.008);
  const w = 0.3623 * unit,
    d = 0.2399 * unit;
  box(chassis, black, 0, 0.017, 0, w - 0.009, 0.036, d - 0.012, 0.014);
  box(chassis, plastic, 0, 0.041, 0, w, 0.018, d, 0.008);
  for (let i = 0; i < 46; i++) {
    box(chassis, black, (i - 22.5) * 0.016, 0.051, -0.197, 0.008, 0.003, 0.042).rotation.y = 0.33;
    box(chassis, metal, (i - 22.5) * 0.016, 0.022, -0.272, 0.005, 0.028, 0.012);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++)
      box(chassis, metal, s * 0.412, 0.026, -0.23 + i * 0.01, 0.009, 0.019, 0.005);
    for (let i = 0; i < 3; i++)
      box(chassis, black, s * 0.414, 0.026, -0.08 + i * 0.067, 0.008, 0.02, 0.042);
    box(chassis, black, s * 0.29, 0.059, -0.245, 0.133, 0.06, 0.055, 0.012);
  }
  const kb = group(chassis, 0, 0.045, -0.033);
  kb.scale.y = 0.5;
  keyboard(kb, 0.766, true);
  box(chassis, metal, -0.074, 0.05, 0.183, 0.302, 0.003, 0.159, 0.001);
  box(chassis, plastic, -0.074, 0.052, 0.183, 0.295, 0.002, 0.152);
  for (let i = 0; i < 2; i++)
    box(chassis, i ? "#6da548" : "#4287bc", 0.302 + i * 0.055, 0.051, 0.216, 0.046, 0.002, 0.054);
  const lid = group(chassis, 0, 0.073, -0.244);
  lid.rotation.x = -0.375;
  box(lid, black, 0, 0.258, 0, w, 0.516, 0.018, 0.008);
  box(lid, plastic, 0, 0.257, -0.009, w - 0.008, 0.508, 0.006, 0.003);
  // Trace the supplied Nitro mark at its original aspect ratio, with a transparent gutter.
  const logo = paint(132, 330, (c) => {
    c.fillStyle = "#e3eaf2";
    c.fill(new Path2D(
      "M4 4 L88 123 L94 129 L128 43 V232 Q128 238 125 243 L72 326 " +
      "L71 184 Q71 180 68 176 L43 135 L42 225 L7 193 Q4 191 4 184 Z"
    ));
  });
  panel(lid, logo, 0, 0.023, 0.0095, 0.012, 0.03);
  panel(lid, logo, 0, 0.417, -0.014, 0.032, 0.08).rotation.y = Math.PI;
  for (let i = 0; i < 14; i++)
    box(
      lid,
      i % 3 ? "#63738e" : "#426180",
      i < 7 ? -0.283 + i * 0.024 : 0.122 + (i - 7) * 0.024,
      0.253,
      -0.013,
      i % 4 ? 0.003 : 0.014,
      0.527,
      0.001
    ).rotation.z = -0.404;
  oval(lid, metal, 0, 0.502, 0.01, 0.006, 0.006, 0.002);
  oval(lid, black, 0, 0.502, 0.012, 0.004, 0.004, 0.002);
  const secondary = display(group(lid, 0, 0.272, 0.0096), 0.3453 * unit, true);
  tube(
    root,
    black,
    [
      [1.806, 0.343, -0.486],
      [1.888, 0.291, -0.543],
      [1.7, 0.027, -0.98],
      [1.39, 0.014, -1.29],
      [0.58, 0.014, -1.32],
      [0.53, 0.014, -1.375],
      [0.518, 0, -1.417],
      [0.518, -0.095, -1.417],
      [0.51, -0.27, -1.4],
      [0.51, -0.296, -1.31],
    ],
    0.009
  );
  tube(
    root,
    black,
    [
      [0, 0.32, -1.004],
      [0.014, 0.115, -1.076],
      [0.014, 0.013, -1.25],
      [-0.103, 0.013, -1.353],
      [-0.12, 0, -1.417],
      [-0.12, -0.095, -1.417],
      [-0.12, -0.27, -1.4],
      [-0.12, -0.296, -1.31],
    ],
    0.009
  );
  softShadow(root, 1.42, 0, -0.62, 1.05, 0.92, 0.73);
  batchStatic(root);
  // Work in CSS pixels to avoid imprecise pointer hit testing with sub-millimetre transforms.
  const cssScene = new T.Scene(),
    pixelsPerUnit = 1000;
  cssScene.scale.setScalar(pixelsPerUnit);
  cssScene.add(main.css, secondary.css);
  const cssCamera = new T.PerspectiveCamera();
  function renderDisplays(
    renderer: import("three/examples/jsm/renderers/CSS3DRenderer.js").CSS3DRenderer,
    camera: T.PerspectiveCamera,
    focused: typeof main | null,
    mobile: boolean
  ) {
    cssCamera.position.copy(camera.position).multiplyScalar(pixelsPerUnit);
    cssCamera.quaternion.copy(camera.quaternion);
    cssCamera.projectionMatrix.copy(camera.projectionMatrix);
    renderer.render(cssScene, cssCamera);
    const layer = main.el.parentElement;
    layer?.classList.toggle(styles.flatCamera, !!focused);
    layer?.classList.toggle(styles.touchCamera, mobile && !!focused);
    for (const display of [main, secondary])
      display.el.classList.toggle(styles.active, display === focused);
    if (focused) {
      const focal = (renderer.getSize().height * camera.projectionMatrix.elements[5]) / 2;
      const distance = camera.position.distanceTo(focused.hit.getWorldPosition(new T.Vector3()));
      focused.el.style.setProperty(
        "--screen-scale",
        String((focal * focused.css.scale.x) / distance)
      );
    }
  }
  return { main, secondary, renderDisplays };
}
