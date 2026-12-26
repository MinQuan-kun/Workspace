import * as T from "three";
import type { createShell } from "./roomShell";
export type TimeOfDay = "day" | "afternoon" | "night";
export type TimeMode = "auto" | TimeOfDay;

function smoothStep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getUtc7TimeWeights(): {
  dayW: number;
  aftW: number;
  nightW: number;
  phase: TimeOfDay;
} {
  const utcPlus7 = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const h =
    utcPlus7.getUTCHours() + utcPlus7.getUTCMinutes() / 60 + utcPlus7.getUTCSeconds() / 3600;

  // 04:30 -> 05:30: Night to Day; 05:00 - 14:00: Day; 14:00 - 15:00: Day to Afternoon;
  // 15:00 - 17:30: Afternoon; 17:30 - 18:15: Afternoon to Night; else Night
  if (h >= 4.5 && h < 5.5) {
    const t = smoothStep01(4.5, 5.5, h);
    return { dayW: t, aftW: 0, nightW: 1 - t, phase: h >= 5.0 ? "day" : "night" };
  }
  if (h >= 5.5 && h < 14.0) {
    return { dayW: 1, aftW: 0, nightW: 0, phase: "day" };
  }
  if (h >= 14.0 && h < 15.0) {
    const t = smoothStep01(14.0, 15.0, h);
    return { dayW: 1 - t, aftW: t, nightW: 0, phase: t >= 0.5 ? "afternoon" : "day" };
  }
  if (h >= 15.0 && h < 17.5) {
    return { dayW: 0, aftW: 1, nightW: 0, phase: "afternoon" };
  }
  if (h >= 17.5 && h < 18.25) {
    const t = smoothStep01(17.5, 18.25, h);
    return { dayW: 0, aftW: 1 - t, nightW: t, phase: t >= 0.5 ? "night" : "afternoon" };
  }
  return { dayW: 0, aftW: 0, nightW: 1, phase: "night" };
}

export function roomLighting(
  scene: T.Scene,
  mobile: boolean,
  shell: ReturnType<typeof createShell>
) {
  const ambientLight = new T.HemisphereLight("#e6edff", "#eec1a9", 0.84);
  const keyLight = new T.DirectionalLight("#fff7ed", 1.25);
  keyLight.position.set(-3.8, 8.5, 5.4);
  keyLight.castShadow = true;
  const size = mobile ? 1024 : 2048;
  keyLight.shadow.mapSize.set(size, size);
  keyLight.shadow.bias = -0.00025;
  keyLight.shadow.normalBias = 0.009;
  keyLight.shadow.radius = 3;
  Object.assign(keyLight.shadow.camera, {
    left: -6,
    right: 7,
    top: 7,
    bottom: -7,
    near: 0.1,
    far: 26,
  });
  keyLight.shadow.camera.updateProjectionMatrix();
  const fill = new T.PointLight("#8a8aff", 1.4, 3.2, 1.65);
  fill.position.set(0.12, 2.59, -1.25);
  const rim = new T.PointLight("#acbaff", 0.95, 3.1);
  rim.position.set(0.38, 2.93, 0.395);
  scene.add(ambientLight, keyLight, fill, rim);
  function setNight(weight: number) {
    scene.environmentIntensity = 0.36 - weight * 0.25;
    fill.intensity = 0.22 + weight * 0.76;
    rim.intensity = 0.2 + 1.1 * weight;
  }

  const {
    backWall,
    wallWashLight,
    wallLightTubeMat,
    switchPaddle,
    switchLedMat,
    windowMoonLight,
    sunbeamUniforms,
    sunbeamGroup,
    sunFloorPatch,
    sunFloorMat,
  } = shell;
  const normalWall = new T.Color("#fff4ea");
  const eveningWall = new T.Color("#efccdf");
  const festivalWall = new T.Color("#71699f");
  const wallTint = new T.Color();
  const tmpAmbColor = new T.Color();
  const tmpKeyColor = new T.Color();
  const tmpWinColor = new T.Color();
  const tmpBeamColor = new T.Color();
  const tmpFogColor = new T.Color();
  const dayAmbCol = new T.Color("#dbeafe");
  const aftAmbCol = new T.Color("#fed7aa");
  const nightAmbCol = new T.Color("#b8cce0");
  const dayKeyCol = new T.Color("#fffbeb");
  const aftKeyCol = new T.Color("#fdba74");
  const nightKeyCol = new T.Color("#b8c6ff");
  const dayWinCol = new T.Color("#fff3c4");
  const aftWinCol = new T.Color("#fb923c");
  const nightWinCol = new T.Color("#bae6fd");
  const dayBeamCol = new T.Color("#fef08a");
  const aftBeamCol = new T.Color("#fdba74");
  const dayFogCol = new T.Color("#7dd3fc");
  const aftFogCol = new T.Color("#c2410c");
  const nightFogCol = new T.Color("#131c31");
  const dayOuterTop = new T.Color("#3b82f6");
  const aftOuterTop = new T.Color("#7c2d12");
  const nightOuterTop = new T.Color("#0f172a");
  const dayOuterBot = new T.Color("#bae6fd");
  const aftOuterBot = new T.Color("#fb923c");
  const nightOuterBot = new T.Color("#1e1b4b");
  const curOuterTop = new T.Color("#0f172a");
  const curOuterBot = new T.Color("#1e1b4b");
  const tmpOuterTop = new T.Color();
  const tmpOuterBot = new T.Color();
  let lastOuterBgCss = "";

  let night = 0;
  return function updateLights(
    modeSel: TimeMode,
    lightActive: boolean,
    newYear: boolean,
    curtainOpenCurrent: number,
    background: HTMLElement | null,
    lerpRate: number
  ) {
    // Toggleable Long Wall Light Bar + 3D Wall Switch (smooth transition)
    const wallIntensity = newYear ? 3.2 : 5.8;
    wallWashLight.intensity += ((lightActive ? wallIntensity : 0) - wallWashLight.intensity) * 0.14;
    wallWashLight.color.set(newYear ? "#ffb77d" : "#fff2d6");
    wallLightTubeMat.color.set(lightActive ? "#fffbeb" : "#334155");
    switchPaddle.rotation.x += ((lightActive ? -0.22 : 0.22) - switchPaddle.rotation.x) * 0.25;
    switchLedMat.color.set(lightActive ? "#fbbf24" : "#475569");

    // Time-of-Day atmosphere (UTC+7 Auto or Manual) with gradual color & intensity transitions
    let dayW = 0;
    let aftW = 0;
    let nightW = 0;
    if (modeSel === "auto") {
      const w = getUtc7TimeWeights();
      dayW = w.dayW;
      aftW = w.aftW;
      nightW = w.nightW;
    } else if (modeSel === "day") {
      dayW = 1;
    } else if (modeSel === "afternoon") {
      aftW = 1;
    } else {
      nightW = 1;
    }

    const blend3 = (out: T.Color, c1: T.Color, c2: T.Color, c3: T.Color) =>
      out.setRGB(
        c1.r * dayW + c2.r * aftW + c3.r * nightW,
        c1.g * dayW + c2.g * aftW + c3.g * nightW,
        c1.b * dayW + c2.b * aftW + c3.b * nightW
      );

    blend3(tmpAmbColor, dayAmbCol, aftAmbCol, nightAmbCol);
    blend3(tmpKeyColor, dayKeyCol, aftKeyCol, nightKeyCol);
    blend3(tmpWinColor, dayWinCol, aftWinCol, nightWinCol);
    blend3(tmpFogColor, dayFogCol, aftFogCol, nightFogCol);
    blend3(tmpOuterTop, dayOuterTop, aftOuterTop, nightOuterTop);
    blend3(tmpOuterBot, dayOuterBot, aftOuterBot, nightOuterBot);

    const sunWeight = dayW + aftW;
    if (sunWeight > 0.001) {
      tmpBeamColor.copy(dayBeamCol).lerp(aftBeamCol, aftW / sunWeight);
    }

    const targetAmbInt = dayW * 0.69 + aftW * 0.73 + nightW * 0.425;
    const targetKeyInt = dayW * 1.58 + aftW * 1.45 + nightW * 0.56;
    const targetWinInt = 1.0 + curtainOpenCurrent * (dayW * 6.8 + aftW * 5.2 + nightW * 3.6);
    const targetBeamOp = curtainOpenCurrent * (dayW * 0.14 + aftW * 0.11);
    const targetFloorOp = curtainOpenCurrent * (dayW * 0.15 + aftW * 0.11);

    night += (nightW - night) * lerpRate;
    setNight(night);
    blend3(wallTint, normalWall, eveningWall, festivalWall);
    backWall.material.color.lerp(wallTint, lerpRate);
    ambientLight.color.lerp(tmpAmbColor, lerpRate);
    ambientLight.intensity += (targetAmbInt - ambientLight.intensity) * lerpRate;
    keyLight.color.lerp(tmpKeyColor, lerpRate);
    keyLight.intensity += (targetKeyInt - keyLight.intensity) * lerpRate;
    windowMoonLight.color.lerp(tmpWinColor, lerpRate);
    windowMoonLight.intensity += (targetWinInt - windowMoonLight.intensity) * lerpRate;
    sunbeamUniforms.uColor.value.lerp(tmpBeamColor, lerpRate);
    sunbeamUniforms.uOpacity.value += (targetBeamOp - sunbeamUniforms.uOpacity.value) * lerpRate;
    sunFloorMat.color.lerp(tmpBeamColor, lerpRate);
    sunFloorMat.opacity += (targetFloorOp - sunFloorMat.opacity) * lerpRate;
    sunbeamGroup.visible = sunbeamUniforms.uOpacity.value > 0.004;
    sunFloorPatch.visible = sunFloorMat.opacity > 0.004;
    if (scene.fog instanceof T.FogExp2) {
      scene.fog.color.lerp(tmpFogColor, lerpRate);
    }
    curOuterTop.lerp(tmpOuterTop, lerpRate);
    curOuterBot.lerp(tmpOuterBot, lerpRate);
    if (background) {
      const nextBg = `linear-gradient(180deg, #${curOuterTop.getHexString()} 0%, #${curOuterBot.getHexString()} 100%)`;
      if (nextBg !== lastOuterBgCss) {
        lastOuterBgCss = nextBg;
        background.style.background = nextBg;
      }
    }

    return nightW;
  };
}
