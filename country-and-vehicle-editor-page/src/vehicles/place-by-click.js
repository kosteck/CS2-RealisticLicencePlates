// Finds the spot of the body under a click (FR-014). What it means for the plate is decided in editable-position.js.

const STEEPEST = 0.35;               // how much the body has to face the front or the rear, 1 = fully
const MIDDLE = 0.04;                 // m; a click this near to the middle means the middle

/** First triangle on a ray. @returns {{ point: number[], normal: number[] } | null}  normal: unit length, towards the viewer */
export function firstHit(body, { origin: [ox, oy, oz], direction: [dx, dy, dz] }) {
  let nearest = Infinity, at = -1;
  for (let i = 0; i < body.length; i += 9) {
    const ax = body[i], ay = body[i + 1], az = body[i + 2];
    const ux = body[i + 3] - ax, uy = body[i + 4] - ay, uz = body[i + 5] - az;
    const vx = body[i + 6] - ax, vy = body[i + 7] - ay, vz = body[i + 8] - az;
    const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx;
    const area = ux * px + uy * py + uz * pz;
    if (Math.abs(area) < 1e-12) continue;
    const tx = ox - ax, ty = oy - ay, tz = oz - az;
    const u = (tx * px + ty * py + tz * pz) / area;
    if (u < 0 || u > 1) continue;
    const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux;
    const v = (dx * qx + dy * qy + dz * qz) / area;
    if (v < 0 || u + v > 1) continue;
    const distance = (vx * qx + vy * qy + vz * qz) / area;
    if (distance > 0 && distance < nearest) { nearest = distance; at = i; }
  }
  if (at < 0) return null;
  const [ux, uy, uz, vx, vy, vz] = [3, 4, 5, 6, 7, 8].map(k => body[at + k] - body[at + k % 3]);
  const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const length = Math.hypot(...normal) * (normal[0] * dx + normal[1] * dy + normal[2] * dz > 0 ? -1 : 1);
  return { point: [ox + dx * nearest, oy + dy * nearest, oz + dz * nearest], normal: normal.map(value => value / length) };
}

/**
 * @param {{ origin: number[], direction: number[], side: 'front'|'rear'|null }} ray  side: null in the free view
 * @returns {{ side: 'front'|'rear', x: number, y: number } | { reason: 'besideBody' | 'notFrontOrRear' }}
 */
export function spotOf(body, ray) {
  const hit = firstHit(body, ray);
  if (!hit) return { reason: 'besideBody' };
  const [x, y] = hit.point;
  // In the straight views a click always belongs to the side that is seen; a place that fits badly gets a warning.
  if (!ray.side && Math.abs(hit.normal[2]) < STEEPEST) return { reason: 'notFrontOrRear' };
  return { side: ray.side ?? (hit.normal[2] > 0 ? 'front' : 'rear'), x: Math.abs(x) < MIDDLE ? 0 : x, y };
}
