import * as T from "three";
import {
  GLTFLoader,
  type GLTF,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import models from "@/data/mita-models.json";
import { createSeatPose } from "./mitaSeat";
import { softShadow, unit } from "./roomKit";

export type MitaSettings = {
  form: "mita" | "long" | "chibi";
  outfit: "day" | "sleep" | "auto";
  roam: boolean;
  visible: boolean;
};
export type MitaAction = "wave" | "chat" | "come" | "change" | "rest";
export type LoadState = "loading" | "ready" | "error";

// All spokes from the centre of the free aisle clear the chair, bed and seasonal tree.
const point = (x: number, z: number) => new T.Vector3(x, 0, z);
const aisle = point(1.17, 3.65),
  bed = point(-3.06, 4.14),
  desk = point(1.11, 1.15),
  shelf = point(2.73, 0.57);
const stops = [
  desk,
  shelf,
  point(3.07, 4.11),
  point(1.68, 5.46),
  point(-0.82, 5.13),
  bed,
];
const clamp = T.MathUtils.clamp;
function floorHeight(x: number, z: number) {
  const edge = Math.min(x + 1.8255, 2.3115 - x, z - 0.808, 4.484 - z);
  return 0.028 * T.MathUtils.smoothstep(edge, -0.11, 0.11);
}
type ModelKey = keyof typeof models;
const retryDelays = [500, 1500];

// Each GLB is self-contained. Fetch separately so cancelling a swap cannot
// cancel a later request for the same URL in Three's shared FileLoader.
async function loadActor(
  key: ModelKey,
  request: AbortController,
  reload: boolean,
) {
  const { version, size } = models[key];
  const url = `/models/mita/${key}.glb?v=${version}`;
  const timeout = window.setTimeout(() => request.abort(), 20000);
  let data: ArrayBuffer;
  try {
    const response = await fetch(url, {
      signal: request.signal,
      cache: reload ? "reload" : "default",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.arrayBuffer();
    if (data.byteLength !== size)
      throw new Error(`Expected ${size} bytes, received ${data.byteLength}`);
  } finally {
    window.clearTimeout(timeout);
  }
  const model = await new GLTFLoader().parseAsync(data, "/models/mita/");
  try {
    request.signal.throwIfAborted();
    return actor(model, key);
  } catch (error) {
    disposeModel(model.scene);
    throw error;
  }
}

function disposeModel(scene: T.Group) {
  scene.removeFromParent();
  const skins = new Set<T.Skeleton>();
  const mats = new Set<T.MeshStandardMaterial>();
  scene.traverse((part) => {
    if (!(part instanceof T.SkinnedMesh)) return;
    part.geometry.dispose();
    skins.add(part.skeleton);
    mats.add(part.material);
  });
  for (const skeleton of skins) skeleton.dispose();
  for (const mat of mats) {
    mat.map?.dispose();
    if (
      typeof ImageBitmap !== "undefined" &&
      mat.map?.image instanceof ImageBitmap
    )
      mat.map.image.close();
    mat.dispose();
  }
}

function actor(model: GLTF, key: ModelKey) {
  const chibi = key.startsWith("chibi");
  const { scene, animations } = model;
  const mixer = new T.AnimationMixer(scene);
  const mats = new Set<T.MeshStandardMaterial>(),
    morphs: T.SkinnedMesh[] = [];
  scene.traverse((part) => {
    if (!(part instanceof T.SkinnedMesh)) return;
    if (part.morphTargetInfluences) morphs.push(part);
    mats.add(part.material);
  });
  if (!mats.size) throw new Error("Missing Mita mesh");
  for (const mat of mats) {
    // GLTFLoader can resolve even if an embedded image failed to decode.
    if (!mat.map) throw new Error("Missing Mita texture: " + mat.name);
    mat.emissiveMap = mat.map;
    mat.emissive.setScalar(0.33);
    mat.emissiveIntensity = 0.88;
    mat.alphaHash = true;
  }
  const scale = unit * (chibi ? 1 : 0.91);
  scene.scale.setScalar(scale);
  const clips = new Map(
    animations.map((clip) => [clip.name, mixer.clipAction(clip)]),
  );
  let current: T.AnimationAction | undefined;
  function play(name: "Idle" | "Walk" | "Look" | "Wave", restart = false) {
    const next = clips.get(name);
    if (!next) throw new Error("Missing Mita animation: " + name);
    if (next === current && !restart) return;
    if (current && current !== next) current.fadeOut(0.18);
    next.reset().play();
    if (current && current !== next) next.fadeIn(0.18);
    current = next;
  }
  play("Idle");
  mixer.update(0);
  const seatPose = createSeatPose(scene, chibi);
  const head = scene.getObjectByName("Head");
  const animatedHead = head?.quaternion.clone();
  let gaze = 0,
    yaw = 0;
  return {
    key,
    scene,
    chibi,
    longHair: key.startsWith("long"),
    play,
    update(
      dt: number,
      pitch: number,
      headTurn: number,
      seated: number,
      swing: number,
      expression: ReturnType<typeof createExpression>,
    ) {
      // Restore the clip pose before layering the viewer's elevation over it.
      seatPose.restore();
      if (head && animatedHead) head.quaternion.copy(animatedHead);
      mixer.update(dt);
      const wave = clips.get("Wave")!;
      const greeting = wave.isRunning()
        ? T.MathUtils.smoothstep(wave.time, 0, 0.51) *
          (1 - T.MathUtils.smoothstep(wave.time, 1.46, 2))
        : 0;
      seatPose.apply(seated, swing, greeting);
      if (head && animatedHead) {
        animatedHead.copy(head.quaternion);
        gaze = T.MathUtils.damp(gaze, clamp(pitch, -0.35, 0.23), 6, dt);
        yaw = T.MathUtils.damp(yaw, clamp(headTurn, -0.76, 0.76), 6, dt);
        head.rotateY(yaw);
        head.rotateX(gaze + expression.nod);
        head.rotateZ(expression.tilt);
      }
      for (const part of morphs) {
        const keys = part.morphTargetDictionary,
          weights = part.morphTargetInfluences;
        if (!keys || !weights) continue;
        if (keys.RelaxL !== undefined) {
          const curl = 1 - seated * 0.72;
          weights[keys.RelaxL] = curl;
          weights[keys.RelaxR] = curl * (1 - greeting);
        }
        for (const name of expression.names) {
          if (keys[name] !== undefined)
            weights[keys[name]] = expression.values[name];
        }
      }
    },
    fade(value: number) {
      for (const mat of mats) mat.opacity = value;
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      disposeModel(scene);
    },
  };
}

// Keep expression timing independent of the skeletal clips and outfit swaps.
function createExpression() {
  const values = {
    BlinkL: 0,
    BlinkR: 0,
    Smile: 0.34,
    Speak: 0,
    Brow: 0,
    Glance: 0,
  };
  let action: MitaAction | "listen" | null = null,
    elapsed = 0,
    time = 0,
    blinkIn = 2,
    glanceIn = 1,
    glance = 0,
    glanceReturnedAt = -2,
    relaxed = 0;
  const smooth = T.MathUtils.smoothstep;
  return {
    values,
    names: Object.keys(values) as (keyof typeof values)[],
    nod: 0,
    tilt: 0,
    start(next: typeof action) {
      action = next;
      elapsed = 0;
      blinkIn = 2.3 + Math.random() * 1.5;
    },
    step(
      dt: number,
      engaged: boolean,
      moving: boolean,
      reduced: boolean,
      resting: boolean,
      longHair: boolean,
    ) {
      time += dt;
      elapsed += dt;
      blinkIn -= dt;
      glanceIn -= dt;
      if (blinkIn < -0.17) blinkIn = 2.4 + Math.random() * 3.4;
      if (glanceIn <= 0) {
        if (glance) glanceReturnedAt = time;
        glance = glance ? 0 : (Math.random() - 0.5) * 1.6;
        glanceIn = glance
          ? 0.35 + Math.random() * 0.6
          : 1.6 + Math.random() * 3;
      }
      const t = elapsed;
      const wave = action === "wave" && t < 2.1;
      const happy = action === "change" && t < 2;
      const talking = action === "chat" && t < 3.2;
      const curious = action === "listen" && engaged && t < 1.4;
      const coming = action === "come" && t < 3;
      // The actions panel may stay open after a greeting or conversation.
      const sleepy =
        resting && !(wave || happy || talking || curious || coming);
      relaxed = reduced
        ? Number(sleepy)
        : clamp(relaxed + dt * (sleepy ? 1.8 : -6), 0, 1);
      let smile = longHair ? (engaged ? 0.9 : 0.76) : engaged ? 0.51 : 0.34,
        brow = longHair ? (engaged ? 0.43 : 0.27) : engaged ? 0.25 : 0.07,
        lids = 0,
        tilt = 0,
        nod = 0,
        speak = 0;
      if (wave || happy) {
        smile = 1;
        brow = 0.58;
        if (happy) lids = smooth(t, 0.44, 0.6) * (1 - smooth(t, 1.08, 1.36));
        speak = wave ? (longHair ? 0.68 : 0.47) : 0.24;
        tilt = happy ? 0.105 : 0;
      } else if (talking) {
        // Short phrases with pauses and varied jaw opening for text-only replies.
        const pulse = 0.5 + 0.5 * Math.sin(22 * t + 1.3 * Math.sin(6 * t));
        speak = reduced
          ? 0.32
          : pulse *
            (0.55 + 0.37 * Math.cos(4 * t)) *
            smooth(Math.abs(t - 1.35), 0.07, 0.21);
        smile = longHair ? 0.86 : 0.56;
        brow = reduced ? 0.55 : 0.46 + 0.38 * Math.sin(t * 5);
        nod = 0.038 * Math.sin(t * 6);
        tilt = 0.065 * Math.cos(t * 2.4);
      } else if (sleepy) {
        smile = longHair ? 0.72 : 0.92;
        brow = 0;
        nod = 0.09;
        tilt = -0.07;
      } else if (curious || coming) {
        brow = 0.92;
        tilt = curious ? 0.11 : 0;
        smile = longHair ? 1 : coming ? 0.84 : 0.35;
        speak = curious ? 0.18 : 0;
      } else if (!reduced && !moving) {
        smile += 0.105 * Math.sin(time * 1.48);
        brow += 0.065 * Math.sin(time * 1.15);
        if (longHair) {
          // A brief smile and head tilt as her gaze returns to the viewer.
          const sinceGlance = time - glanceReturnedAt;
          const brighten = smooth(sinceGlance, 0, 0.38) * (1 - smooth(sinceGlance, 0.7, 1.55));
          smile = T.MathUtils.lerp(smile, 1, brighten);
          tilt = 0.065 * brighten;
          nod = -0.038 * brighten;
          brow += 0.24 * brighten;
        }
      }
      const blend = reduced ? 1 : 1 - Math.exp(-dt * 8);
      values.Smile += (smile - values.Smile) * blend;
      values.Brow += (brow - values.Brow) * blend;
      values.Speak +=
        (speak - values.Speak) * (reduced ? 1 : 1 - Math.exp(-dt * 32));
      this.tilt = reduced ? 0 : this.tilt + (tilt - this.tilt) * blend;
      this.nod = reduced ? 0 : this.nod + (nod - this.nod) * blend;
      values.Glance = reduced
        ? 0
        : T.MathUtils.damp(
            values.Glance,
            engaged || moving || sleepy ? 0 : glance,
            20,
            dt,
          );
      const blink =
        1 - smooth(Math.abs(blinkIn), 0.024, blinkIn > 0 ? 0.105 : 0.17);
      const wink = wave
        ? smooth(t, 0.41, 0.55) * (1 - smooth(t, 0.91, 1.13))
        : 0;
      const restLids = smooth(relaxed, 0, 1);
      const closure = Math.max(blink, lids, restLids);
      values.BlinkL = reduced
        ? restLids
        : T.MathUtils.damp(values.BlinkL, Math.max(closure, wink), 42, dt);
      values.BlinkR = reduced
        ? restLids
        : T.MathUtils.damp(values.BlinkR, closure, 42, dt);
    },
  };
}

export function createMita(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  screens: T.Vector3[],
  showLine: (visible: boolean) => void,
) {
  const root = new T.Group();
  root.name = "Mita";
  scene.add(root);
  const contact = softShadow(root, 0, 0, 0, 1.25, 0.83, 0.55);
  const at = root.position;
  at.copy(shelf);
  root.rotation.y = 0.32;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const direction = new T.Vector3(),
    hitBox = new T.Box3(),
    hit = new T.Vector3();
  let active: ReturnType<typeof actor> | undefined, pending: typeof active;
  let request: AbortController | undefined, retryTimer: number | undefined;
  let requested: ModelKey | undefined;
  let opacity = 0,
    roam = true,
    enabled = false,
    engaged = false;
  const expression = createExpression();
  let noticed = false,
    reaction = 0,
    resumeTurn = 0;
  function stopReaction() {
    if (!reaction) return;
    reaction = 0;
    turn = resumeTurn;
    expression.start(null);
    showLine(false);
  }
  let restRequested = false,
    seatProgress = 0,
    restTime = 0;
  let wait = 9,
    gesture = 0,
    called = false,
    route: T.Vector3[] = [],
    target = shelf,
    turn = 0.32;
  let listener:
    { click: () => void; status: (state: LoadState) => void } | undefined;
  const api = {
    atDesk: false,
    subscribe(click: () => void, status: (state: LoadState) => void) {
      listener = { click, status };
      status(api.status);
      return () => {
        listener = undefined;
        api.interact(false);
      };
    },
    onClick() {
      listener?.click();
    },
    status: "loading" as LoadState,
    configure(settings: MitaSettings, night: boolean, lite: boolean) {
      if (roam !== settings.roam || !settings.visible) {
        route = [];
        if (!seatProgress || !settings.visible) restRequested = false;
        if (!settings.visible) seatProgress = 0;
        wait = 3;
      }
      roam = settings.roam;
      enabled = settings.visible;
      const sleep =
        settings.outfit === "auto" ? night : settings.outfit === "sleep";
      const key: ModelKey | undefined = enabled
        ? `${settings.form}${sleep ? "-sleep" : ""}${lite ? "-lite" : ""}`
        : undefined;
      const retry = key === requested && api.status === "error";
      if (key === requested && !retry) return;
      cancelLoad();
      requested = key;
      if (!key) {
        expression.start(null);
        active?.dispose();
        active = undefined;
        opacity = 0;
        root.visible = false;
        return;
      }
      if (active?.key === key) {
        notify("ready");
        return;
      }
      notify("loading");
      void load(key, 0, retry);
    },
    interact(open: boolean) {
      engaged = open;
      if (open) {
        stopReaction();
        expression.start("listen");
        if (!seatProgress) restRequested = false;
        route = [];
        gesture = 0;
        wait = 4;
      }
    },
    action(action: MitaAction) {
      expression.start(action);
      route = [];
      wait = action === "rest" ? 20 : 6;
      gesture = 0;
      if (action === "wave") {
        gesture = 2;
        active?.play("Wave", true);
      }
      if (action === "come" || action === "rest") {
        if (action === "rest" && seatProgress) {
          restRequested = true;
          return;
        }
        const distance = (p: T.Vector3) =>
          (camera.position.x - p.x) ** 2 + (camera.position.z - p.z) ** 2;
        const end =
          action === "rest"
            ? bed
            : stops
                .filter((p) => p !== bed)
                .reduce((a, b) => (distance(a) < distance(b) ? a : b));
        travel(end, action === "come");
      }
    },
    hit(ray: T.Ray) {
      if (!root.visible || !active || opacity < 0.5) return false;
      const r = active.chibi ? 0.54 : 0.59;
      const offset = active.scene.position;
      hitBox.min.set(
        at.x - r,
        at.y + Math.max(0, offset.y),
        at.z + offset.z - r,
      );
      hitBox.max.set(
        at.x + r,
        at.y + offset.y + (active.chibi ? 1.94 : 3.78),
        at.z + r,
      );
      return !!ray.intersectBox(hitBox, hit);
    },
    step(delta: number, inRoom: boolean, deskView: boolean, secret: boolean) {
      api.atDesk = deskView;
      root.visible = inRoom && enabled;
      if (!secret) noticed = false;
      if (!root.visible || !secret) stopReaction();
      if (!root.visible) return;
      const dt = Math.min(0.1, delta),
        fade = reduced.matches ? 1 : dt * 5;
      if (pending) {
        opacity = Math.max(0, opacity - fade);
        if (!opacity) {
          active?.dispose();
          active = pending;
          pending = undefined;
          root.add(active.scene);
          notify("ready");
        }
      }
      if (!active) {
        root.visible = false;
        return;
      }
      const small = active.chibi;
      // Pause the route without losing its waypoints. Direct interactions take priority.
      if (
        secret &&
        !noticed &&
        !engaged &&
        !gesture &&
        !restRequested &&
        !seatProgress &&
        !pending
      ) {
        noticed = true;
        resumeTurn = turn;
        reaction = 5.6;
        expression.start("listen");
      }
      const moving = route.length > 0 && !seatProgress && !reaction;
      const watching = reaction > 3.6;
      if (reaction) {
        const focus = watching ? screens[1] : camera.position;
        turnTowards(Math.atan2(focus.x - at.x, focus.z - at.z), dt);
        active.play("Idle");
        reaction = Math.max(0, reaction - dt);
        if (watching && reaction <= 3.6) {
          expression.start("chat");
          showLine(true);
        }
        if (!reaction) {
          turn = resumeTurn;
          expression.start(null);
          showLine(false);
        }
      } else if (moving) {
        const goal = route[0];
        direction.subVectors(goal, at);
        direction.y = 0;
        const dist = direction.length();
        if (dist > 0.001) turn = Math.atan2(direction.x, direction.z);
        const remaining = turnTowards(turn, dt);
        const step = dt * (small ? 0.62 : 1.84);
        if (dist <= step || reduced.matches) {
          at.copy(goal);
          route.shift();
          if (!route.length) {
            const facingWall = !called && (goal === desk || goal === shelf);
            turn = facingWall ? Math.PI : facingCamera();
          }
        } else if (remaining < 0.35) at.addScaledVector(direction, step / dist);
        active.play(remaining < 0.35 ? "Walk" : "Idle");
      } else {
        if (restRequested || seatProgress) turn = 0;
        else if (engaged) turn = facingCamera();
        const remaining = turnTowards(turn, dt);
        // Finish turning before sitting. Reverse the same motion before walking away.
        const stride = reduced.matches ? 1 : dt / (small ? 0.86 : 1.05);
        if (restRequested && (remaining < 0.01 || reduced.matches)) {
          root.rotation.y = 0;
          seatProgress = Math.min(1, seatProgress + stride);
        } else if (!restRequested)
          seatProgress = Math.max(0, seatProgress - stride);
        gesture = Math.max(0, gesture - dt);
        if (
          !engaged &&
          roam &&
          !reduced.matches &&
          (!restRequested || seatProgress === 1) &&
          !route.length &&
          (wait -= dt) <= 0
        ) {
          const choices = stops.filter((p) => p !== target);
          travel(choices[Math.floor(Math.random() * choices.length)]);
          wait = 4 + Math.random() * 5;
        }
        if (!gesture)
          active.play(
            !engaged && !seatProgress && !reduced.matches && wait < 3
              ? "Look"
              : "Idle",
          );
      }
      at.y = floorHeight(at.x, at.z);
      const seated = T.MathUtils.smoothstep(seatProgress, 0, 1);
      restTime = seated === 1 && !reduced.matches ? restTime + dt : 0;
      const swing =
        Math.sin(restTime * 3.1) * (0.65 + 0.35 * Math.cos(restTime * 1.3));
      // Hip height above the duvet and distance from the footboard differ by body type.
      const offset = active.scene.position;
      offset.z =
        (small ? -0.92 : -1.085) *
        T.MathUtils.smoothstep(seated, small ? 0.26 : 0, 1);
      offset.y = small
        ? 0.69 * seated + 0.48 * Math.sin(Math.PI * seated)
        : -0.55 * seated * seated;
      expression.step(
        dt,
        engaged || !!reaction,
        moving,
        reduced.matches,
        seated === 1,
        active.longHair,
      );
      const eye = watching ? screens[1] : camera.position;
      const pitch =
        (engaged || reaction) && !reduced.matches
          ? Math.atan2(
              at.y + offset.y + (small ? 1.42 : 3.35) - eye.y,
              Math.hypot(eye.x - at.x, eye.z - at.z - offset.z),
            )
          : 0;
      const headTurn =
        engaged && seated && !reduced.matches
          ? Math.atan2(eye.x - at.x, eye.z - at.z - offset.z)
          : 0;
      active.update(dt, pitch, headTurn, seated, swing, expression);
      // Keep the desk usable even when a path crosses a display's sightline.
      const obscured =
        deskView &&
        (screens.some(blocksDisplay) ||
          (camera.aspect < 0.85 && Math.abs(at.x) > 2.1));
      if (!pending) opacity = clamp(opacity + (obscured ? -fade : fade), 0, 1);
      active.fade(opacity);
      contact.position.z = offset.z;
      const onQuilt = seated > 0.7;
      contact.position.y = onQuilt ? 1.318 : 0.003;
      contact.material.opacity =
        opacity *
        (small ? 0.4 : 0.55) *
        (onQuilt
          ? T.MathUtils.smoothstep(seated, 0.7, 1)
          : 1 - T.MathUtils.smoothstep(seated, 0, 0.7));
      root.visible = opacity > 0;
    },
    dispose() {
      cancelLoad();
      active?.dispose();
      root.removeFromParent();
      contact.geometry.dispose();
      if (contact.material instanceof T.MeshBasicMaterial)
        contact.material.map?.dispose();
      contact.material.dispose();
    },
  };
  function cancelLoad() {
    window.clearTimeout(retryTimer);
    request?.abort();
    request = undefined;
    pending?.dispose();
    pending = undefined;
  }
  async function load(key: ModelKey, attempt: number, reload: boolean) {
    const current = new AbortController();
    request = current;
    try {
      const next = await loadActor(key, current, reload);
      if (request !== current) next.dispose();
      else pending = next;
    } catch (error) {
      if (request !== current) return;
      if (attempt < retryDelays.length && navigator.onLine) {
        retryTimer = window.setTimeout(
          () => void load(key, attempt + 1, true),
          retryDelays[attempt],
        );
      } else {
        console.warn("Failed to load Mita model", key, error);
        notify("error");
      }
    }
  }
  function blocksDisplay(p: T.Vector3, i: number) {
    const eye = camera.position,
      t = (at.z - p.z) / (eye.z - p.z);
    return (
      t > 0 &&
      t < 1 &&
      Math.abs(at.x - (p.x + t * (eye.x - p.x))) <
        0.66 + (i ? 0.43 : 0.72) * (1 - t) &&
      (active?.chibi ? 2 : 3.8) > p.y - 0.5 + t * (eye.y - p.y + 0.5)
    );
  }
  function facingCamera() {
    return Math.atan2(camera.position.x - at.x, camera.position.z - at.z);
  }
  function turnTowards(angle: number, dt: number) {
    const d = angle - root.rotation.y,
      arc = Math.atan2(Math.sin(d), Math.cos(d));
    root.rotation.y += reduced.matches ? arc : clamp(arc, -dt * 4, dt * 4);
    return Math.abs(arc);
  }
  function notify(state: LoadState) {
    api.status = state;
    listener?.status(state);
  }
  function travel(end: T.Vector3, comeHere = false) {
    restRequested = end === bed;
    called = comeHere;
    route =
      at.distanceToSquared(end) < 0.01 ||
      at.distanceToSquared(aisle) < 0.01 ||
      reduced.matches
        ? [end]
        : [aisle, end];
    target = end;
  }
  return api;
}
