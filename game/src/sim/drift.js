// Drifting: hold the drift key in a turn to lock the slide, steer to tighten or widen it, and let go
// to cash the sparks in. Each tier of DRIFT_TIERS pays a longer boost.
import { DRIFT_TIERS, DRIVE } from '../config.js';

export function driftTier(kart) {
  let tier = 0;
  for (const step of DRIFT_TIERS) if (kart.driftCharge >= step.charge) tier += 1;
  return tier;
}

export function cancelDrift(kart) {
  kart.drift = 0;
  kart.driftCharge = 0;
}

export function giveBoost(kart, seconds) {
  kart.boost = Math.max(kart.boost, seconds);
}

/** Start, charge or release the slide. Returns the tier paid out on release, else 0. */
export function updateDrift(kart, input, dt) {
  if (kart.drift === 0) {
    if (input.drift && !kart.driftHeld && Math.abs(input.steer) > 0.25 && kart.speed > DRIVE.driftMinSpeed && !kart.airborne) {
      kart.drift = Math.sign(input.steer);
      kart.hop = 0.22;
    }
    // A key held through the straight arms the slide as soon as the kart turns in.
    kart.driftHeld = input.drift && Math.abs(input.steer) > 0.25 && kart.drift === 0;
    return 0;
  }
  if (kart.speed < DRIVE.driftMinSpeed * 0.8) {
    cancelDrift(kart);
    return 0;
  }
  if (input.drift) {
    kart.driftCharge += dt * (0.8 + 0.35 * Math.max(0, input.steer * kart.drift));
    return 0;
  }
  const tier = driftTier(kart);
  if (tier > 0) giveBoost(kart, DRIFT_TIERS[tier - 1].boost);
  cancelDrift(kart);
  return tier;
}

/** Turn rate while sliding: always toward the slide, wider or tighter with the wheel. */
export function driftTurnRate(kart, steer) {
  return kart.drift * DRIVE.driftTurn + steer * DRIVE.driftSteer;
}
