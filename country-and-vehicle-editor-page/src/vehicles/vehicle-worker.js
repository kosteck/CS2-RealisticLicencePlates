// Reads a model in the background, so that a heavy one does not stop the page.

import { bodyOf } from '../vehicle-models/plate-measuring.js';
import { readVehicleModel } from '../vehicle-models/vehicle-model.js';
import { PackageWithDependencies, UnreadableVehicle } from '../vehicle-models/vehicle-package.js';
import { readBaseColour } from '../vehicle-models/vehicle-texture.js';

/** What the 3D view needs, in the numbers of the graphics card, and the body in full precision for measuring. */
export async function readForView({ file, prefab, others }) {
  const source = await PackageWithDependencies.open(file, async id => others.get(id) ?? null);
  const { parts, gameModels } = await readVehicleModel(source, prefab);
  const textures = new Map(), notes = [];
  for (const { surface, uv } of parts) {
    if (!surface || !uv || textures.has(surface)) continue;
    const { texture, note } = await readBaseColour(source, surface);
    textures.set(surface, texture);
    if (note) notes.push(note);
  }
  const least = [Infinity, Infinity, Infinity], most = [-Infinity, -Infinity, -Infinity];
  for (const { points } of parts) for (let i = 0; i < points.length; i++) {
    least[i % 3] = Math.min(least[i % 3], points[i]);
    most[i % 3] = Math.max(most[i % 3], points[i]);
  }
  return {
    parts: parts.map(({ points, triangles, uv, surface }) => ({ points: new Float32Array(points), triangles, uv: uv && new Float32Array(uv), surface: textures.get(surface) ? surface : null })),
    body: bodyOf(parts), textures: new Map([...textures].filter(([, texture]) => texture)), notes, least, most, gameModels, missingMods: source.missingMods,
  };
}

if (typeof WorkerGlobalScope !== 'undefined') self.onmessage = async ({ data: { id, input } }) => {
  try {
    const model = await readForView(input);
    const buffers = [model.body, ...model.parts.flatMap(({ points, triangles, uv }) => [points, triangles, uv]), ...[...model.textures.values()].flatMap(({ blocks }) => blocks)];
    self.postMessage({ id, model }, [...new Set(buffers.filter(one => one).map(({ buffer }) => buffer))]);
  } catch (e) {
    self.postMessage({ id, reason: e.message, isExpected: e instanceof UnreadableVehicle || e instanceof DOMException });
  }
};
