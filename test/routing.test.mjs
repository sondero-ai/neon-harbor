import test from 'node:test';
import assert from 'node:assert/strict';
import { ROADS_X, ROADS_Z } from '../game/src/config.js';
import { LANE_INNER, LANE_OUTER, laneAt, laneOnMap } from '../game/src/traffic-lanes.js';
import {
  buildTurnPolyline, chooseManeuver, turnEntryPoint, turnExitPoint,
} from '../game/src/traffic-routing.js';

const straight = () => 0.1;
const near = () => 0.7;
const far = () => 0.95;

test('a low roll goes straight', () => {
  const lane = laneAt('x', 27, 1, LANE_OUTER);
  assert.equal(chooseManeuver(straight, lane, -60, -27).kind, 'straight');
});

test('a near turn changes to the left-hand cross lane', () => {
  const lane = laneAt('x', 27, 1, LANE_OUTER);
  const maneuver = chooseManeuver(near, lane, -60, -27);
  assert.equal(maneuver.kind, 'near');
  assert.equal(maneuver.target.axis, 'z');
  assert.equal(maneuver.target.direction, 1);
});

test('a far turn changes to the right-hand cross lane', () => {
  const lane = laneAt('x', 27, 1, LANE_OUTER);
  const maneuver = chooseManeuver(far, lane, -60, -27);
  assert.equal(maneuver.kind, 'far');
  assert.equal(maneuver.target.axis, 'z');
  assert.equal(maneuver.target.direction, -1);
});

test('no maneuver ever sends a car off the grid', () => {
  for (const axis of ['x', 'z']) {
    for (const line of axis === 'x' ? ROADS_Z : ROADS_X) {
      for (const direction of [-1, 1]) {
        for (const offset of [LANE_INNER, LANE_OUTER]) {
          for (const crossLine of axis === 'x' ? ROADS_X : ROADS_Z) {
            const lane = laneAt(axis, line, direction, offset);
            const maneuver = chooseManeuver(far, lane, crossLine - direction * 15, crossLine);
            if (maneuver.kind === 'straight') continue;
            const target = maneuver.target;
            assert.equal(target.axis, axis === 'x' ? 'z' : 'x');
            assert.ok((target.axis === 'x' ? ROADS_Z : ROADS_X).includes(target.line));
          }
        }
      }
    }
  }
});

test('a turn polyline starts and ends on the two lanes', () => {
  const from = laneAt('x', 27, 1, LANE_OUTER);
  const to = laneAt('z', -27, 1, LANE_OUTER);
  assert.deepEqual(turnEntryPoint(from, -27), { x: -39.4, z: 32 });
  assert.deepEqual(turnExitPoint(from, to), { x: -32, z: 39.4 });
  const path = buildTurnPolyline(from, to, -27);
  assert.ok(path.length > 10);
  assert.deepEqual(path[0], { x: -39.4, z: 32 });
  assert.deepEqual(path[path.length - 1], { x: -32, z: 39.4 });
});

test('the turn polyline stays in the intersection quadrant', () => {
  const from = laneAt('z', -81, 1, LANE_OUTER);
  const to = laneAt('x', -27, -1, LANE_OUTER);
  const path = buildTurnPolyline(from, to, -27);
  for (const point of path) {
    assert.ok(point.x >= -94.5 && point.x <= -84.5, `x ${point.x}`);
    assert.ok(point.z >= -40.5 && point.z <= -30.5, `z ${point.z}`);
  }
});

test('the last intersection forces a turn instead of leaving the grid', () => {
  // At the last cross road eastbound, a straight roll has nowhere to go.
  const lane = laneAt('x', 27, 1, LANE_OUTER);
  const maneuver = chooseManeuver(straight, lane, 320, 351);
  assert.notEqual(maneuver.kind, 'straight');
  assert.equal(maneuver.target.axis, 'z');
  assert.equal(maneuver.target.line, 351);
});

test('no maneuver ever targets a lane that overhangs the map edge', () => {
  for (const axis of ['x', 'z']) {
    for (const line of axis === 'x' ? ROADS_Z : ROADS_X) {
      for (const direction of [-1, 1]) {
        for (const offset of [LANE_INNER, LANE_OUTER]) {
          for (const crossLine of axis === 'x' ? ROADS_X : ROADS_Z) {
            const candidate = laneAt(axis, line, direction, offset);
            for (const roll of [straight, near, far]) {
              const m = chooseManeuver(roll, candidate, crossLine - direction * 15, crossLine);
              if (m.kind === 'straight') continue;
              assert.ok(laneOnMap(m.target.axis, m.target.line, m.target.direction, m.target.offset),
                JSON.stringify({ lane: candidate, target: m.target }));
            }
          }
        }
      }
    }
  }
});
