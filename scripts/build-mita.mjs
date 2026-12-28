// Run from the repository root with node scripts/build-mita.mjs <all_mitas_from_miside.zip>.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { unzipSync, strFromU8 } from "fflate";
import sharp from "sharp";
import { Document, NodeIO } from "@gltf-transform/core";
import { dedup, prune, simplify, sparse, weld } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import { blush, sculptFace } from "./mita-face.mjs";
import { Euler, Quaternion, Matrix4, MathUtils, Vector3 } from "three";

const zip = unzipSync(readFileSync(process.argv[2]));
const io = new NodeIO();
const json = JSON.parse(strFromU8(zip["scene.gltf"]));
const source = await io.readJSON({ json, resources: zip });
const parts = source
  .getRoot()
  .listMeshes()
  .map((mesh) => mesh.listPrimitives()[0]);
if (
  parts[7]?.getMaterial().getName() !== "Chibi" ||
  parts[22]?.getMaterial().getName() !== "Hairs.003" ||
  parts[45]?.getMaterial().getName() !== "Clothes"
)
  throw Error("Unexpected mesh order");
const out = "public/models/mita";
const manifest = {};
mkdirSync(out, { recursive: true });
const credit =
  strFromU8(zip["license.txt"]) +
  `
Portfolio adaptations: character extraction, resized textures, chibi sleepwear adaptation, skeletal rig with articulated wrists, skin weights, softened facial geometry and shading, blush, facial expressions, hand shapes and seated animation.
`;
const extraCredit = credit + "Long hair refitted to both outfits. Chibi posed as a shelf figure. Simplified mobile meshes and textures.\n";
writeFileSync(out + "/credits.txt", extraCredit);
const smooth = (a, b, x) => MathUtils.smoothstep(x, a, b);
const signs = [-1, 1];

// The chibi's hair, sleeves and skirt overlap in height but are separate islands.
function island(prim, seed) {
  const pos = prim.getAttribute("POSITION").getArray(),
    idx = prim.getIndices().getArray();
  const duplicates = new Map(),
    links = Array.from({ length: pos.length / 3 }, () => []);
  for (const [j, i] of idx.entries()) {
    const key = pos.slice(i * 3, i * 3 + 3).join();
    const other = duplicates.get(key) ?? i,
      corner = idx[j - (j % 3)];
    duplicates.set(key, i);
    links[i].push(other, corner);
    links[other].push(i);
    links[corner].push(i);
  }
  const stack = [
      links.findIndex((_, i) =>
        seed(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]),
      ),
    ],
    vertices = new Set();
  if (stack[0] < 0) throw Error("Missing chibi mesh island");
  while (stack.length) {
    const i = stack.pop();
    if (vertices.has(i)) continue;
    vertices.add(i);
    stack.push(...links[i]);
  }
  return vertices;
}
const hair = island(parts[7], (_, y) => y > 3.19);
const skirt = island(
  parts[7],
  (x, y, z) => Math.abs(x) < 0.01 && y < 2.91 && z > 0.23 && z < 0.29,
);
const V = (...p) => new Vector3(...p);
await MeshoptSimplifier.ready;
const lightweight = () => simplify({ simplifier: MeshoptSimplifier, ratio: 0.42, error: 0.003 });
// Bake the wave once, leaving the shelf with a single static draw and no mixer.
async function bakeFigure(mesh, joints, matrices) {
  const source = mesh.listPrimitives()[0];
  const doc = new Document(), buffer = doc.createBuffer();
  doc.getRoot().getAsset().copyright = extraCredit;
  const copy = (attr) => doc.createAccessor().setBuffer(buffer)
    .setType(attr.getType()).setArray(attr.getArray().slice());
  const image = await sharp(source.getMaterial().getBaseColorTexture().getImage())
    .resize(512).jpeg({ quality: 88 }).toBuffer();
  const map = doc.createTexture().setImage(image).setMimeType("image/jpeg");
  const material = doc.createMaterial().setBaseColorTexture(map)
    .setMetallicFactor(0).setRoughnessFactor(0.72).setDoubleSided(true);
  const prim = doc.createPrimitive().setMaterial(material)
    .setIndices(copy(source.getIndices()))
    .setAttribute("TEXCOORD_0", copy(source.getAttribute("TEXCOORD_0")));
  const transforms = Array.from(joints, ([key, { pivot }]) => matrices.get(key)
    .clone().multiply(new Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z)));
  const weights = source.getAttribute("WEIGHTS_0"), bones = source.getAttribute("JOINTS_0");
  const smile = source.listTargets()[mesh.getExtras().targetNames.indexOf("Smile")].getAttribute("POSITION");
  for (const semantic of ["POSITION", "NORMAL"]) {
    const attr = copy(source.getAttribute(semantic));
    const normal = semantic === "NORMAL";
    for (let i = 0; i < attr.getCount(); i++) {
      const rest = V(...attr.getElement(i, [])), posed = V();
      if (!normal) rest.add(V(...smile.getElement(i, [])));
      const ids = bones.getElement(i, []);
      weights.getElement(i, []).forEach((w, j) => {
        if (!w) return;
        const m = transforms[ids[j]];
        posed.addScaledVector(normal ? rest.clone().transformDirection(m) : rest.clone().applyMatrix4(m), w);
      });
      attr.setElement(i, (normal ? posed.normalize() : posed).toArray());
    }
    prim.setAttribute(semantic, attr);
  }
  const positions = prim.getAttribute("POSITION"), floor = positions.getMin([])[1];
  const array = positions.getArray();
  for (let i = 1; i < array.length; i += 3) array[i] -= floor;
  doc.createScene().addChild(doc.createNode("Chibi Mita").setMesh(doc.createMesh().addPrimitive(prim)));
  await doc.transform(weld(), lightweight());
  writeFileSync(out + "/figure.glb", await io.writeBinary(doc));
}

async function build(form, sleep) {
  const chibi = form === "chibi", longHair = form === "long";
  const name = form + (sleep ? "-sleep" : "");
  const doc = new Document(),
    scene = doc.createScene(name),
    buffer = doc.createBuffer();
  doc.getRoot().getAsset().copyright = longHair ? extraCredit : credit;
  const data = (type, array) =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const floats = (type, array) => data(type, Float32Array.from(array));
  const skin = doc.createSkin("Mita"),
    joints = new Map(),
    bind = [];
  function bone(key, parent, point) {
    const pivot = V(...point),
      local = pivot.clone().sub(joints.get(parent)?.pivot ?? V());
    const node = doc.createNode(key).setTranslation(local.toArray());
    (joints.get(parent)?.node ?? scene).addChild(node);
    skin.addJoint(node);
    joints.set(key, { pivot, node, index: joints.size, local, parent });
    bind.push(
      ...new Matrix4().makeTranslation(...pivot.clone().negate().toArray())
        .elements,
    );
  }
  const hip = chibi ? 0.306 : 0.96,
    knee = chibi ? 0.15 : 0.503,
    ankle = chibi ? 0.041 : 0.092;
  // Bind landmarks differ between the chibi sweater and resized pajama sleeves.
  const [shoulderPoint, elbowPoint, wristPoint, fingers] = !chibi
    ? [
        V(0.152, 1.38, -0.035),
        V(0.29, 1.184, -0.032),
        V(0.427, 1.051, 0.023),
        V(0.477, 0.915, 0.026),
      ]
    : sleep
      ? [
          V(0.084, 0.473, -0.02),
          V(0.16, 0.399, -0.016),
          V(0.235, 0.347, 0.016),
          V(0.263, 0.297, 0.017),
        ]
      : [
          V(0.084, 0.458, -0.024),
          V(0.149, 0.359, -0.026),
          V(0.183, 0.285, -0.008),
          V(0.2, 0.231, -0.009),
        ];
  const shoulder = shoulderPoint.y;
  bone("Hips", null, [0, hip, 0]);
  bone("Chest", "Hips", [0, chibi ? 0.36 : 1.14, 0]);
  bone("Head", "Chest", [0, chibi ? 0.525 : 1.51, 0]);
  if (!sleep) {
    bone("Hem", "Hips", [0, chibi ? 0.364 : 1.082, chibi ? 0.06 : 0.11]);
    bone("Fold", "Hem", [0, chibi ? 0.272 : 0.932, chibi ? 0.077 : 0.124]);
  }
  for (const s of signs) {
    const side = s === 1 ? "L" : "R";
    const armPoint = ({ x, y, z }) => [s * x, y, z];
    bone("Arm" + side, "Chest", armPoint(shoulderPoint));
    bone("Elbow" + side, "Arm" + side, armPoint(elbowPoint));
    bone("Wrist" + side, "Elbow" + side, armPoint(wristPoint));
    bone("Thigh" + side, "Hips", [s * (chibi ? 0.047 : 0.088), hip, 0]);
    bone("Knee" + side, "Thigh" + side, [
      s * (chibi ? 0.043 : 0.078),
      knee,
      0.012,
    ]);
    bone("Foot" + side, "Knee" + side, [
      s * (chibi ? 0.041 : 0.053),
      ankle,
      -(chibi ? 0.01 : 0.04),
    ]);
  }
  skin.setInverseBindMatrices(floats("MAT4", bind));
  const ids = sleep
    ? chibi
      ? [7, 3, 45]
      : [3, 14, longHair ? 22 : 24, 45]
    : chibi
      ? [7]
      : [0, 11, longHair ? 22 : 21, 36, 37];
  const materials = new Map();
  const soles = [];
  for (const id of ids) {
    const part = parts[id],
      mat = part.getMaterial(),
      label = mat.getName().split(".")[0];
    if (!materials.has(mat)) {
      const texture = sharp(mat.getBaseColorTexture().getImage()).resize(
        chibi && id !== 7 ? 512 : 1024,
        null,
        {
          withoutEnlargement: true,
        },
      );
      if ([7, 11, 14].includes(id))
        texture.composite([{ input: blush(chibi, longHair) }]);
      const image = await texture
        .jpeg({ quality: 90, chromaSubsampling: "4:4:4" })
        .toBuffer();
      const tex = doc
        .createTexture(label)
        .setImage(image)
        .setMimeType("image/jpeg");
      materials.set(
        mat,
        doc
          .createMaterial(label)
          .setBaseColorTexture(tex)
          .setMetallicFactor(0)
          .setRoughnessFactor(0.88)
          .setDoubleSided(true),
      );
    }
    const pos = part.getAttribute("POSITION"),
      norm = part.getAttribute("NORMAL"),
      uv = part.getAttribute("TEXCOORD_0");
    const indices = [],
      positions = [],
      normals = [],
      coords = [],
      weights = [],
      bones = [];
    const used = new Map();
    // The source variants share a face but occupy different places in the lineup.
    const shift = id === 22 ? V(...parts[sleep ? 14 : 11].getAttribute("POSITION").getMin([]))
      .sub(V(...parts[12].getAttribute("POSITION").getMin([]))) : V();
    const keep = (i) =>
      id === 7
        ? hair.has(i) || pos.getElement(i, [])[2] > 0.517
        : pos.getElement(i, [])[2] < 1.56;
    const index = part.getIndices().getArray();
    for (let j = 0; j < index.length; j += 3) {
      const tri = index.subarray(j, j + 3);
      if (chibi && sleep && !tri.every(keep)) continue;
      // The headband and sleep mask are separate islands in the outfit meshes.
      if (longHair && (id === 36 || id === 45) && pos.getElement(tri[0], [])[2] > (sleep ? 1.56 : 1.45)) continue;
      for (const i of tri) {
        if (used.has(i)) {
          indices.push(used.get(i));
          continue;
        }
        indices.push(used.size);
        used.set(i, used.size);
        const [px, py, pz] = pos.getElement(i, []),
          [nx, ny, nz] = norm.getElement(i, []);
        const small = id === 7,
          adapt = chibi && !small;
        const sx = adapt ? 0.551 : 1,
          sy = adapt ? (pz < 0.94 ? 0.322 : 0.392) : 1,
          sz = adapt ? 0.575 : 1;
        const x = (px + (small ? -0.00555 : 0.0029) + shift.x) * sx,
          y = small
            ? pz - 0.002846
            : (pz + (sleep ? 0.007 : 0.003724)) * sy -
              (adapt && pz >= 0.94 ? 0.947 * 0.07 : 0),
          z = ((small ? 2.986 : sleep ? -0.537 : -5.17) - py - shift.y) * sz;
        positions.push(x, y, z);
        normals.push(
          ...V(nx / sx, nz / sy, -ny / sz)
            .normalize()
            .toArray(),
        );
        coords.push(...uv.getElement(i, []));
        const a = Math.abs(x),
          side = x > 0 ? "L" : "R";
        let from = "Hips",
          to = "Chest",
          w = smooth(hip, shoulder, y);
        const head =
          [11, 14, 21, 24].includes(id) ||
          (id === 36 && y > 1.52) ||
          (id === 45 && y > 1.58) ||
          (small && (hair.has(i) || y > 0.515));
        const sleeve = small
          ? y > 0.215 && y < 0.48 && a > 0.073 + Math.max(0, 0.407 - y) * 0.46
          : (id === 37 || id === 45 || id === 0 || id === 3) &&
            a / sx > 0.128 + Math.max(0, 1.31 - pz) * 0.54 &&
            pz > 0.89;
        if (id === 22) {
          // Anchor the ends near the shoulders while the fringe follows the face.
          from = "Chest";
          to = "Head";
          w = smooth(1.29, 1.55, y);
        } else if (head) {
          from = to = "Head";
          w = 0;
        } else if (
          !sleep &&
          ((small && skirt.has(i)) || (id === 36 && y > 0.84 && y < 1.18))
        ) {
          // Carry the front of the skirt over both thighs while the back stays on the quilt.
          to = "Hem";
          w =
            smooth(-0.04, 0.065, z / (small ? 0.6 : 1)) *
            (1 - smooth(small ? 0.344 : 1.05, small ? 0.37 : 1.087, y));
          if (y < (small ? 0.272 : 0.932)) to = "Fold";
        } else if (sleeve) {
          from = "Chest";
          to = "Arm" + side;
          w = small ? smooth(0.071, 0.11, a) : smooth(0.122, 0.188, a / sx);
          if (w === 1) {
            from = to;
            to = "Elbow" + side;
            w = smooth(
              -0.055,
              0.055,
              (a - elbowPoint.x + elbowPoint.y - y) * (chibi ? 1.85 : 1),
            );
            if (w === 1 && (small || id === 0 || id === 3)) {
              from = to;
              to = "Wrist" + side;
              w = smooth(0, chibi ? 0.016 : 0.035, wristPoint.y - y);
            }
          }
        } else if (y < hip) {
          from = "Hips";
          to = "Thigh" + side;
          w =
            smooth(0, chibi ? 0.078 : 0.14, hip - y) *
            smooth(0, chibi ? 0.009 : 0.023, a);
          if (y < knee * 1.45) {
            from = to;
            to = "Knee" + side;
            w = 1 - smooth(0.86 * knee, 1.14 * knee, y);
          }
          if (y < ankle * 1.9) {
            from = "Knee" + side;
            to = "Foot" + side;
            w = 1 - smooth(0.88 * ankle, 1.65 * ankle, y);
          }
        } else if (y > shoulder) {
          from = "Chest";
          to = "Head";
          w = smooth(shoulder, chibi ? 0.525 : 1.53, y);
        }
        if (y < 0.012) soles.push({ foot: "Foot" + side, p: V(x, y, z) });
        bones.push(
          w === 1 ? 0 : joints.get(from).index,
          w === 0 ? 0 : joints.get(to).index,
          0,
          0,
        );
        weights.push(1 - w, w, 0, 0);
      }
    }
    const targets = [7, 11, 14].includes(id)
      ? sculptFace(
          { positions, normals, coords, bones, weights, indices },
          chibi,
          sleep,
          longHair,
        )
      : {};
    if (id === 0 || id === 3 || (id === 7 && !sleep)) {
      // Work in hand-local coordinates so the same curl fits both proportions.
      const along = fingers.clone().sub(wristPoint);
      const length = along.length();
      along.normalize();
      const palm = V(-along.y, along.x, 0).negate().normalize();
      for (const s of signs) {
        const side = s === 1 ? "L" : "R";
        const wristIndex = joints.get("Wrist" + side).index;
        const curl = new Float32Array(positions.length);
        for (let i = 0; i < bones.length; i += 4) {
          if (bones[i + 1] !== wristIndex) continue;
          const j = (i / 4) * 3;
          const offset = V(
            s * positions[j],
            positions[j + 1],
            positions[j + 2],
          ).sub(wristPoint);
          const distance = offset.dot(along) / length;
          const across = offset.z / (chibi ? 0.039 : 0.07);
          const thumb =
            smooth(0.47, 0.78, across) * (1 - smooth(0.51, 0.65, distance));
          // Bring the fingers together slightly, leaving the thumb free.
          positions[j + 2] -=
            offset.z * (0.21 * smooth(0.38, 1, distance) + 0.12 * thumb);
          const flex = Math.max(0, distance - 0.47);
          const angle = flex * (0.84 - 0.49 * across);
          const inward = length * (flex * Math.sin(angle) + 0.048 * thumb);
          const pull = length * (flex * (Math.cos(angle) - 1) + 0.072 * thumb);
          curl[j] = s * (palm.x * inward + along.x * pull);
          curl[j + 1] = palm.y * inward + along.y * pull;
          curl[j + 2] = -offset.z * 0.16 * thumb;
        }
        targets["Relax" + side] = curl;
      }
    }
    if (positions.length / 3 > 65535)
      throw Error("Mesh exceeds 16-bit index range");
    const prim = doc
      .createPrimitive()
      .setMaterial(materials.get(mat))
      .setIndices(data("SCALAR", Uint16Array.from(indices)))
      .setAttribute("POSITION", floats("VEC3", positions))
      .setAttribute("NORMAL", floats("VEC3", normals))
      .setAttribute("TEXCOORD_0", floats("VEC2", coords))
      .setAttribute("JOINTS_0", data("VEC4", Uint8Array.from(bones)))
      .setAttribute("WEIGHTS_0", floats("VEC4", weights));
    const mesh = doc.createMesh(label + id).addPrimitive(prim);
    for (const [name, deltas] of Object.entries(targets)) {
      prim.addTarget(
        doc
          .createPrimitiveTarget(name)
          .setAttribute("POSITION", floats("VEC3", deltas)),
      );
    }
    const targetNames = Object.keys(targets);
    if (targetNames.length)
      mesh.setWeights(targetNames.map((target) => longHair && target === "Smile" ? 0.76 : 0))
        .setExtras({ targetNames });
    scene.addChild(
      doc
        .createNode(label + id)
        .setMesh(mesh)
        .setSkin(skin),
    );
  }
  // Orient a segment by its axis and the direction of the thumb. This keeps
  // the palm facing forward even as the waving wrist changes direction.
  function frame(axis, thumb) {
    const up = axis.normalize(),
      front = thumb.clone().cross(up).normalize();
    return new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(up.clone().cross(front), up, front),
    );
  }
  function bindFrame(start, end) {
    const axis = end.clone().sub(start);
    axis.x *= -1;
    return frame(axis, V(0, 0, 1)).invert();
  }
  const upperBind = bindFrame(shoulderPoint, elbowPoint),
    forearmBind = bindFrame(elbowPoint, wristPoint),
    handBind = bindFrame(wristPoint, fingers);
  // Solve a two-link arm in the seated pose. The wrist rests on the upper
  // thigh, with the elbow a little outside the torso. Mirror for the left.
  function lapPose() {
    const shoulder = V(-shoulderPoint.x, shoulderPoint.y, shoulderPoint.z);
    const wrist = chibi
      ? sleep
        ? V(-0.059, 0.35, 0.075)
        : V(-0.064, 0.368, 0.072)
      : V(-0.116, sleep ? 1.049 : 1.084, sleep ? 0.202 : 0.168);
    const axis = wrist.clone().sub(shoulder);
    const upperLength = shoulderPoint.distanceTo(elbowPoint);
    const lowerLength = elbowPoint.distanceTo(wristPoint);
    const reach = axis.length();
    if (
      reach > upperLength + lowerLength ||
      reach <= Math.abs(upperLength - lowerLength)
    )
      throw Error("Unreachable wrist in " + name);
    axis.normalize();
    const along =
      (upperLength ** 2 - lowerLength ** 2 + reach ** 2) / (2 * reach);
    const pole = V(-0.32, -1, -0.44);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const elbow = shoulder
      .clone()
      .addScaledVector(axis, along)
      .addScaledVector(pole, Math.sqrt(upperLength ** 2 - along ** 2));
    const upper = frame(elbow.clone().sub(shoulder), V(0.12, 0, 1)).multiply(
      upperBind,
    );
    const lower = frame(wrist.sub(elbow), V(1, 0.3, -0.16)).multiply(
      forearmBind,
    );
    const slope = chibi && !sleep ? -0.055 : sleep ? -0.19 : -0.23;
    const hand = frame(V(0.35, slope, 1), V(1, 0.32, -0.35)).multiply(handBind);
    return [
      upper,
      upper.clone().invert().multiply(lower),
      lower.clone().invert().multiply(hand),
    ];
  }
  const lap = lapPose();
  for (const [i, key] of ["Arm", "Elbow", "Wrist"].entries()) {
    const { x, y, z, w } = lap[i];
    joints.get(key + "R").node.setExtras({ lap: [x, y, z, w] });
    joints.get(key + "L").node.setExtras({ lap: [x, -y, -z, w] });
  }
  function wavePose(t) {
    // Two waves, with a short delay at the wrist. Ease into a still hand on release.
    const beat = MathUtils.clamp((t - 0.22) / 0.56, 0, 1) * 4 * Math.PI;
    const amplitude = smooth(0.16, 0.31, t) * smooth(0.19, 0.34, 1 - t);
    const sway = Math.sin(beat) * amplitude,
      follow = Math.sin(beat - 0.29) * amplitude;
    const lift = chibi ? (sleep ? -0.29 : -0.16) : -0.53;
    const upper = frame(
      V(chibi ? -0.64 : -0.51, lift + 0.04 * sway, 0.69),
      V(0.43, 0.74, 0.52),
    ).multiply(upperBind);
    const lower = frame(
      V(-0.075 + 0.135 * sway, 1, 0.27),
      V(1, 0, 0.16),
    ).multiply(forearmBind);
    const hand = frame(
      V(-0.08 + 0.43 * follow, 1, 0.06),
      V(1, 0, 0.13),
    ).multiply(handBind);
    return [
      upper,
      upper.clone().invert().multiply(lower),
      lower.clone().invert().multiply(hand),
    ];
  }
  // Sample local rotations. Anchor the lowest sole to the ground at each walk key.
  for (const [clip, seconds] of [
    ["Idle", 4],
    ["Walk", 1],
    ["Wave", 2],
    ["Look", 3],
  ]) {
    const anim = doc.createAnimation(clip),
      frames = clip === "Walk" ? 32 : 48;
    const times = floats(
      "SCALAR",
      Array.from({ length: frames + 1 }, (_, i) => (i * seconds) / frames),
    );
    const tracks = new Map(),
      offsets = [];
    for (let f = 0; f <= frames; f++) {
      const t = f / frames,
        phase = t * Math.PI * 2,
        cycle = Math.sin(phase),
        walk = clip === "Walk",
        wave =
          clip === "Wave" ? smooth(0, 0.255, t) * smooth(0, 0.27, 1 - t) : 0,
        look = clip === "Look" ? cycle : 0;
      const pose = {};
      function rotate(key, x, y, z, target, blend = 0) {
        pose[key] = new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));
        if (target) pose[key].slerp(target, blend);
        if (!tracks.has(key)) tracks.set(key, []);
        tracks.get(key).push(...pose[key].toArray());
      }
      rotate("Hips", 0, walk ? cycle * 0.076 : 0, 0);
      if (!sleep) {
        rotate("Hem", 0, 0, 0);
        rotate("Fold", 0, 0, 0);
      }
      rotate(
        "Chest",
        walk ? 0.035 : 0.014 * cycle,
        walk ? -cycle * 0.14 : look * 0.09,
        wave * 0.037,
      );
      rotate(
        "Head",
        0.028 * Math.sin(phase * 2),
        look * 0.35 + (walk ? cycle * 0.05 : 0),
        look * 0.088 - wave * 0.11 + cycle * 0.018,
      );
      for (const s of signs) {
        const side = s === 1 ? "L" : "R",
          swing = walk ? s * cycle : 0,
          raise = s === -1 ? wave : 0;
        const bend = walk
          ? 0.08 + 0.49 * Math.max(0, s * Math.cos(phase)) ** 2
          : 0;
        rotate("Thigh" + side, -0.253 * swing - bend * 0.49, 0, 0);
        rotate("Knee" + side, bend, 0, 0);
        rotate("Foot" + side, 0.253 * swing - bend * 0.51, 0, 0);
        const down = chibi ? (sleep ? 0.64 : 0.273) : 0.475;
        const [arm, forearm, hand] = raise ? wavePose(t) : [];
        rotate(
          "Arm" + side,
          0.17 * swing - 0.065,
          0,
          s * (-down + 0.012 * cycle),
          arm,
          raise,
        );
        rotate("Elbow" + side, -0.12, 0, s * 0.055, forearm, raise);
        rotate("Wrist" + side, 0, 0, 0, hand, raise);
      }
      const matrices = new Map();
      for (const [key, { local, parent }] of joints) {
        const m = new Matrix4()
          .makeRotationFromQuaternion(pose[key])
          .setPosition(local);
        if (parent) m.premultiply(matrices.get(parent));
        matrices.set(key, m);
      }
      if (chibi && !sleep && clip === "Wave" && f === frames / 2)
        await bakeFigure(doc.getRoot().listMeshes()[0], joints, matrices);
      const ground = Math.min(
        ...soles.map(
          ({ p, foot }) =>
            p
              .clone()
              .sub(joints.get(foot).pivot)
              .applyMatrix4(matrices.get(foot)).y,
        ),
      );
      if (!Number.isFinite(ground)) throw Error("Missing sole vertices");
      offsets.push(walk ? 0.015 * Math.cos(phase) : 0, hip - ground, 0);
    }
    function channel(key, path, array) {
      const sampler = doc
        .createAnimationSampler()
        .setInput(times)
        .setOutput(floats(path === "rotation" ? "VEC4" : "VEC3", array));
      anim
        .addSampler(sampler)
        .addChannel(
          doc
            .createAnimationChannel()
            .setTargetNode(joints.get(key).node)
            .setTargetPath(path)
            .setSampler(sampler),
        );
    }
    for (const [key, values] of tracks) channel(key, "rotation", values);
    channel("Hips", "translation", offsets);
  }
  await doc.transform(weld(), dedup(), prune(), sparse());
  await saveModel(doc, name);
  // Keep the same rig, expressions and animation channels on lower-end GPUs.
  doc.getRoot().getAsset().copyright = extraCredit;
  await doc.transform(lightweight(), prune(), sparse());
  for (const tex of doc.getRoot().listTextures()) {
    tex.setImage(await sharp(tex.getImage()).resize(512, null, { withoutEnlargement: true })
      .jpeg({ quality: 86 }).toBuffer());
  }
  await saveModel(doc, name + "-lite");
}

async function saveModel(doc, name) {
  const bytes = await io.writeBinary(doc);
  writeFileSync(out + "/" + name + ".glb", bytes);
  manifest[name] = {
    version: createHash("sha256").update(bytes).digest("hex").slice(0, 12),
    size: bytes.length,
  };
}
for (const form of ["mita", "chibi", "long"])
  for (const sleep of [false, true]) await build(form, sleep);
writeFileSync(
  "src/data/mita-models.json",
  JSON.stringify(manifest, null, 2) + "\n",
);
