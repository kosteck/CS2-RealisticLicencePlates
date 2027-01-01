// Finding plates on made-up models: the expected places follow from how the models are built.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPlates } from '../src/vehicle-models/plate-finder.js';
import { box } from './make-vehicle-package.js';

const part = (...bodies) => {
  const points = [], triangles = [];
  for (const body of bodies) {
    triangles.push(...body.triangles.map(corner => corner + points.length));
    points.push(...body.points);
  }
  return { points: Float64Array.from(points.flat()), triangles: Uint32Array.from(triangles) };
};
const BODY = box([-0.9, 0.2, -2], [0.9, 1.5, 2]);
/** A flat plate of its own; lean: how much further back the top edge lies. */
const plate = ({ x = 0, y, z, width = 0.52, height = 0.114, lean = 0, isTurned = false }) => ({
  points: [[x - width / 2, y - height / 2, z], [x + width / 2, y - height / 2, z], [x + width / 2, y + height / 2, z - lean], [x - width / 2, y + height / 2, z - lean]],
  triangles: isTurned ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3],
});

test('plates that are islands: place, size and tilt, whichever way they are wound', () => {
  for (const isTurned of [false, true]) {
    const { front, rear } = findPlates([part(BODY, plate({ y: 0.45, z: 2.01, isTurned }), plate({ x: 0.05, y: 0.9, z: -2.02, lean: -0.0114, isTurned }))]);
    assert.deepEqual([front.position, front.width, front.height, front.tilt, front.triangles], [[0, 0.45, 2.01], 0.52, 0.114, 0, 2]);
    assert.deepEqual([rear.position, rear.width, rear.height, rear.tilt], [[0.05, 0.9, -2.014], 0.52, 0.115, 5.7]);
  }
});

test('a plate modelled as a box: the outer face counts', () => {
  assert.equal(findPlates([part(BODY, box([-0.26, 0.393, 2], [0.26, 0.507, 2.03]))]).front.position[2], 2.03);
});

test('a plate that is part of the body: connected triangles in one plane', () => {
  // A field in the middle of a front; the parts beside it lean, so they are other planes.
  const field = plate({ y: 0.5, z: 2 });
  const points = [...field.points, [-0.8, 0.443, 1.6], [0.8, 0.443, 1.6], [0.8, 0.557, 1.6], [-0.8, 0.557, 1.6], [-0.8, 0.3, -2], [0.8, 0.3, -2]];
  const { front } = findPlates([part({ points, triangles: [...field.triangles, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2, 4, 8, 9] })]);
  assert.deepEqual([front.position, front.width, front.height], [[0, 0.5, 2], 0.52, 0.114]);
});

test('of several places the one closest to the shape of a plate; what is too large, too high or beside the middle is none', () => {
  const found = findPlates([part(BODY, plate({ y: 0.45, z: 2.01, width: 0.3 }), plate({ y: 0.8, z: 2.01 }))]);
  assert.equal(found.front.position[1], 0.8);
  assert.deepEqual(findPlates([part(BODY, plate({ y: 0.8, z: 2.01, width: 0.7 }), plate({ y: 1.7, z: 2.01 }), plate({ x: 0.3, y: 0.8, z: 2.01 }))]), {});
  assert.deepEqual(findPlates([]), {});
});
