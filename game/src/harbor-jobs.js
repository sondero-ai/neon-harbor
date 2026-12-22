// Pure Harbor Works contract math: the rotating freight jobs that start at
// the container terminal on the south beach. No THREE, no DOM, no RNG, so the
// table, the clock and the payout can be unit-tested in plain Node exactly
// like fuel.js and loot.js. activities.js owns the live state machine; this
// file only decides what a contract is worth and how long it may take.

/** The dispatch ring inside the terminal yard, beside the office shed. */
export const HARBOR_DISPATCH = { x: -166, z: 214 };

/**
 * Four rotating contracts. Destinations are existing drivable landmarks, so a
 * delivery always ends somewhere the player already knows: the Foundry gate,
 * the Motor Row chop bay, the Solano Mall lot and the Solano Fuel forecourt.
 * `base` is the guaranteed pay; speed and a clean vehicle add bonuses.
 */
export const HARBOR_CONTRACTS = [
  {
    id: 'foundry-steel',
    cargo: 'FOUNDRY STEEL',
    destination: 'FOUNDRY GATE',
    x: 324,
    z: 216,
    base: 1400,
  },
  {
    id: 'motor-parts',
    cargo: 'MOTOR PARTS',
    destination: 'MOTOR ROW BAY',
    x: 162,
    z: 18.2,
    base: 1100,
  },
  {
    id: 'mall-freight',
    cargo: 'MALL FREIGHT',
    destination: 'SOLANO MALL LOT',
    x: 54,
    z: -8,
    base: 950,
  },
  {
    id: 'fuel-drums',
    cargo: 'FUEL DRUMS',
    destination: 'SOLANO FUEL',
    x: -108,
    z: 0,
    base: 800,
  },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** The contract for a rotation index; wraps and tolerates any integer. */
export function harborContract(index) {
  const count = HARBOR_CONTRACTS.length;
  const wrapped = ((Math.round(index) % count) + count) % count;
  return HARBOR_CONTRACTS[wrapped];
}

/** Straight-line metres from the dispatch ring to a contract destination. */
export function harborDistance(contract) {
  return Math.hypot(contract.x - HARBOR_DISPATCH.x, contract.z - HARBOR_DISPATCH.z);
}

/**
 * Seconds on the clock for a contract. The yard exit and the city grid make
 * the driven route roughly 1.25x the straight line; at a brisk 17 m/s average
 * plus a flat 35 s to leave the yard and dock, every contract is comfortable
 * in a clean run and tight after a crash or a wrong turn. Clamped so a future
 * short hop never gets an impossible clock and a long one never gets a nap.
 */
export function harborTimeLimit(contract) {
  return Math.round(clamp(35 + (harborDistance(contract) * 1.25) / 17, 60, 240));
}

/**
 * Payout for a delivered contract: the base, a speed bonus of $6 per whole
 * second left on the clock (capped at $600), and a $250 clean-run bonus when
 * the delivery vehicle lost at most 5% bodywork on the way. Always a whole
 * dollar amount, never below the base.
 */
export function harborReward(contract, secondsLeft, conditionLost = 0) {
  const speedBonus = Math.min(600, Math.max(0, Math.floor(secondsLeft)) * 6);
  const cleanBonus = conditionLost <= 0.05 ? 250 : 0;
  return contract.base + speedBonus + cleanBonus;
}

/** True when a point is inside the delivery ring of a contract. */
export function harborArrived(contract, x, z, radius = 9) {
  return Math.hypot(x - contract.x, z - contract.z) <= radius;
}
