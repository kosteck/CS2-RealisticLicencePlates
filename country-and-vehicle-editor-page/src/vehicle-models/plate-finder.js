// Finds the flat plate areas at the front and rear of a model, for the project's own work. The page does not use it: it places
// nothing by itself (FR-018). Used by tools/cs2-vehicle-plate-detector.
// Results are candidates: check them by eye. Metres; x to the right of the vehicle, y up, z to the front.

const ASPECT = 4.6;                  // width / height of a European plate
const [LEAST_WIDTH, MOST_WIDTH, LEAST_HEIGHT, MOST_HEIGHT] = [0.26, 0.62, 0.07, 0.26];
const MOST_BESIDE = 0.12;            // m from the middle of the vehicle
const LEAST_FILLED = 0.8;            // share of the rectangle that is covered by triangles
const MOST_TRIANGLES = 60;           // of a plate that is an island of its own
const SAME_PLANE = 0.9994;           // cosine between two triangles
const GRID = 2000;                   // steps per metre; points closer than that are one point

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** As Python rounds: halves go to the even neighbour. */
const nearest = value => { const low = Math.floor(value), rest = value - low; return rest > 0.5 || rest === 0.5 && low % 2 !== 0 ? low + 1 : low; };
const rounded = (value, digits) => Number(value.toFixed(digits)) + 0;

/** Groups that grow together. */
class Groups {
  constructor(count) { this.parent = Uint32Array.from({ length: count }, (_, i) => i); }
  root(a) {
    const { parent } = this;
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];
    return a;
  }
  join(a, b) { this.parent[this.root(b)] = this.root(a); }
}

function collect(members, keyOf) {
  const found = new Map();
  for (const one of members) {
    const key = keyOf(one);
    if (found.has(key)) found.get(key).push(one); else found.set(key, [one]);
  }
  return found;
}

/** Size, middle, and height along a leaning plate. */
function extentOf(corners) {
  const least = [0, 1, 2].map(axis => corners.reduce((most, corner) => Math.min(most, corner[axis]), Infinity));
  const most = [0, 1, 2].map(axis => corners.reduce((sum, corner) => Math.max(sum, corner[axis]), -Infinity));
  const size = minus(most, least);
  return { size, centre: least.map((value, axis) => (value + most[axis]) / 2), height: Math.hypot(size[1], size[2]) };
}

const hasPlateSize = ({ size, centre, height }) => size[0] >= LEAST_WIDTH && size[0] <= MOST_WIDTH && height >= LEAST_HEIGHT && height <= MOST_HEIGHT && Math.abs(centre[0]) < MOST_BESIDE;

function candidate(corners, side, { size: [width], centre, height }, normal, triangles) {
  // Some meshes are wound inside out, so the normal's sign cannot be trusted: a plate faces away from the vehicle.
  const sign = (normal[2] > 0) === (side === 'front') ? 1 : -1;
  const length = Math.hypot(...normal) * sign;
  const out = normal.map(value => value / length);
  // Curved plates: move the flat plane out to the corner that sticks out most.
  const furthest = corners.reduce((most, corner) => Math.max(most, dot(minus(corner, centre), out)), -Infinity);
  return {
    score: Math.abs(width / height - ASPECT),
    position: centre.map((value, axis) => rounded(value + out[axis] * furthest, 3)),
    width: rounded(width, 3), height: rounded(height, 3),
    tilt: rounded(Math.atan2(out[1], Math.abs(out[2])) * 180 / Math.PI, 1), triangles,
  };
}

/** Two faces of one plate modelled as a box: same place seen from outside, same size, up to 10 cm apart. */
function isSamePlate({ position: p, ...a }, { position: q, ...b }) {
  return Math.abs(p[0] - q[0]) < 0.02 && Math.abs(p[1] - q[1]) < 0.03 && Math.abs(p[2] - q[2]) < 0.1 && Math.abs(a.width - b.width) < 0.03 && Math.abs(a.height - b.height) < 0.02;
}

function keepBest(found, side, one) {
  const old = found[side];
  // Of one plate the outer face, not the back of the box.
  if (!old || (isSamePlate(old, one) ? Math.abs(one.position[2]) > Math.abs(old.position[2]) : one.score < old.score)) found[side] = one;
}

/** Plates modelled as their own small island of triangles. */
function findIslands({ corner, triangles, points }, [rear, front], found) {
  const groups = new Groups(points.length / 3);
  for (let i = 0; i < triangles.length; i += 3) { groups.join(triangles[i], triangles[i + 1]); groups.join(triangles[i], triangles[i + 2]); }
  const starts = Array.from({ length: triangles.length / 3 }, (_, i) => i * 3);
  for (const island of collect(starts, i => groups.root(triangles[i])).values()) {
    if (island.length > MOST_TRIANGLES) continue;
    const corners = island.flatMap(i => [corner(i), corner(i + 1), corner(i + 2)]);
    const extent = extentOf(corners);
    const { size, centre, height } = extent;
    if (!hasPlateSize(extent) || size[2] >= 0.12) continue;
    const normal = [0, 0, 0];
    for (let i = 0; i < corners.length; i += 3) cross(minus(corners[i + 1], corners[i]), minus(corners[i + 2], corners[i])).forEach((value, axis) => { normal[axis] += value; });
    const area = Math.hypot(...normal) / 2;
    if (area === 0 || area / (size[0] * height) < LEAST_FILLED) continue;
    const isFront = centre[2] > (rear + front) / 2;
    const toEnd = isFront ? front - centre[2] : centre[2] - rear;
    if (Math.abs(normal[2] / (2 * area)) < 0.7 || toEnd > 0.6 || centre[1] <= 0.15 || centre[1] >= 1.5) continue;
    const side = isFront ? 'front' : 'rear';
    keepBest(found, side, candidate(corners, side, extent, normal, island.length));
  }
}

/** Plates that are part of the body: connected triangles in one plane near the ends. */
function findRegions({ corner, triangles }, [rear, front], found) {
  const selected = [];               // { corners, normal of length 1, area: twice the area }
  for (let i = 0; i < triangles.length; i += 3) {
    const corners = [corner(i), corner(i + 1), corner(i + 2)];
    const normal = cross(minus(corners[1], corners[0]), minus(corners[2], corners[0]));
    const area = Math.hypot(...normal);
    const [x, , z] = [0, 1, 2].map(axis => (corners[0][axis] + corners[1][axis] + corners[2][axis]) / 3);
    if (area > 1e-7 && Math.abs(normal[2] / area) > 0.7 && Math.min(front - z, z - rear) < 0.7 && Math.abs(x) < 0.4) selected.push({ corners, normal: normal.map(value => value / area), area });
  }
  const groups = new Groups(selected.length);
  const edges = new Map();           // by their two ends: the first triangle there, to which the others are compared
  selected.forEach(({ corners, normal }, t) => {
    const ends = corners.map(one => one.map(value => nearest(value * GRID)).join(' '));
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const key = ends[a] < ends[b] ? `${ends[a]}/${ends[b]}` : `${ends[b]}/${ends[a]}`;
      const first = edges.get(key);
      if (first === undefined) edges.set(key, t);
      else if (dot(normal, selected[first].normal) > SAME_PLANE) groups.join(first, t);
    }
  });
  for (const region of collect(selected.keys(), t => groups.root(t)).values()) {
    const all = region.map(t => selected[t]);
    const corners = all.flatMap(one => one.corners);
    const extent = extentOf(corners);
    const { size, centre, height } = extent;
    if (!hasPlateSize(extent) || centre[1] <= 0.15 || centre[1] >= 1.6) continue;
    if (all.reduce((sum, { area }) => sum + area, 0) / 2 / (size[0] * height) < LEAST_FILLED) continue;
    const side = centre[2] > (rear + front) / 2 ? 'front' : 'rear';
    keepBest(found, side, candidate(corners, side, extent, [0, 1, 2].map(axis => all.reduce((sum, { normal }) => sum + normal[axis], 0)), all.length));
  }
}

/**
 * @param {{ points: Float64Array, triangles: Uint32Array }[]} parts  from readVehicleModel
 * @returns {{ front?: object, rear?: object }}  { score, position, width, height, tilt, triangles }: position is the middle on the
 *   outermost plane, tilt in degrees (+ looks up), score the distance of width / height from that of a European plate, less is better
 */
export function findPlates(parts) {
  let [rear, front] = [Infinity, -Infinity];
  for (const { points } of parts) for (let i = 2; i < points.length; i += 3) { rear = Math.min(rear, points[i]); front = Math.max(front, points[i]); }
  const [regions, islands] = [{}, {}];
  for (const { points, triangles } of parts) {
    const corner = i => { const at = triangles[i] * 3; return [points[at], points[at + 1], points[at + 2]]; };
    findRegions({ corner, triangles }, [rear, front], regions);
    findIslands({ corner, triangles, points }, [rear, front], islands);
  }
  const found = { ...regions, ...islands };
  for (const side of Object.keys(regions)) if (islands[side] && isSamePlate(regions[side], islands[side])) keepBest(found, side, regions[side]);
  return found;
}
