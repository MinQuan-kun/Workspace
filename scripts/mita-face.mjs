import { MathUtils, Vector3 } from "three";

// The chibi atlas mirrors the same half-face on both cheeks.
export function blush(small, longHair) {
  const cheeks = small
    ? [[188, 89, 47, 23]]
    : [
        [364, 548, 87, 45],
        [660, 548, 87, 45],
      ];
  return Buffer.from(`<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
 <defs><radialGradient id="rose"><stop stop-color="#f67e82" stop-opacity="${longHair ? ".54" : ".32"}"/><stop offset="1" stop-color="#ff9699" stop-opacity="0"/></radialGradient></defs>
 ${cheeks.map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#rose)"/>`).join("")}</svg>`);
}

// Subdivide only the chibi head. Project edge midpoints onto the two tangent
// planes to soften the silhouette, leaving sharp folds and the neck seam alone.
function roundHead({ positions, normals, indices, coords, bones, weights }) {
  const cache = new Map();
  function midpoint(a, b) {
    const key = Math.min(a, b) * 65536 + Math.max(a, b);
    if (cache.has(key)) return cache.get(key);
    const i = positions.length / 3;
    cache.set(key, i);
    const p = new Vector3().fromArray(positions, a * 3),
      q = new Vector3().fromArray(positions, b * 3);
    const n = new Vector3().fromArray(normals, a * 3),
      m = new Vector3().fromArray(normals, b * 3);
    const edge = q.clone().sub(p);
    p.lerp(q, 0.5);
    if (
      n.dot(m) > 0.45 &&
      Math.min(positions[a * 3 + 1], positions[b * 3 + 1]) > 0.53
    )
      p.addScaledVector(n, -0.125 * n.dot(edge)).addScaledVector(
        m,
        0.125 * m.dot(edge),
      );
    positions.push(...p.toArray());
    normals.push(...n.add(m).normalize().toArray());
    for (let k = 0; k < 2; k++)
      coords.push((coords[2 * a + k] + coords[2 * b + k]) / 2);
    bones.push(...bones.slice(a * 4, a * 4 + 4));
    weights.push(...weights.slice(a * 4, a * 4 + 4));
    return i;
  }
  const original = indices.splice(0);
  for (let i = 0; i < original.length; i += 3) {
    const [a, b, c] = original.slice(i, i + 3);
    if ([a, b, c].some((j) => positions[j * 3 + 1] < 0.52)) {
      indices.push(a, b, c);
      continue;
    }
    const ab = midpoint(a, b),
      bc = midpoint(b, c),
      ca = midpoint(c, a);
    indices.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
}

const smooth = (x, a, b) => MathUtils.smoothstep(x, a, b);
const falloff = (x, a, b) => 1 - smooth(Math.abs(x), a, b);
export function sculptFace(mesh, small, sleep, longHair) {
  if (small) roundHead(mesh);
  const { positions, normals, coords } = mesh;
  const targets = Object.fromEntries(
    ["BlinkL", "BlinkR", "Smile", "Speak", "Brow", "Glance"].map((name) => [
      name,
      new Float32Array(positions.length),
    ]),
  );
  // Landmarks below are in mm relative to the eye line in the source bind pose.
  const eye = small ? 618 : sleep ? 1606 : 1602.724;
  for (let i = 0; i < positions.length / 3; i++) {
    const j = 3 * i,
      x = positions[j] * 1000,
      y = positions[j + 1] * 1000 - eye,
      z = positions[j + 2] * 1000,
      a = Math.abs(x);
    if (z < 32 || y < -114 || y > 95) continue;
    const u = coords[2 * i] * 1024,
      v = coords[2 * i + 1] * 1024;
    const brow = small
      ? v > 805 && v < 850 && u > 290 && u < 416 && y > 36 && a < 70 && z > 100
      : y > 32 && y < 47 && v < 100 && u > 835;
    if (brow) {
      if (small)
        positions[j + 1] +=
          0.004 * falloff(a - 45, 0, 26) - 0.004 * falloff(a - 20, 0, 22);
      targets.Brow[j + 1] =
        (0.004 + 0.005 * falloff(a - 38, 0, 32)) * (x > 0 ? 1 : 0.78);
      targets.Brow[j + 2] = 0.003;
      continue;
    }
    // Exclude the bangs and clips sharing Chibi's mesh with the face.
    if (small && v > 550) continue;
    // The iris and its highlights are separate surfaces in the atlas.
    const iris = small ? u < 105 && v > 230 && v < 355 : u < 170 && v > 860;
    const glint = small
      ? u > 158 && u < 203 && v > 123 && v < 160
      : u > 280 && u < 341 && v < 84;
    const pupil = (iris || glint) && a > 20 && a < 75 && Math.abs(y) < 33;
    if (pupil) {
      targets.Glance[j] = small ? 0.005 : 0.003;
      if (small && iris) {
        const radius = Math.hypot((a - 50) / 22.5, (y - 0.7) / 28);
        if (radius > 0.88) {
          positions[j] += 0.001 * Math.sign(x) * (a - 50) * (1 / radius - 1);
          positions[j + 1] += 0.001 * (y - 0.7) * (1 / radius - 1);
        }
      }
    }
    const skin = small
      ? u < 335 && v < 210 && z > 70
      : u > 240 && u < 790 && v > 415 && v < 810;
    const originalNY = normals[j + 1];
    if (skin && !glint) {
      const normal = new Vector3().fromArray(normals, j);
      const round = new Vector3(
        x / (small ? 127 : 92),
        (y + 8) / (small ? 90 : 113),
        z / 107,
      ).normalize();
      const mix = smooth(z, 50, 89) * falloff(y, 73, 112);
      normal
        .lerp(round, mix * (small ? 0.78 : 0.72))
        .normalize()
        .toArray(normals, j);
    }
    // Shorten the chin and ease the tip of the nose into the cheeks.
    const front = smooth(z, 60, 96);
    positions[j + 1] +=
      front *
      (small ? 0.002 : 0.006) *
      falloff(a, 0, 45) *
      falloff(y + (small ? 88 : 99), 1, 24);
    positions[j + 2] -=
      front *
      (small ? 0.009 : 0.006) *
      falloff(a, 0, 24) *
      falloff(y + (small ? 20 : 28), 0, 25);
    const width = small ? 37 : 26;
    const eyeX = (a - (small ? 54 : 44)) / width;
    const mask =
      falloff(eyeX, 1, 1.36) *
      falloff(y, small ? 35 : 22, small ? 48 : 34) *
      smooth(z, 45, 68);
    const lash = small
      ? u < 200 && v > 335 && v < 425
      : u > 490 && u < 850 && v < 140;
    // Lift the upper eyelid and its lash together, tapering into the temples.
    // Subtract the lift from the blink so both lids still meet on the same arc.
    const lift = longHair && !pupil
      ? 0.0045 * mask * falloff(eyeX, 0.15, 1.18) * smooth(y, -8, 12)
      : 0;
    positions[j + 1] += lift;
    if (mask || (lash && a < 105 && Math.abs(y) < 36)) {
      const closed = -3 - 6 * Math.min(1, eyeX * eyeX);
      const lid = x > 0 ? targets.BlinkL : targets.BlinkR;
      const line = lash
        ? MathUtils.clamp((y - (small ? 21 : 10)) * 0.65, -2, small ? 6 : 4)
        : 0;
      if (lash) lid[j + 2] = small ? 0.012 : 0.008;
      if (pupil) {
        lid[j + 2] = -0.006;
        continue;
      }
      lid[j + 1] = (closed + line - y) * (lash ? 1 : mask) * 0.001 - lift;
    }
    const lip = y + (small ? 66.75 : 65.1);
    const mouth =
      front *
      falloff(a, small ? 18 : 15, small ? 50 : 42) *
      falloff(lip, 4, small ? 19 : 23);
    if (mouth) {
      if (!small && u > 650 && u < 840 && v > 260 && v < 350) {
        // Upper and lower incisors meet at the same height. Their normals face opposite directions.
        const upper = lip > 2 || (lip > -1 && originalNY < 0);
        targets.Speak[j + 1] = upper ? 0.001 : -0.009;
        targets.Speak[j + 2] = upper ? 0 : -0.003;
        continue;
      }
      const span = small ? 18 : 15;
      targets.Smile[j] = 0.004 * MathUtils.clamp(x / span, -1, 1) * mouth;
      targets.Smile[j + 1] = (longHair ? 0.0085 : 0.0065) * smooth(a, 3, span + 4) * mouth;
      const seam = small ? 0.071 * a : 0;
      const top = Math.abs(lip - seam) < 0.21 ? originalNY < 0 : lip > seam;
      targets.Speak[j + 1] =
        (top ? 0.0025 : -0.007) * falloff(a, 4, span) * mouth;
    }
  }
  return targets;
}
