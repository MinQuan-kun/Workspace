import * as THREE from "three";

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
