import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  HARBOR_CONTRACTS,
  HARBOR_DISPATCH,
  harborArrived,
  harborContract,
  harborDistance,
  harborReward,
  harborTimeLimit,
} from '../game/src/harbor-jobs.js';
import { ADAPTIVE_SCALES, AdaptiveQuality } from '../game/src/adaptive-quality.js';

test('the contract rotation wraps in both directions', () => {
  assert.equal(harborContract(0).id, HARBOR_CONTRACTS[0].id);
  assert.equal(harborContract(HARBOR_CONTRACTS.length).id, HARBOR_CONTRACTS[0].id);
  assert.equal(harborContract(-1).id, HARBOR_CONTRACTS[HARBOR_CONTRACTS.length - 1].id);
  const ids = new Set(HARBOR_CONTRACTS.map((contract) => contract.id));
  assert.equal(ids.size, HARBOR_CONTRACTS.length);
});

test('every contract clock is drivable and bounded', () => {
  for (const contract of HARBOR_CONTRACTS) {
    const limit = harborTimeLimit(contract);
    assert.ok(limit >= 60 && limit <= 240, `${contract.id} limit ${limit}`);
    // The clock must cover the straight line at a modest city average.
    assert.ok(limit > harborDistance(contract) / 20, `${contract.id} too tight`);
  }
  // The Foundry run is the longest and pays the most base.
  const byDistance = [...HARBOR_CONTRACTS].sort((a, b) => harborDistance(b) - harborDistance(a));
  assert.equal(byDistance[0].id, 'foundry-steel');
  assert.ok(byDistance[0].base >= Math.max(...HARBOR_CONTRACTS.map((c) => c.base)));
});

test('the payout is base plus capped speed and clean-run bonuses', () => {
  const contract = HARBOR_CONTRACTS[0];
  assert.equal(harborReward(contract, 0, 0.5), contract.base);
  assert.equal(harborReward(contract, 10, 0.5), contract.base + 60);
  assert.equal(harborReward(contract, 10, 0), contract.base + 60 + 250);
  assert.equal(harborReward(contract, 999, 0), contract.base + 600 + 250);
  assert.equal(harborReward(contract, -5, 1), contract.base);
  assert.ok(Number.isInteger(harborReward(contract, 12.9, 0.02)));
});

test('arrival is a ring around the destination, not the dispatch', () => {
  const contract = HARBOR_CONTRACTS[1];
  assert.equal(harborArrived(contract, contract.x, contract.z), true);
  assert.equal(harborArrived(contract, contract.x + 8.9, contract.z), true);
  assert.equal(harborArrived(contract, contract.x + 9.1, contract.z), false);
  assert.equal(harborArrived(contract, HARBOR_DISPATCH.x, HARBOR_DISPATCH.z), false);
});

test('adaptive quality steps down under sustained long frames only', () => {
  const adaptive = new AdaptiveQuality();
  assert.equal(adaptive.scale, 1);
  // A single hitch inside the first decision window changes nothing.
  assert.equal(adaptive.sample(120, 0.12), null);
  let scale = null;
  for (let i = 0; i < 240 && scale === null; i += 1) scale = adaptive.sample(33, 1 / 30);
  assert.equal(scale, ADAPTIVE_SCALES[1]);
  // Cooldown: even terrible frames cannot step again immediately.
  for (let i = 0; i < 30; i += 1) assert.equal(adaptive.sample(50, 1 / 20), null);
});

test('adaptive quality recovers when frames are fast again', () => {
  const adaptive = new AdaptiveQuality();
  adaptive.index = 2;
  adaptive.emaMs = 30;
  let scale = null;
  for (let i = 0; i < 600 && scale === null; i += 1) scale = adaptive.sample(8, 1 / 120);
  assert.equal(scale, ADAPTIVE_SCALES[1]);
});

test('adaptive quality ignores absurd samples and resets clean', () => {
  const adaptive = new AdaptiveQuality();
  assert.equal(adaptive.sample(Number.NaN, 0.016), null);
  assert.equal(adaptive.sample(5000, 5), null);
  assert.equal(adaptive.sample(16, 0), null);
  adaptive.index = 3;
  assert.equal(adaptive.reset(), 1);
  assert.equal(adaptive.scale, 1);
});
