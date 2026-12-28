import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// World units per metre.
export const unit = 2.3,
  deskY = 0.74 * unit,
  back = -1.45,
  left = -4.94;
type Surface = T.Material | string;
export function finish(color: string, roughness = 0.68, metalness = 0, map?: T.Texture) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, map: map ?? null });
}
export function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
export function shape<G extends T.BufferGeometry>(
  parent: T.Object3D,
  geometry: G,
  mat: Surface,
  x: number,
  y: number,
  z: number
) {
  const m = new T.Mesh(geometry, typeof mat === "string" ? finish(mat) : mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.castShadow = !(mat instanceof T.MeshBasicMaterial);
  parent.add(m);
  return m;
}
export function box(
  parent: T.Object3D,
  mat: Surface,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0
) {
  return shape(
    parent,
    r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    mat,
    x,
    y,
    z
  );
}
export function oval(
  parent: T.Object3D,
  mat: Surface,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number
) {
  const m = shape(parent, new T.SphereGeometry(1, 16, 12), mat, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function tube(
  parent: T.Object3D,
  mat: Surface,
  points: [number, number, number][],
  r: number
) {
  return shape(
    parent,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v))),
      Math.max(10, points.length * 4),
      r,
      7
    ),
    mat,
    0,
    0,
    0
  );
}
export function panel(
  parent: T.Object3D,
  tex: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number
) {
  return shape(
    parent,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }),
    x,
    y,
    z
  );
}
export function softShadow(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  opacity = 0.45
) {
  const tex = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#120b21");
    g.addColorStop(0.52, "#120b2188");
    g.addColorStop(1, "#120b2100");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const m = panel(parent, tex, x, y + 0.003, z, w, d);
  m.rotation.x = -Math.PI / 2;
  m.material.opacity = opacity;
  return m;
}
// Bake opaque static parts with a common finish into one draw per material.
export function batchStatic(root: T.Group) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const bins = new Map<string, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]>();
  root.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      !(o.material instanceof T.MeshStandardMaterial) ||
      o.material.transparent ||
      o.material.vertexColors ||
      o.material.emissive.getHex() ||
      o instanceof T.InstancedMesh
    )
      return;
    const materialKey = o.material.map ? o.material.uuid :
      [o.material.roughness, o.material.metalness, o.material.side].join("/");
    const key = [materialKey, o.castShadow, o.receiveShadow].join("/");
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key)!.push(o);
  });
  for (const parts of bins.values()) {
    if (parts.length < 2) continue;
    const geometries = parts.map((m) => {
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
      const colors = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) m.material.color.toArray(colors, i);
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      return geo;
    });
    const mat = parts[0].material.clone();
    mat.color.set("white");
    mat.vertexColors = true;
    const merged = mergeGeometries(geometries);
    if (merged) {
      const mesh = shape(root, merged, mat, 0, 0, 0);
      mesh.castShadow = parts[0].castShadow;
      mesh.receiveShadow = parts[0].receiveShadow;
      parts.forEach((m) => {
        m.removeFromParent();
        m.geometry.dispose();
      });
    }
    geometries.forEach((g) => g.dispose());
  }
}
export function oakTexture(floor = false) {
  const w = 1024,
    h = floor ? 1024 : 512;
  return paint(w, h, (c) => {
    const rand = T.MathUtils.seededRandom;
    rand(124);
    const rows = floor ? 22 : 4;
    for (let row = 0; row < rows; row++) {
      const y = (h * row) / rows,
        dy = h / rows;
      for (let x = floor ? -rand() * 435 : 0; x < w;) {
        const dx = floor ? 335 + rand() * 230 : w;
        c.save();
        c.beginPath();
        c.rect(x, y, dx, dy);
        c.clip();
        c.fillStyle = "hsl(" + (30 + rand() * 4) + " 48% " + (64 + rand() * 9) + "%)";
        c.fillRect(x - 1, y - 1, dx + 2, dy + 2);
        for (let i = 0; i < dy * 2; i++) {
          const v = y + rand() * dy;
          c.strokeStyle = i % 2 ? "#79462c22" : "#ffead522";
          c.lineWidth = rand() * 1.6;
          c.beginPath();
          c.moveTo(x, v);
          c.bezierCurveTo(
            x + dx * 0.25,
            v + rand() * 9 - 4,
            x + dx * 0.64,
            v + rand() * 12 - 6,
            x + dx,
            v + rand() * 6 - 3
          );
          c.stroke();
        }
        if (floor) {
          c.strokeStyle = "#59393488";
          c.lineWidth = 1.65;
          c.strokeRect(x, y, dx, dy);
          c.strokeStyle = "#ffeed788";
          c.strokeRect(x + 1, y + 1, dx - 2, dy - 2);
        }
        c.restore();
        x += dx;
      }
    }
  });
}
