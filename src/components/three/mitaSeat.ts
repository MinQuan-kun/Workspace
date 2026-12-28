import * as T from "three";

// Blend over the mixer so the face, head and greeting still work while seated.
export function createSeatPose(scene: T.Group, small: boolean) {
  const joints: { bone: T.Object3D; base: T.Quaternion }[] = [];
  function joint(name: string) {
    const bone = scene.getObjectByName(name)!;
    joints.push({ bone, base: bone.quaternion.clone() });
    return bone;
  }
  const chest = joint("Chest");
  const hem = scene.getObjectByName("Hem") && joint("Hem");
  const fold = hem && joint("Fold");
  function lapJoint(name: string) {
    const bone = joint(name);
    return { bone, lap: new T.Quaternion().fromArray(bone.userData.lap) };
  }
  const limbs = ["R", "L"].map((side) => ({
    thigh: joint("Thigh" + side),
    knee: joint("Knee" + side),
    foot: joint("Foot" + side),
    arm: ["Arm", "Elbow", "Wrist"].map((name) => lapJoint(name + side)),
  }));
  const target = new T.Quaternion(),
    angles = new T.Euler();
  function bend(bone: T.Object3D, amount: number, x: number, y = 0, z = 0) {
    bone.quaternion.slerp(
      target.setFromEuler(angles.set(x, y, z, "YXZ")),
      amount,
    );
  }
  let applied = false;
  return {
    restore() {
      if (applied)
        for (const { bone, base } of joints) bone.quaternion.copy(base);
      applied = false;
    },
    apply(sit: number, sway: number, wave: number) {
      if (!sit) return;
      for (const { bone, base } of joints) base.copy(bone.quaternion);
      applied = true;
      if (hem && fold) {
        bend(hem, sit, small ? -1.18 : -1.31);
        bend(fold, sit, 1.04);
      }
      // Keep breathing and the wave from carrying the resting hand through the lap.
      const lean = Math.sin(Math.PI * sit);
      bend(chest, sit, 0.08);
      chest.rotateX(0.21 * lean);
      for (const [i, { thigh, knee, foot, arm }] of limbs.entries()) {
        const sign = i ? 1 : -1;
        const swing = sign * sway * (small ? 0.21 : 0.105);
        bend(thigh, sit, -1.46, -sign * 0.055);
        bend(knee, sit, 1.48 + swing);
        bend(foot, sit, 0.24 - swing * 0.35);
        const rest = sit * (i ? 1 : 1 - T.MathUtils.smoothstep(wave, 0.27, 1));
        for (const { bone, lap } of arm) bone.quaternion.slerp(lap, rest);
        // Lift both arms clear of the knees as the torso leans forward.
        arm[0].bone.quaternion.premultiply(
          target.setFromEuler(angles.set(-0.26 * lean, 0, 0)),
        );
      }
    },
  };
}
