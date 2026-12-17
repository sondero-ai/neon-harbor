import test from 'node:test';
import assert from 'node:assert/strict';
import { ROADS_X, ROADS_Z } from '../game/src/config.js';
import {
  LANE_INNER, LANE_OUTER, adjacentOffset, laneAt, laneOnMap, lanePosition, laneYaw, nextRoad,
} from '../game/src/traffic-lanes.js';

test('lane offsets are pinned', () => {
  assert.equal(LANE_INNER, 1.8);
  assert.equal(LANE_OUTER, 5.0);
});

test('left-hand lane positions match the current city', () => {
  assert.deepEqual(lanePosition('x', 27, 1, LANE_INNER, -60), { x: -60, z: 28.8 });
  assert.deepEqual(lanePosition('x', 27, 1, LANE_OUTER, -60), { x: -60, z: 32.0 });
  assert.deepEqual(lanePosition('x', 27, -1, LANE_OUTER, -60), { x: -60, z: 22.0 });
  assert.deepEqual(lanePosition('z', -81, 1, LANE_OUTER, -30), { x: -86.0, z: -30 });
  assert.deepEqual(lanePosition('z', -81, -1, LANE_INNER, -30), { x: -79.2, z: -30 });
});

test('lane yaw keeps the existing directions', () => {
  assert.equal(laneYaw('x', 1), Math.PI / 2);
  assert.equal(laneYaw('x', -1), -Math.PI / 2);
  assert.equal(laneYaw('z', 1), 0);
  assert.equal(laneYaw('z', -1), Math.PI);
});

test('adjacent lanes toggle between the two offsets', () => {
  assert.equal(adjacentOffset(LANE_INNER), LANE_OUTER);
  assert.equal(adjacentOffset(LANE_OUTER), LANE_INNER);
});

test('nextRoad finds the next intersection in the travel direction', () => {
  assert.equal(nextRoad('x', 27, 1, -60, ROADS_X), -27);
  assert.equal(nextRoad('x', 27, -1, -60, ROADS_X), -81);
  assert.equal(nextRoad('z', -81, 1, -30, ROADS_Z), -27);
  assert.equal(nextRoad('z', -81, -1, -30, ROADS_Z), -81);
});

test('laneAt builds the lane object', () => {
  assert.deepEqual(laneAt('x', 27, 1, LANE_OUTER), { axis: 'x', line: 27, direction: 1, offset: 5 });
});

test('edge lanes that overhang the world bounds are off the map', () => {
  assert.equal(laneOnMap('x', 243, 1, LANE_OUTER), false);
  assert.equal(laneOnMap('x', -243, -1, LANE_OUTER), false);
  assert.equal(laneOnMap('z', 351, -1, LANE_OUTER), false);
  assert.equal(laneOnMap('x', 243, 1, LANE_INNER), true);
  assert.equal(laneOnMap('x', -243, -1, LANE_INNER), true);
  assert.equal(laneOnMap('z', 351, -1, LANE_INNER), true);
  assert.equal(laneOnMap('z', -135, 1, LANE_OUTER), true);
  assert.equal(laneOnMap('x', 27, 1, LANE_OUTER), true);
});
