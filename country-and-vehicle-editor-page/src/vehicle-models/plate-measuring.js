// Measures where a plate lies on the body of a vehicle, and checks a place against the body (research R5).
// Also used by tools/cs2-vehicle-plate-detector.
// Metres and degrees; x to the right of the vehicle, y up, z to the front. Tilt: + looks up. Turn: + to the vehicle's right.

export const PLATE_SIZES = { standard: [0.520, 0.114], narrow: [0.305, 0.114], motorcycle: [0.190, 0.150] };
export const SIDES = { front: 1, rear: -1 };

const GAP_LIMIT = 0.03;              // m; deeper places are holes such as grilles and must not pull the tilt
const TIE = 1e-9;                    // m; tilts that fit equally well: the one closest to upright counts
const [COLUMNS, ROWS] = [27, 13];
const [CHECK_COLUMNS, CHECK_ROWS, CHECK_INSET] = [21, 9, 0.005];     // the frame around a place may touch the plate

const COVERED = 0.003;               // m; the body may stick out this far (the mod draws plates 6 mm in front)
const NO_BODY = 0.02;                // share of the plate
const [LOOSE, STEEP] = [0.02, 25];   // m, degrees

const IN_FRONT = 0.006;              // m; the mod draws plates this far in front of their place
const [STRIP_STEP, STRIP_COLUMNS, STRIP_SHARE] = [0.001, 151, 0.02];  // m; points across; share of a row that may be hidden

const radians = degrees => degrees * Math.PI / 180;
const rounded = (value, digits) => Number(value.toFixed(digits)) + 0;    // + 0: no -0

/** All triangles of a vehicle in one list, nine numbers each. parts: from readVehicleModel. */
export function bodyOf(parts) {
  const body = new Float64Array(parts.reduce((sum, { triangles }) => sum + triangles.length * 3, 0));
  let at = 0;
  for (const { points, triangles } of parts) for (const corner of triangles) {
    body[at++] = points[corner * 3];
    body[at++] = points[corner * 3 + 1];
    body[at++] = points[corner * 3 + 2];
  }
  return body;
}

/** The triangles that can lie behind a rectangle, as seen along the vehicle. */
function near(body, left, right, bottom, top) {
  const found = [];
  for (let i = 0; i < body.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [body[i], body[i + 1], body[i + 2], body[i + 3], body[i + 4], body[i + 5], body[i + 6], body[i + 7], body[i + 8]];
    if (Math.min(ax, bx, cx) > right || Math.max(ax, bx, cx) < left || Math.min(ay, by, cy) > top || Math.max(ay, by, cy) < bottom) continue;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) > 1e-9) found.push({ ax, ay, az, bx: bx - ax, by: by - ay, bz: bz - az, cx: cx - ax, cy: cy - ay, cz: cz - az, area });
  }
  return found;
}

/** Outermost body point along z at x, y, measured outwards; null if there is none. */
function surface(triangles, x, y, out) {
  let most = -Infinity;
  for (const t of triangles) {
    const v = ((x - t.ax) * t.cy - t.cx * (y - t.ay)) / t.area;
    if (v < -1e-6) continue;
    const w = (t.bx * (y - t.ay) - (x - t.ax) * t.by) / t.area;
    if (w < -1e-6 || v + w > 1 + 1e-6) continue;
    most = Math.max(most, out * (t.az + v * t.bz + w * t.cz));
  }
  return most === -Infinity ? null : most;
}

const steps = (from, to, count) => Array.from({ length: count }, (_, i) => from + (to - from) * i / (count - 1));

/** The body turned about the vertical line through x, z, so that a plate turned by this angle looks straight ahead or back. */
function turned(body, x, z, turn, out) {
  const [s, c] = [out * Math.sin(radians(turn)), Math.cos(radians(turn))];
  const result = new Float64Array(body.length);
  for (let i = 0; i < body.length; i += 3) {
    const [dx, dz] = [body[i] - x, body[i + 2] - z];
    result[i] = x + dx * c - dz * s;
    result[i + 1] = body[i + 1];
    result[i + 2] = z + dx * s + dz * c;
  }
  return result;
}

/** The plate gets the tilt at which it lies closest to the body without entering it, unless one is given. */
function measureStraight(body, x, y, kind, out, fixedTilt) {
  const [width, tall] = PLATE_SIZES[kind];
  const triangles = near(body, x - width / 2, x + width / 2, y - tall / 2, y + tall / 2);
  const points = [];
  for (const dy of steps(-tall / 2, tall / 2, ROWS)) for (const dx of steps(-width / 2, width / 2, COLUMNS)) {
    const z = surface(triangles, x + dx, y + dy, out);
    if (z !== null) points.push([dy, z]);
  }
  if (points.length === 0) return null;
  const tilts = fixedTilt === undefined ? steps(-30, 30, 121) : [fixedTilt];
  const found = tilts.map(tilt => {
    const slope = -Math.tan(radians(tilt));         // facing up: the top edge lies further back
    let depth = -Infinity;
    for (const [dy, z] of points) depth = Math.max(depth, z - slope * dy);
    let cost = 0, gap = 0;
    for (const [dy, z] of points) {
      const one = depth + slope * dy - z;
      cost += Math.min(one, GAP_LIMIT);
      gap += one;
    }
    return { tilt, depth, cost: cost / points.length, gap: gap / points.length };
  });
  const least = Math.min(...found.map(({ cost }) => cost));
  const { tilt, depth, gap } = found.filter(({ cost }) => cost - least < TIE).reduce((best, one) => Math.abs(one.tilt) < Math.abs(best.tilt) ? one : best);
  return { depth, tilt, gap };
}

/**
 * Depth and tilt of a plate at a spot of the body.
 * @param {Float64Array} body  from bodyOf
 * @param {{ side: 'front'|'rear', kind: string, x: number, y: number, tilt?: number, turn?: number }} wanted  tilt: only if it is fixed
 * @returns {{ x: number, y: number, z: number, tilt: number, turn: number, gap: number } | null}  gap: mean distance to the body; null
 *   if there is no body. The centre of a turned plate moves along the way the plate looks, so x may change a little.
 */
export function measurePlace(body, { side, kind, x, y, tilt, turn = 0 }) {
  const out = SIDES[side];
  if (!turn) {
    const found = measureStraight(body, x, y, kind, out, tilt);
    return found && { x: rounded(x, 3), y: rounded(y, 3), z: rounded(out * found.depth, 3), tilt: found.tilt + 0, turn: 0, gap: found.gap };
  }
  const depth = surface(near(body, x, x, y, y), x, y, out);
  if (depth === null) return null;
  const start = out * depth;
  const found = measureStraight(turned(body, x, start, turn, out), x, y, kind, out, tilt);
  if (!found) return null;
  const [s, c] = [out * Math.sin(radians(turn)), Math.cos(radians(turn))];
  const further = rounded(out * found.depth, 3) - start;
  return { x: rounded(x + further * s, 3), y: rounded(y, 3), z: rounded(start + further * c, 3), tilt: found.tilt + 0, turn, gap: found.gap };
}

/**
 * Advice about a place, never a verdict (data-model.md, Warnings).
 * @param {{ side: string, kind: string, x: number, y: number, z: number, tilt: number, turn?: number }} place
 * @param {number[]} [size]  width and height of the plate in metres, if it is not the usual one of its kind
 * @returns {({ warning: 'covered', millimetres: number, share: number } | { warning: 'noBody', share: number } |
 *   { warning: 'poorFit', millimetres: number, tilt: number } | { warning: 'tooWide' })[]}
 */
export function checkPlace(body, { side, kind, x, y, z, tilt, turn = 0 }, size = PLATE_SIZES[kind]) {
  const out = SIDES[side];
  const [width, tall] = size;
  const [halfWidth, halfTall] = [width / 2 - CHECK_INSET, tall / 2 - CHECK_INSET];
  const seen = turn ? turned(body, x, z, turn, out) : body;
  const triangles = near(seen, x - halfWidth, x + halfWidth, y - halfTall, y + halfTall);
  const slope = -Math.tan(radians(tilt));
  const over = steps(-halfTall, halfTall, CHECK_ROWS).flatMap(dy => steps(-halfWidth, halfWidth, CHECK_COLUMNS).map(dx => {
    const depth = surface(triangles, x + dx, y + dy, out);
    return depth === null ? null : depth - (out * z + slope * dy);
  }));
  const onBody = over.filter(value => value !== null);
  const warnings = [];
  const free = 1 - onBody.length / over.length;
  if (free > NO_BODY) warnings.push({ warning: 'noBody', share: free });
  const covered = Math.max(...onBody);
  if (covered > COVERED) warnings.push({ warning: 'covered', millimetres: covered * 1000, share: onBody.filter(value => value > COVERED).length / over.length });
  const gap = onBody.reduce((sum, value) => sum - value, 0) / onBody.length;
  if (gap > LOOSE || Math.abs(tilt) > STEEP) warnings.push({ warning: 'poorFit', millimetres: gap * 1000, tilt });

  const reach = width / 2 * Math.cos(radians(turn));
  let [left, right] = [Infinity, -Infinity];
  for (let i = 0; i < body.length; i += 3) { left = Math.min(left, body[i]); right = Math.max(right, body[i]); }
  if (x - reach < left || x + reach > right) warnings.push({ warning: 'tooWide' });
  return warnings;
}

/**
 * How much of a plate the body hides at its edges, looked at much closer than in checkPlace: the plate stands where the mod draws it.
 * A hidden row counts for the edge it is closer to, and everything between it and that edge counts as hidden too.
 * @param {{ side: string, kind: string, x: number, y: number, z: number, tilt: number, turn?: number }} place
 * @param {number[]} [size]  width and height of the plate in metres
 * @returns {{ top: number, bottom: number }}  millimetres on the plate
 */
export function hiddenStrips(body, { side, kind, x, y, z, tilt, turn = 0 }, [width, tall] = PLATE_SIZES[kind]) {
  const out = SIDES[side], [s, c] = [Math.sin(radians(tilt)), Math.cos(radians(tilt))];
  const rows = Math.ceil(tall / STRIP_STEP - 1e-9) + 1;
  const middle = y + IN_FRONT * s, left = x - width / 2, lower = middle - tall / 2 * c;
  const [stepX, stepY] = [width / (STRIP_COLUMNS - 1), tall * c / (rows - 1)];
  const hidden = new Uint8Array(rows * STRIP_COLUMNS);
  const seen = turn ? turned(body, x, z, turn, out) : body;
  // Triangle by triangle: point by point would take far too long with so many points.
  for (const t of near(seen, left, left + width, lower, lower + tall * c)) {
    const [xs, ys] = [[t.ax, t.ax + t.bx, t.ax + t.cx], [t.ay, t.ay + t.by, t.ay + t.cy]];
    const first = (values, from, step) => Math.max(0, Math.floor((Math.min(...values) - from) / step));
    const last = (values, from, step, count) => Math.min(count - 1, Math.ceil((Math.max(...values) - from) / step));
    for (let row = first(ys, lower, stepY); row <= last(ys, lower, stepY, rows); row++) {
      const py = lower + row * stepY, plate = out * z + IN_FRONT * c - (py - middle) * s / c;
      for (let column = first(xs, left, stepX); column <= last(xs, left, stepX, STRIP_COLUMNS); column++) {
        const depth = surface([t], left + column * stepX, py, out);
        if (depth !== null && depth > plate + 1e-9) hidden[row * STRIP_COLUMNS + column] = 1;
      }
    }
  }
  const strips = { top: 0, bottom: 0 };
  for (let row = 0; row < rows; row++) {
    const share = hidden.subarray(row * STRIP_COLUMNS, (row + 1) * STRIP_COLUMNS).reduce((sum, one) => sum + one, 0) / STRIP_COLUMNS;
    if (share <= STRIP_SHARE) continue;
    const fromBottom = row / (rows - 1) * tall * 1000, fromTop = tall * 1000 - fromBottom;
    // At least one step: a row at the very edge is hidden as well.
    if (fromTop < fromBottom) strips.top = Math.max(strips.top, fromTop, STRIP_STEP * 1000);
    else strips.bottom = Math.max(strips.bottom, fromBottom, STRIP_STEP * 1000);
  }
  return strips;
}
