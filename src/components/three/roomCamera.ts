import * as T from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { back, left, unit } from "./roomKit";
export type RoomView = "wide" | "desk";
const V = T.Vector3;
export function focusScreen(camera: T.PerspectiveCamera, screen: T.Mesh<T.PlaneGeometry>, fill = 0.89) {
  const target = screen.getWorldPosition(new V()),
    pos = new V();
  function resize() {
    const { width, height } = screen.geometry.parameters;
    const distance =
      Math.max(width / camera.aspect, height) / (2 * fill * Math.tan((camera.fov * Math.PI) / 360));
    pos.copy(target).addScaledVector(screen.getWorldDirection(new V()), distance);
  }
  resize();
  return { pos, target, resize };
}
export function roomCamera(
  camera: T.PerspectiveCamera,
  controls: OrbitControls,
  select: (view: RoomView | null) => void
) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let view: RoomView = "desk",
    manual = false,
    intro = true,
    started = false,
    fromTime = 0,
    duration = 0;
  const eye = new V(),
    look = new V(),
    fromLook = new V();
  const startOrbit = new T.Spherical(),
    endOrbit = new T.Spherical(),
    orbit = new T.Spherical();
  function frame(next: RoomView) {
    const wide = next === "wide",
      portrait = camera.aspect < 0.85;
    const slope = Math.tan((camera.fov * Math.PI) / 360);
    if (wide) {
      const dir = new V(0.54, 0.48, 1).normalize(),
        right = new V().crossVectors(camera.up, dir).normalize(),
        vertical = new V().crossVectors(dir, right);
      look.set(-0.28, 2.14, 2.27);
      let distance = 0;
      // Fit the actual open shell: there is no roof over the front-right corner.
      for (const x of [left - 0.18, left + 4.2 * unit])
        for (const z of [back - 0.18, back + 3.6 * unit])
          for (const y of [-0.25, 6.3]) {
            if (y > 0 && x > 0 && z > 0) continue;
            const corner = new V(x, y, z).sub(look);
            distance = Math.max(
              distance,
              corner.dot(dir) +
                Math.max(
                  Math.abs(corner.dot(right)) / (camera.aspect * 0.917),
                  Math.abs(corner.dot(vertical)) / 0.875
                ) /
                  slope
            );
          }
      eye.copy(look).addScaledVector(dir, distance);
    } else {
      look.set(0.115, portrait ? 2.21 : 2.65, -0.46);
      const dir = new V(portrait ? 0.113 : 0.26, 0.316, 1).normalize();
      eye.copy(look).addScaledVector(dir, Math.max(2.27 / camera.aspect, 2.53) / slope);
    }
  }
  function snap() {
    camera.position.copy(eye);
    controls.target.copy(look);
    camera.lookAt(look);
    duration = 0;
  }
  function go(next: RoomView, opening = false) {
    intro = false;
    manual = false;
    view = next;
    select(opening && !reduced.matches ? "wide" : view);
    frame(view);
    fromLook.copy(controls.target);
    startOrbit.setFromVector3(new V().subVectors(camera.position, fromLook));
    endOrbit.setFromVector3(new V().subVectors(eye, look));
    fromTime = performance.now() + (opening ? 1000 : 0);
    duration = opening ? 2000 : 900;
    if (reduced.matches) snap();
  }
  function cancel() {
    intro = false;
    manual = true;
    duration = 0;
    select(null);
  }
  function resize(reframe = true) {
    frame(intro && !reduced.matches ? "wide" : view);
    if (duration) endOrbit.setFromVector3(new V().subVectors(eye, look));
    else if (reframe && !manual) snap();
  }
  function step() {
    if (!started) {
      started = true;
      if (intro) go("desk", true);
    }
    if (!duration) return false;
    const t = T.MathUtils.clamp((performance.now() - fromTime) / duration, 0, 1);
    const k = t * t * (3 - 2 * t);
    controls.target.lerpVectors(fromLook, look, k);
    const lerp = T.MathUtils.lerp;
    orbit.set(
      lerp(startOrbit.radius, endOrbit.radius, k),
      lerp(startOrbit.phi, endOrbit.phi, k),
      lerp(startOrbit.theta, endOrbit.theta, k)
    );
    camera.position.setFromSpherical(orbit).add(controls.target);
    camera.lookAt(controls.target);
    if (t === 1 || reduced.matches) {
      select(view);
      snap();
    }
    return true;
  }
  resize();
  function restoreSelection() {
    manual = false;
    select(view);
  }
  return { go, cancel, resize, step, eye, look, restoreSelection };
}
