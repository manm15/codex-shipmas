import { MathUtils } from "three";

/** Sample normalized time from launch to the result pose. Angles are XYZ Euler radians. */
export function sampleFlight(progress: number, steer: number, reducedMotion: boolean) {
  const ease = (from: number, to: number) => MathUtils.smoothstep(progress, from, to);
  const settle = ease(0, 1);
  if (reducedMotion) {
    return { x: 0, y: 5 * settle, z: 0, yaw: .26 * settle, roll: 0, pitch: 0, intensity: 0 };
  }

  // Offset each turn in depth from the lateral turn so the sleigh carries
  // through the bend. The low pass stays in front of the village lanterns.
  const intensity = ease(.07, .3) * (1 - ease(.7, 1));
  const lean = MathUtils.clamp(steer, -1, 1) * intensity;
  const x = -2 * (ease(.12, .31) - ease(.31, .68))
    + 5.6 * (ease(.31, .68) - ease(.68, .94)) + lean * .95;
  const z = 3.9 * (ease(0, .29) - ease(.29, .64))
    - 5.7 * (ease(.29, .64) - ease(.64, .98));

  // Pop up, dip towards the snow, then clear the firs before crossing the roofs.
  const y = 3.25 * ease(0, .21) - ease(.21, .31)
    + 5.5 * ease(.31, .54) - 2.75 * ease(.72, 1);

  // Lead the path with the bank, unwinding as the gift comes forward.
  const takeoff = ease(0, .12) - ease(.12, .28);
  const turn = ease(.17, .32) - ease(.32, .48);
  const climb = ease(.33, .52) - ease(.52, .66);
  const home = ease(.54, .71) - ease(.71, .95);
  return {
    x, y, z,
    yaw: .26 * settle - .31 * takeoff + .39 * turn + .28 * climb - .42 * home + .14 * lean,
    roll: .16 * takeoff - .18 * turn + .18 * climb + .13 * home - .1 * lean,
    pitch: -.08 * takeoff + .065 * turn - .1 * climb + .06 * home,
    intensity,
  };
}
