import * as T from "three";
import {
  back,
  batchStatic,
  box,
  deskY,
  finish,
  group,
  left,
  oakTexture,
  oval,
  paint,
  panel,
  shape,
  softShadow,
  tube,
  unit,
} from "./roomKit";

const navy = "#35466b",
  white = "#fff0d9",
  mint = "#54cec7",
  rose = "#e68b86",
  brass = "#dcaa66";
function planter(parent: T.Group, x: number, y: number, z: number, s: number) {
  const p = group(parent, x, y, z);
  p.scale.setScalar(s);
  shape(p, new T.CylinderGeometry(0.17, 0.129, 0.24, 16), white, 0, 0.12, 0);
  shape(p, new T.CylinderGeometry(0.147, 0.147, 0.01, 16), "#533931", 0, 0.24, 0);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      h = 0.27 + i * 0.012;
    const leaf = group(p, 0, 0.237, 0);
    leaf.rotation.y = a;
    oval(
      leaf,
      ["#6c9c75", "#76b18d", "#397165"][i % 3],
      0,
      h * 0.38,
      0.115,
      0.071,
      h * 0.57,
      0.046
    ).rotation.x = 1.15 - i * 0.043;
  }
}
function figure(parent: T.Group) {
  const p = group(parent, -0.38, 2.539, 0.05);
  p.rotation.y = -0.22;
  shape(p, new T.CylinderGeometry(0.146, 0.154, 0.022, 28), mint, 0, 0.011, 0);
  shape(p, new T.CylinderGeometry(0.14, 0.14, 0.012, 28), white, 0, 0.027, 0);
  for (const s of [-1, 1]) {
    oval(p, navy, s * 0.04, 0.056, 0.006, 0.034, 0.024, 0.046);
    box(p, white, s * 0.04, 0.083, 0, 0.044, 0.065, 0.043, 0.012);
    oval(p, mint, s * 0.078, 0.161, 0, 0.029, 0.064, 0.034).rotation.z = s * 0.64;
    oval(p, "#ffceb3", s * 0.112, 0.123, 0.004, 0.021, 0.023, 0.025);
  }
  shape(p, new T.CylinderGeometry(0.047, 0.096, 0.11, 14), navy, 0, 0.152, 0);
  oval(p, rose, 0, 0.202, 0, 0.08, 0.023, 0.075);
  oval(p, "#218d92", 0, 0.288, -0.015, 0.134, 0.124, 0.124);
  oval(p, "#ffdbbb", 0, 0.277, 0.032, 0.112, 0.098, 0.097);
  for (const s of [-1, 1]) {
    oval(p, mint, s * 0.106, 0.27, 0.015, 0.035, 0.099, 0.063).rotation.z = s * 0.17;
    oval(p, "#272941", s * 0.044, 0.272, 0.121, 0.012, 0.023, 0.008);
    oval(p, "#fff9ee", s * 0.044 + 0.003, 0.281, 0.129, 0.004, 0.006, 0.002);
    oval(p, rose, s * 0.068, 0.249, 0.109, 0.013, 0.006, 0.005);
  }
  for (let i = -2; i <= 2; i++)
    oval(
      p,
      mint,
      i * 0.041,
      0.35 - Math.abs(i) * 0.009,
      0.083 - Math.abs(i) * 0.015,
      0.036,
      0.055,
      0.044
    ).rotation.z = -0.45;
  oval(p, brass, 0.086, 0.32, 0.111, 0.017, 0.017, 0.009);
  oval(p, "#363954", 0, 0.239, 0.125, 0.011, 0.004, 0.003);
  tube(
    p,
    mint,
    [
      [0, 0.39, 0],
      [0.025, 0.432, 0],
      [0.061, 0.422, 0],
    ],
    0.008
  );
}
function shelf(root: T.Group, wood: T.Material) {
  const s = group(root, 3.337, 0, back + 0.444);
  const h = 1.8 * unit,
    w = 0.8 * unit;
  box(s, "#795345", 0, h / 2, -0.36, w, h, 0.055);
  for (const side of [-1, 1]) box(s, wood, side * (w / 2 - 0.038), h / 2, 0, 0.076, h, 0.72, 0.015);
  for (let i = 0; i < 6; i++) box(s, wood, 0, 0.074 + i * 0.805, 0, w, 0.097, 0.735, 0.014);
  const colors = ["#c96b66", "#f5dabc", "#71aaa5", "#7587aa", "#ece6de", "#89688c", "#525887"];
  function row(level: number, start: number, n: number) {
    let x = start;
    const y = 0.123 + level * 0.805;
    const titles = ["JS", "C++", "SQL", "CSS", "TS", "GO", "UX", "PY", "GIT"];
    const label = paint(1536, 256, (c) => {
      c.textAlign = "center";
      c.textBaseline = "middle";
      let offset = 0;
      for (let i = 0; i < n; i++) {
        const d = 0.079 + ((i + level) % 3) * 0.012;
        c.fillStyle =
          level === 1 || ["#f5dabc", "#ece6de"].includes(colors[(i + level) % 7]) ? navy : white;
        c.save();
        c.translate(1024 * (offset + d / 2), 128);
        c.rotate(-Math.PI / 2);
        c.font = "bold 48px monospace";
        c.fillText(
          level === 1 ? String(i + 1).padStart(2, "0") : titles[(i + level) % titles.length],
          0,
          0
        );
        c.restore();
        offset += d;
      }
    });
    panel(s, label, start + 0.75, y + 0.213, 0.313, 1.5, 0.25);
    for (let i = 0; i < n; i++) {
      const j = i + level,
        d = 0.079 + (j % 3) * 0.012,
        bh = 0.424 + (level === 1 ? 0.063 : ((j * 11) % 6) * 0.033),
        color = level === 1 && i < 6 ? "#ffeccc" : colors[j % 7];
      const spine = group(s, x + d / 2, y, 0.089 + (i % 3) * 0.002);
      box(spine, color, 0, bh / 2, 0, d - 0.006, bh, 0.42, 0.004);
      box(spine, level === 1 ? colors[j % 7] : white, 0, bh * 0.816, 0.212, d * 0.81, 0.029, 0.006);
      box(spine, level === 1 ? navy : brass, 0, 0.076, 0.212, d * 0.67, 0.012, 0.006);
      x += d;
    }
  }
  row(1, -0.813, 12);
  row(2, 0.189, 6);
  row(3, 0.118, 7);
  row(4, -0.817, 9);
  for (const sign of [-1, 1]) {
    const x = sign * 0.398;
    box(s, sign === 1 ? "#a3969d" : "#a0b4c6", x, 0.385, 0, 0.734, 0.526, 0.591, 0.025);
    box(s, white, x, 0.622, 0, 0.764, 0.059, 0.615, 0.012);
    box(s, navy, x, 0.491, 0.296, 0.185, 0.059, 0.01, 0.005);
    box(s, brass, x, 0.488, 0.3, 0.141, 0.027, 0.008);
  }
  for (let i = 0; i < 3; i++)
    box(s, colors[i + 3], -0.46, 1.79 + i * 0.109, 0.06, 0.595, 0.106, 0.418, 0.008).rotation.y =
      i * 0.09;
  planter(s, 0.454, 3.345, 0.023, 0.84);
  planter(s, -0.484, 4.149, 0.003, 1.25);
  figure(s);
  const led = new T.MeshBasicMaterial({ color: "#ffe7b3" });
  box(s, led, 0, 3.24, 0.274, 1.55, 0.019, 0.039);
  const lamp = new T.PointLight("#ffcd8a", 0.58, 1.46, 1.7);
  lamp.position.set(-0.32, 3.124, 0.326);
  s.add(lamp);
  softShadow(s, -0.38, 2.539, 0.07, 0.49, 0.41);
  softShadow(s, 0, 0, 0.15, 2.55, 1.76);
}
// A low-resolution sunset print in a shallow oak frame above the headboard.
function bedsideGallery(root: T.Group, wood: T.Material) {
  const print = paint(240, 126, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 126);
    ["#25275e", "#765eae", "#f49399", "#ffd699", "#9186ba", "#484078"].forEach((col, i) =>
      sky.addColorStop([0, 0.35, 0.55, 0.64, 0.68, 1][i], col)
    );
    c.fillStyle = sky;
    c.fillRect(0, 0, 240, 126);
    c.fillStyle = "#fff3b9";
    for (let y = -16; y <= 16; y++) {
      const dx = Math.round(Math.sqrt(265 - y * y));
      c.fillRect(165 - dx, 58 + y, 2 * dx, 1);
    }
    for (let i = 0; i < 56; i++) {
      c.fillRect((i * 151) % 240, (i * i * 7 + 13) % 47, 1, 1);
    }
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ["#9c6793", "#5f5186", "#373860"][i];
      for (let x = 0; x < 240; x++) {
        const y = Math.ceil(
          78 -
            (0.28 * Math.abs(x - 155) +
              6 * Math.sin(x * 0.077 + i) +
              4 * Math.cos(x * 0.174 + i * 0.95)) *
              (1 - i * 0.23) +
            i * 3
        );
        c.fillRect(x, y, 1, 85 - y);
      }
    }
    for (let i = 0; i < 50; i++) {
      c.fillStyle = i % 2 ? "#ffc69d" : "#fa9584";
      c.fillRect(145 + Math.sin(i * 345) * 18, 85 + (i % 36), 4 + (i % 18), 1);
    }
    c.fillStyle = "#242647";
    for (let x = 0; x < 240; x++) {
      const h = Math.max(0, Math.abs(144 - x) * 0.4 - 22 + 3 * Math.sin(x * 0.12));
      c.fillRect(x, 126 - h, 1, h);
    }
    for (const x of [32, 46, 70, 211, 226]) {
      const y = x < 100 ? 107 : 119;
      for (let n = 0; n < 23; n++) {
        const r = Math.round(n * 0.35) - (n % 8) * 0.28;
        c.fillRect(x - r, y - 35 + n, 2 * r + 1, 1);
      }
      c.fillRect(x - 1, y - 20, 3, 22);
    }
  });
  print.magFilter = T.NearestFilter;
  const ledge = group(root, -3.5, 3.053, back + 0.159);
  box(ledge, wood, 0, 0, 0, 2.285, 0.082, 0.32, 0.018);
  for (const sign of [-1, 1])
    box(ledge, brass, sign * 0.87, -0.097, -0.105, 0.049, 0.186, 0.083, 0.009);
  const frame = group(ledge, 0.127, 0.571, -0.055);
  frame.rotation.x = -0.111;
  box(frame, navy, 0, 0, 0, 1.814, 1.056, 0.065, 0.017);
  box(frame, white, 0, 0, 0.031, 1.752, 0.99, 0.014);
  const headboard = panel(frame, print, 0, 0, 0.04, 1.647, 0.865);
  planter(ledge, -0.856, 0.041, 0.021, 0.944);
  for (let i = 0; i < 3; i++) {
    const x = -0.856 + i * 0.094 - 0.094,
      h = [0.388, 0.556, 0.25][i];
    tube(
      ledge,
      "#47705c",
      [
        [x, 0.284, 0.077],
        [x - 0.016, 0.16, 0.202],
        [x + 0.046, -h, 0.201],
      ],
      0.008
    );
    for (let j = 0; j < 6; j++)
      oval(
        ledge,
        j % 2 ? "#72b294" : "#429277",
        x + (j % 2 ? 0.047 : -0.014),
        0.136 - ((0.136 + h) * j) / 5,
        0.2,
        0.042,
        0.073,
        0.019
      ).rotation.z = j % 2 ? 0.52 : -0.56;
  }
  return { headboard, print };
}
function bed(root: T.Group, wood: T.Material) {
  const b = group(root, -3.435, 0, 1.12);
  box(b, "#865943", 0, 0.286, 0, 2.57, 0.56, 4.41, 0.054);
  box(b, wood, 0, 0.52, 0, 2.76, 0.43, 4.6, 0.06);
  box(b, wood, 0, 1.04, -2.393, 2.76, 1.94, 0.182, 0.064);
  box(b, wood, 0, 2.03, -2.278, 2.82, 0.079, 0.417, 0.035);
  for (let i = 0; i < 5; i++)
    box(b, "#c2a493", (i - 2) * 0.513, 1.456, -2.273, 0.495, 0.86, 0.138, 0.065);
  box(b, "#dedbea", 0, 0.913, 0, 2.7, 0.427, 4.46, 0.157);
  for (const i of [-1, 1]) {
    const pillow = group(b, i * 0.624, 1.314, -1.712);
    pillow.rotation.set(0.312, i * -0.075, 0.05 * i);
    oval(pillow, white, 0, 0, 0, 0.675, 0.239, 0.478);
    box(pillow, white, 0, 0, 0, 1.235, 0.277, 0.832, 0.138);
  }
  const quilt = paint(768, 768, (c) => {
    c.fillStyle = "#405680";
    c.fillRect(0, 0, 768, 768);
    for (let i = 0; i < 768; i += 3) {
      c.fillStyle = "#becfff10";
      c.fillRect(0, i, 768, 1);
      c.fillRect(i, 0, 1, 768);
    }
    for (let i = 0; i < 768; i += 96) {
      c.fillStyle = "#172c483f";
      c.fillRect(i, 0, 2, 768);
      c.fillRect(0, i, 768, 2);
      c.fillStyle = "#cde5ff48";
      c.fillRect(i + 2, 0, 1, 768);
      c.fillRect(0, i + 2, 768, 1);
    }
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++)
        if ((i + j) % 2 === 0) {
          c.fillStyle = "#cfdaff8c";
          c.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4,
              r = k % 2 ? 3 : 12;
            c.lineTo(i * 96 + 48 + Math.sin(a) * r, j * 96 + 48 + Math.cos(a) * r);
          }
          c.fill();
        }
  });
  const fabric = finish("#ffffff", 0.99, 0, quilt);
  fabric.side = T.DoubleSide;
  // Drape the duvet down over both sides and the foot, with a rolled hem.
  const geo = new T.PlaneGeometry(1, 1, 68, 72),
    pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 3.67,
      z = (0.5 - pos.getY(i)) * 3.827 - 1.08;
    const a = Math.max(0, Math.abs(x) - 1.275),
      f = Math.max(0, z - 2.158);
    const ripple =
      0.028 * Math.sin(9 * x + z * 2) +
      0.016 * Math.cos(16 * x - z * 3) +
      0.023 * Math.sin(z * 5 + x);
    pos.setXYZ(
      i,
      Math.sign(x) * (Math.min(Math.abs(x), 1.275) + 0.143 * Math.tanh(10 * a) + a * ripple),
      1.285 + ripple - 0.89 * Math.hypot(a, f) + 0.019 * Math.cos(z * 11),
      Math.min(z, 2.158) + 0.16 * Math.tanh(9 * f) + 0.04 * Math.sin(x * 5)
    );
  }
  geo.computeVertexNormals();
  shape(b, geo, fabric, 0, 0, 0);
  box(b, "#93accc", 0, 1.309, -0.965, 2.825, 0.205, 0.452, 0.099).rotation.y = -0.035;
  // Little sleeping cream cat cushion.
  const cat = group(b, -0.661, 1.622, -1.214);
  cat.rotation.y = 0.22;
  oval(cat, "#ffdda1", 0, 0, 0, 0.331, 0.291, 0.268);
  for (const sign of [-1, 1]) {
    shape(
      cat,
      new T.ConeGeometry(0.139, 0.255, 12),
      "#ffdda1",
      sign * 0.188,
      0.205,
      0.012
    ).rotation.z = -sign * 0.29;
    oval(cat, "#533947", sign * 0.118, 0.017, 0.251, 0.034, 0.016, 0.011);
    oval(cat, rose, sign * 0.184, -0.037, 0.222, 0.044, 0.019, 0.012);
  }
  oval(cat, "#714252", 0, -0.026, 0.267, 0.026, 0.017, 0.009);
  const lamp = group(b, 1, 2.071, -2.263);
  shape(lamp, new T.CylinderGeometry(0.14, 0.16, 0.042, 24), brass, 0, 0.021, 0);
  box(lamp, brass, 0, 0.172, 0, 0.035, 0.303, 0.035);
  shape(
    lamp,
    new T.CylinderGeometry(0.155, 0.237, 0.291, 24),
    new T.MeshBasicMaterial({ color: "#ffdf9d" }),
    0,
    0.388,
    0
  );
  const bulb = new T.PointLight("#ffac5a", 3.42, 4.06, 1.6);
  bulb.position.set(0, 0.35, 0.19);
  lamp.add(bulb);
  const book = group(b, 0.677, 1.329, 1.327);
  book.rotation.y = -0.33;
  for (const sign of [-1, 1]) {
    const page = group(book, sign * 0.16, 0, 0);
    page.rotation.z = sign * 0.134;
    box(page, rose, 0, 0, 0, 0.321, 0.024, 0.45);
    box(page, white, 0, 0.031, 0, 0.302, 0.046, 0.429, 0.009);
    for (let n = 0; n < 10; n++)
      box(page, "#b49b84", 0, 0.056, n * 0.031 - 0.14, 0.216, 0.003, 0.009);
  }
  softShadow(b, 0, 0, 0.15, 4.4, 6.9, 0.79);
  softShadow(b, 1, 2.07, -2.263, 0.55, 0.38, 0.72);
}
function desk(root: T.Group, wood: T.Material) {
  const y = deskY;
  box(root, wood, 0.1, y - 0.043, -0.588, 1.65 * unit, 0.086, 0.7 * unit, 0.022);
  for (const z of [-1.22, 0.063])
    box(root, navy, 1.872, (y - 0.086) / 2, z, 0.082, y - 0.086, 0.082, 0.016);
  box(root, navy, 1.872, 0.041, -0.577, 0.087, 0.082, 1.366, 0.008);
  box(root, navy, 0.1, y - 0.179, -1.253, 3.596, 0.177, 0.105, 0.019);
  box(root, "#444455", 0, y - 0.305, -1.18, 2.34, 0.158, 0.308, 0.024);
  box(root, wood, -1.293, (y - 0.086) / 2, -0.621, 0.87, y - 0.086, 1.334, 0.025);
  for (let i = 0; i < 3; i++) {
    const cy = 0.341 + i * 0.502;
    box(root, "#e5c7aa", -1.293, cy, 0.066, 0.811, 0.485, 0.08, 0.021);
    box(root, "#795448", -1.293, cy + 0.111, 0.119, 0.244, 0.031, 0.032, 0.014);
  }
  const rack = group(root, 1.878, y - 0.118, 0.064);
  box(rack, navy, 0.086, 0, 0, 0.245, 0.045, 0.047);
  tube(
    rack,
    "#39364b",
    [
      [0.128, -0.427, -0.188],
      [0.128, -0.073, -0.156],
      [0.128, 0.028, 0],
      [0.128, -0.073, 0.156],
      [0.128, -0.427, 0.188],
    ],
    0.031
  );
  for (const sign of [-1, 1]) {
    oval(rack, "#292b45", 0.128, -0.414, sign * 0.174, 0.109, 0.147, 0.08);
    oval(rack, "#9c95cc", 0.128, -0.414, sign * 0.222, 0.084, 0.107, 0.04);
  }
  const notes = group(root, -1.424, y + 0.031, -0.033);
  notes.rotation.y = 0.126;
  box(notes, navy, 0, 0, 0, 0.394, 0.058, 0.318, 0.012);
  box(notes, white, 0, 0, 0, 0.391, 0.036, 0.315);
  box(notes, brass, 0.146, 0, 0, 0.018, 0.062, 0.319);
  const calendar = group(root, 1.116, y, -0.043);
  box(calendar, navy, 0, 0.104, 0, 0.26, 0.207, 0.021).rotation.x = -0.25;
  box(calendar, navy, 0, 0.104, -0.05, 0.26, 0.207, 0.021).rotation.x = 0.25;
  const now = new Date();
  const sheet = paint(256, 208, (c) => {
    c.fillStyle = white;
    c.fillRect(0, 0, 256, 208);
    c.fillStyle = rose;
    c.fillRect(0, 0, 256, 42);
    c.fillStyle = "#ffffff";
    c.font = "bold 31px monospace";
    c.fillText("IKKUN  " + now.getFullYear(), 16, 32);
    c.fillStyle = navy;
    c.font = "bold 134px monospace";
    c.textAlign = "center";
    c.fillText(String(now.getMonth() + 1).padStart(2, "0"), 128, 171);
  });
  panel(calendar, sheet, 0, 0.104, 0.012, 0.25, 0.194).rotation.x = -0.25;
  softShadow(root, -1.424, y, -0.033, 0.71, 0.46, 0.59);
  softShadow(root, 1.116, y, -0.065, 0.475, 0.267, 0.49);
  softShadow(root, 1.872, 0, -0.562, 0.592, 2.22, 0.76);
  softShadow(root, -1.299, 0, -0.359, 1.866, 2.34);
  softShadow(root, -1.423, y, -0.74, 1.021, 1.44);
}
function wallClock(wall: T.Group, wood: T.Material) {
  const frame = group(wall, -0.06, 3.655, back + 0.048);
  shape(frame, new T.CylinderGeometry(0.377, 0.377, 0.082, 64), wood, 0, 0, 0).rotation.x =
    Math.PI / 2;
  const dial = paint(512, 512, (c) => {
    c.translate(256, 256);
    c.fillStyle = white;
    c.beginPath();
    c.arc(0, 0, 239, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 60; i++) {
      c.fillStyle = i % 5 ? "#ac9067" : navy;
      c.fillRect(i % 5 ? -2 : -6, -217, i % 5 ? 4 : 12, i % 5 ? 11 : 26);
      c.rotate(Math.PI / 30);
    }
    c.font = "bold 29px monospace";
    c.fillStyle = "#b47347";
    c.textAlign = "center";
    c.fillText("IKKUN", 0, 113);
  });
  panel(frame, dial, 0, 0, 0.042, 0.75, 0.75);
  function hand(length: number, width: number, z: number, color: string) {
    const pivot = group(frame, 0, 0, z);
    box(pivot, color, 0, length * 0.47, 0, width, length, 0.01, 0.004);
    return pivot;
  }
  const hour = hand(0.175, 0.035, 0.055, navy),
    minute = hand(0.252, 0.022, 0.065, navy),
    second = hand(0.285, 0.01, 0.075, rose);
  oval(frame, brass, 0, 0, 0.09, 0.027, 0.027, 0.012);
  return {
    frame,
    update(now: Date) {
      const m = now.getMinutes() + now.getSeconds() / 60;
      hour.rotation.z = (-(now.getHours() + m / 60) * Math.PI) / 6;
      minute.rotation.z = (-m * Math.PI) / 30;
      second.rotation.z = (-now.getSeconds() * Math.PI) / 30;
    },
  };
}
export function furnish(scene: T.Scene, rearWall: T.Group) {
  const root = group(scene),
    wood = finish("#fff7ea", 0.59, 0, oakTexture());
  desk(root, wood);
  bed(root, wood);
  const gallery = group(rearWall);
  const { headboard, print } = bedsideGallery(gallery, wood);
  batchStatic(gallery);
  // The two window jambs leave room for a sketch and a staggered pair of prints.
  const wall = group(scene, left + 0.039, 0, 0);
  wall.rotation.y = Math.PI / 2;
  function picture(z: number, y: number, w: number, h: number, trim: T.Material | string) {
    const mount = group(wall, -z, y, 0);
    box(mount, trim, 0, 0, 0, w + .17, h + .17, .075, .015);
    box(mount, white, 0, 0, .038, w + .093, h + .093, .009);
    return panel(mount, print, 0, 0, .044, w, h);
  }
  const photos = [headboard, picture(-.36, 3.35, .93, .93, wood),
    picture(5.58, 4.02, 1.48, .84, navy), picture(5.33, 2.67, .83, 1.08, wood)];
  batchStatic(wall);
  shelf(root, wood);
  const rug = paint(1024, 900, (c) => {
    c.fillStyle = "#6d86a0";
    c.fillRect(0, 0, 1024, 900);
    c.strokeStyle = "#c2c7cc";
    for (const inset of [32, 48, 61]) {
      c.lineWidth = inset === 48 ? 10 : 3;
      c.strokeRect(inset, inset, 1024 - inset * 2, 900 - inset * 2);
    }
    for (let i = 0; i < 1024; i += 3) {
      c.fillStyle = "#26395127";
      c.fillRect(i, 0, 1, 900);
      c.fillStyle = "#f0f4ff32";
      c.fillRect(0, i, 1024, 1);
    }
  });
  box(root, finish("#ffffff", 1, 0, rug), 0.243, 0.014, 2.646, 4.137, 0.028, 3.676, 0.014);
  softShadow(root, -0.61, 0.029, 1.54, 2.38, 2.07, 0.61);
  batchStatic(root);
  return { dial: wallClock(rearWall, wood), photos, print };
}

export function placeChair(scene: T.Scene, chair: T.Group) {
  chair.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    part.castShadow = part.receiveShadow = true;
    const mat = part.material;
    if (!(mat instanceof T.MeshStandardMaterial)) return;
    // Retain the asset's normal, occlusion and packed roughness maps.
    const cloth = mat.name.endsWith("Cloth"),
      metal = mat.name.endsWith("Metal");
    mat.roughness = cloth ? 1 : metal ? 0.54 : 0.78;
    mat.normalScale.setScalar(cloth ? 1.35 : 0.84);
    if (cloth) {
      const weave = paint(64, 64, (c) => {
        c.fillStyle = "#555";
        c.fillRect(0, 0, 64, 64);
        c.fillStyle = "#bbb";
        for (let y = 0; y < 64; y += 8)
          for (let x = 0; x < 64; x += 8) c.fillRect(x + (y % 16 ? 4 : 0), y, 4, 6);
      });
      weave.colorSpace = T.NoColorSpace;
      weave.wrapS = weave.wrapT = T.RepeatWrapping;
      weave.repeat.set(48, 48);
      mat.bumpMap = weave;
      mat.bumpScale = 0.004;
    }
    if (mat.name.endsWith("Leather")) {
      mat.roughness = 0.47;
      mat.color.lerp(new T.Color("#717899"), 0.24);
    }
    mat.emissive.set(cloth ? "#414666" : metal ? "#22273f" : "#292e4b");
    mat.emissiveIntensity = cloth ? 0.53 : 0.42;
    if (metal) mat.color.lerp(new T.Color("#8595ac"), 0.28);
  });
  const bounds = new T.Box3().setFromObject(chair);
  chair.scale.setScalar(2.12 / (bounds.getSize(new T.Vector3()).y || 1));
  bounds.setFromObject(chair);
  const center = bounds.getCenter(new T.Vector3());
  chair.position.sub(center);
  chair.position.y += center.y - bounds.min.y;
  const seat = group(scene, -0.685, 0.029, 1.562);
  seat.rotation.y = T.MathUtils.degToRad(209);
  seat.add(chair);
}
