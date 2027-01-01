// Measuring on simple shapes, where the right answer is known without the code (research R5).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodyOf, checkPlace, measurePlace } from '../src/vehicle-models/plate-measuring.js';
import { box } from './make-vehicle-package.js';

const degrees = angle => angle * Math.PI / 180;
const bodyFrom = (...boxes) => bodyOf(boxes.map(({ points, triangles }) => ({ points: points.flat(), triangles })));
const car = box([-1, 0, -2], [1, 1.5, 2]);
/** A box whose front leans back by this angle from y = 0 on. */
const leaning = angle => { const shape = box([-1, 0, -2], [1, 1.5, 2]); return { ...shape, points: shape.points.map(([x, y, z]) => [x, y, z > 0 ? z - y * Math.tan(degrees(angle)) : z]) }; };
const warnings = (body, place) => checkPlace(body, place).map(({ warning }) => warning);

test('a flat wall: at its depth, upright, front and rear, every kind', () => {
  for (const kind of ['standard', 'narrow', 'motorcycle']) {
    assert.deepEqual(measurePlace(bodyFrom(car), { side: 'front', kind, x: 0, y: 0.5 }), { x: 0, y: 0.5, z: 2, tilt: 0, turn: 0, gap: 0 });
    assert.deepEqual(measurePlace(bodyFrom(car), { side: 'rear', kind, x: 0.2, y: 0.5 }), { x: 0.2, y: 0.5, z: -2, tilt: 0, turn: 0, gap: 0 });
  }
});

test('a slope: the plate takes its tilt', () => {
  for (const angle of [10, 22.5, -8]) {
    const found = measurePlace(bodyFrom(leaning(angle)), { side: 'front', kind: 'standard', x: 0, y: 0.5 });
    assert.equal(found.tilt, angle);
    assert.ok(Math.abs(found.z - (2 - 0.5 * Math.tan(degrees(angle)))) <= 0.0005 && found.gap < 1e-9);
  }
});

test('a fixed tilt is kept, and the plate does not enter the body', () => {
  const found = measurePlace(bodyFrom(car), { side: 'front', kind: 'standard', x: 0, y: 0.5, tilt: 10 });
  assert.equal(found.tilt, 10);
  assert.ok(Math.abs(found.z - (2 + 0.057 * Math.tan(degrees(10)))) <= 0.0005);
});

test('a deep hole does not pull the tilt', () => {
  // A bar above and below a hole that is 0.5 m deep.
  const body = bodyFrom(box([-1, 0, -2], [1, 1.5, 1.5]), box([-1, 0.3, 1.5], [1, 0.47, 2]), box([-1, 0.53, 1.5], [1, 0.7, 2]));
  const { z, tilt } = measurePlace(body, { side: 'front', kind: 'standard', x: 0, y: 0.5 });
  assert.deepEqual([z, tilt], [2, 0]);
});

test('tilts that fit equally well: the one closest to upright', () => {
  // Only a line touches the plate, all else is a deep hole: many tilts give the same cost.
  const body = bodyFrom(box([-1, 0, -2], [1, 1.5, 1.5]), box([-1, 0.4999, 1.5], [1, 0.5001, 2]));
  assert.equal(measurePlace(body, { side: 'front', kind: 'standard', x: 0, y: 0.5 }).tilt, 0);
});

test('a plate turned sideways lies on a side that is turned as much', () => {
  // A box turned by 18 degrees to the right of the vehicle: its front looks there.
  const [s, c] = [Math.sin(degrees(18)), Math.cos(degrees(18))];
  const shape = { ...car, points: car.points.map(([x, y, z]) => [x * c + z * s, y, z * c - x * s]) };
  const middle = [2 * s, 2 * c];
  const { x, z, tilt, turn, gap } = measurePlace(bodyFrom(shape), { side: 'front', kind: 'narrow', x: middle[0], y: 0.5, turn: 18 });
  assert.ok(Math.abs(x - middle[0]) < 0.001 && Math.abs(z - middle[1]) < 0.001 && gap < 1e-6, `${x} ${z} ${gap}`);
  assert.deepEqual([tilt, turn], [0, 18]);
  assert.deepEqual(warnings(bodyFrom(shape), { side: 'front', kind: 'narrow', x, y: 0.5, z, tilt, turn }), []);
  // Unturned it would stand off or enter the body.
  assert.ok(measurePlace(bodyFrom(shape), { side: 'front', kind: 'narrow', x: middle[0], y: 0.5 }).gap > 0.02);
});

test('no body: null, not an error', () => {
  assert.equal(measurePlace(bodyFrom(car), { side: 'front', kind: 'standard', x: 0, y: 3 }), null);
  assert.equal(measurePlace(bodyFrom(car), { side: 'front', kind: 'standard', x: 5, y: 0.5, turn: 10 }), null);
  assert.equal(measurePlace(bodyOf([]), { side: 'rear', kind: 'standard', x: 0, y: 0.5 }), null);
});

test('warnings', () => {
  const place = { side: 'front', kind: 'standard', x: 0, y: 0.5, z: 2, tilt: 0 };
  assert.deepEqual(warnings(bodyFrom(car), place), []);
  assert.deepEqual(warnings(bodyFrom(car), { ...place, z: 1.998 }), []);
  assert.deepEqual(checkPlace(bodyFrom(car), { ...place, z: 1.98 }).map(w => [w.warning, Math.round(w.millimetres), w.share]), [['covered', 20, 1]]);
  assert.deepEqual(warnings(bodyFrom(car), { ...place, z: 2.05 }), ['poorFit']);
  assert.deepEqual(warnings(bodyFrom(leaning(28)), { ...place, z: 2 - 0.5 * Math.tan(degrees(28)), tilt: 28 }), ['poorFit']);
  assert.deepEqual(warnings(bodyFrom(car), { ...place, y: 1.48 }), ['noBody']);
  assert.deepEqual(warnings(bodyFrom(car), { ...place, x: 0.8 }), ['noBody', 'tooWide']);
  assert.deepEqual(warnings(bodyFrom(car), { ...place, side: 'rear', z: -2 }), []);
  assert.deepEqual(warnings(bodyFrom(car), { ...place, y: 5 }), ['noBody']);
});
