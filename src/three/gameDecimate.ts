/**
 * Quadric error metric (QEM) triangle reduction for game-ready meshes.
 *
 * The simplifier collapses the cheapest edges first. Each vertex stores the
 * sum of squared-distance quadrics of its incident faces (weighted by area),
 * so an edge collapse picks the position that adds the least shape error.
 * Open boundaries are kept in place: boundary loops only collapse along their
 * own edges, and a perpendicular constraint plane preserves their outline.
 * Collapses that would flip, flatten or duplicate neighbouring triangles are
 * rejected, so closed shells stay closed and no face is emitted twice.
 */

export interface DecimateInput {
  /** x, y, z for each vertex. */
  positions: ArrayLike<number>;
  /** r, g, b for each vertex. */
  colors: ArrayLike<number>;
  /** Three vertex indices per triangle. */
  indices: ArrayLike<number>;
  /** Stop when the mesh has this many triangles or fewer. */
  targetTriangles: number;
  /**
   * Keep at least this many triangles in each connected part (capped by the
   * part's own size), so small details do not collapse into shards.
   * Default 0 (no floor).
   */
  minComponentTriangles?: number;
}

export interface DecimateOutput {
  positions: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
}

interface EdgeRecord {
  a: number;
  b: number;
  count: number;
  nx: number;
  ny: number;
  nz: number;
}

interface Candidate {
  cost: number;
  a: number;
  b: number;
  px: number;
  py: number;
  pz: number;
  va: number;
  vb: number;
}

/** Binary min-heap ordered by cost, then vertex ids for deterministic output. */
class CandidateHeap {
  private items: Candidate[] = [];

  get size(): number {
    return this.items.length;
  }

  private static before(x: Candidate, y: Candidate): boolean {
    if (x.cost !== y.cost) return x.cost < y.cost;
    if (x.a !== y.a) return x.a < y.a;
    return x.b < y.b;
  }

  push(item: Candidate): void {
    const items = this.items;
    let i = items.push(item) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!CandidateHeap.before(items[i], items[parent])) break;
      [items[i], items[parent]] = [items[parent], items[i]];
      i = parent;
    }
  }

  pop(): Candidate | undefined {
    const items = this.items;
    if (items.length === 0) return undefined;
    const top = items[0];
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const left = i * 2 + 1;
        const right = left + 1;
        let best = i;
        if (left < items.length && CandidateHeap.before(items[left], items[best])) best = left;
        if (right < items.length && CandidateHeap.before(items[right], items[best])) best = right;
        if (best === i) break;
        [items[i], items[best]] = [items[best], items[i]];
        i = best;
      }
    }
    return top;
  }
}

const BOUNDARY_WEIGHT = 50;

/** Adds weight * (n.x + d)^2 to the ten packed coefficients of a symmetric 4x4 quadric. */
function addPlane(
  q: Float64Array,
  o: number,
  nx: number,
  ny: number,
  nz: number,
  d: number,
  weight: number,
): void {
  q[o] += weight * nx * nx;
  q[o + 1] += weight * nx * ny;
  q[o + 2] += weight * nx * nz;
  q[o + 3] += weight * nx * d;
  q[o + 4] += weight * ny * ny;
  q[o + 5] += weight * ny * nz;
  q[o + 6] += weight * ny * d;
  q[o + 7] += weight * nz * nz;
  q[o + 8] += weight * nz * d;
  q[o + 9] += weight * d * d;
}

/** Evaluates p^T Q p for a packed quadric. */
function evaluate(q: Float64Array, o: number, x: number, y: number, z: number): number {
  return (
    q[o] * x * x +
    2 * q[o + 1] * x * y +
    2 * q[o + 2] * x * z +
    2 * q[o + 3] * x +
    q[o + 4] * y * y +
    2 * q[o + 5] * y * z +
    2 * q[o + 6] * y +
    q[o + 7] * z * z +
    2 * q[o + 8] * z +
    q[o + 9]
  );
}

export function decimateMesh(input: DecimateInput, targetTriangles: number): DecimateOutput {
  const vertexCount = Math.floor(input.positions.length / 3);
  const triangleCount = Math.floor(input.indices.length / 3);
  if (triangleCount === 0) {
    return { positions: new Float32Array(0), colors: new Float32Array(0), indices: new Uint32Array(0) };
  }

  const pos = new Float64Array(vertexCount * 3);
  const col = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount * 3; i++) {
    pos[i] = input.positions[i];
    col[i] = input.colors[i];
  }
  const tri = new Int32Array(triangleCount * 3);
  const triAlive = new Uint8Array(triangleCount).fill(1);
  for (let i = 0; i < triangleCount * 3; i++) tri[i] = input.indices[i];
  let aliveTriangles = triangleCount;

  // Connected parts (shells) and their triangle floor. Collapses stop at the
  // floor, so a tiny part keeps enough triangles to hold its shape.
  const minComponent = Math.max(0, Math.floor(input.minComponentTriangles ?? 0));
  const compOf = new Int32Array(vertexCount).fill(-1);
  const compAlive: number[] = [];
  const compFloor: number[] = [];
  if (minComponent > 0) {
    const parent = new Int32Array(vertexCount);
    for (let v = 0; v < vertexCount; v++) parent[v] = v;
    const find = (start: number): number => {
      let root = start;
      while (parent[root] !== root) root = parent[root];
      let v = start;
      while (parent[v] !== root) {
        const next = parent[v];
        parent[v] = root;
        v = next;
      }
      return root;
    };
    for (let t = 0; t < triangleCount; t++) {
      const ra = find(tri[t * 3]);
      const rb = find(tri[t * 3 + 1]);
      const rc = find(tri[t * 3 + 2]);
      if (rb !== ra) parent[rb] = ra;
      if (rc !== ra) parent[rc] = ra;
    }
    const idByRoot = new Map<number, number>();
    for (let t = 0; t < triangleCount; t++) {
      const root = find(tri[t * 3]);
      let id = idByRoot.get(root);
      if (id === undefined) {
        id = compAlive.length;
        idByRoot.set(root, id);
        compAlive.push(0);
      }
      compAlive[id] += 1;
    }
    for (let id = 0; id < compAlive.length; id++) compFloor.push(Math.min(compAlive[id], minComponent));
    for (let v = 0; v < vertexCount; v++) {
      const id = idByRoot.get(find(v));
      if (id !== undefined) compOf[v] = id;
    }
  }

  // Triangles and neighbour sets per vertex. Dead triangles are removed from
  // these lists during compaction of a collapse, so they stay small.
  const vTris: number[][] = Array.from({ length: vertexCount }, () => []);
  const adj: Set<number>[] = Array.from({ length: vertexCount }, () => new Set<number>());
  const bAdj: Set<number>[] = Array.from({ length: vertexCount }, () => new Set<number>());
  for (let t = 0; t < triangleCount; t++) {
    const i0 = tri[t * 3];
    const i1 = tri[t * 3 + 1];
    const i2 = tri[t * 3 + 2];
    vTris[i0].push(t);
    vTris[i1].push(t);
    vTris[i2].push(t);
    adj[i0].add(i1);
    adj[i0].add(i2);
    adj[i1].add(i0);
    adj[i1].add(i2);
    adj[i2].add(i0);
    adj[i2].add(i1);
  }

  const quadrics = new Float64Array(vertexCount * 10);
  const edges = new Map<string, EdgeRecord>();

  for (let t = 0; t < triangleCount; t++) {
    const i0 = tri[t * 3];
    const i1 = tri[t * 3 + 1];
    const i2 = tri[t * 3 + 2];
    const ax = pos[i0 * 3];
    const ay = pos[i0 * 3 + 1];
    const az = pos[i0 * 3 + 2];
    const ux = pos[i1 * 3] - ax;
    const uy = pos[i1 * 3 + 1] - ay;
    const uz = pos[i1 * 3 + 2] - az;
    const vx = pos[i2 * 3] - ax;
    const vy = pos[i2 * 3 + 1] - ay;
    const vz = pos[i2 * 3 + 2] - az;
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    const length = Math.hypot(cx, cy, cz);
    if (length < 1e-14) continue;
    const nx = cx / length;
    const ny = cy / length;
    const nz = cz / length;
    const d = -(nx * ax + ny * ay + nz * az);
    const area = length * 0.5;
    addPlane(quadrics, i0 * 10, nx, ny, nz, d, area);
    addPlane(quadrics, i1 * 10, nx, ny, nz, d, area);
    addPlane(quadrics, i2 * 10, nx, ny, nz, d, area);

    const corners = [i0, i1, i2];
    for (let k = 0; k < 3; k++) {
      const a = corners[k];
      const b = corners[(k + 1) % 3];
      const lo = a < b ? a : b;
      const hi = a < b ? b : a;
      const key = `${lo},${hi}`;
      const record = edges.get(key);
      if (record) {
        record.count += 1;
      } else {
        edges.set(key, { a: lo, b: hi, count: 1, nx, ny, nz });
      }
    }
  }

  // Boundary edges get an extra constraint plane perpendicular to their face.
  for (const record of edges.values()) {
    if (record.count !== 1) continue;
    const { a, b } = record;
    bAdj[a].add(b);
    bAdj[b].add(a);
    const dx = pos[b * 3] - pos[a * 3];
    const dy = pos[b * 3 + 1] - pos[a * 3 + 1];
    const dz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const edgeLength = Math.hypot(dx, dy, dz);
    if (edgeLength < 1e-14) continue;
    // In-plane normal perpendicular to both the edge and the face normal.
    let mx = dy * record.nz - dz * record.ny;
    let my = dz * record.nx - dx * record.nz;
    let mz = dx * record.ny - dy * record.nx;
    const ml = Math.hypot(mx, my, mz);
    if (ml < 1e-14) continue;
    mx /= ml;
    my /= ml;
    mz /= ml;
    const d = -(mx * pos[a * 3] + my * pos[a * 3 + 1] + mz * pos[a * 3 + 2]);
    const weight = BOUNDARY_WEIGHT * edgeLength * edgeLength;
    addPlane(quadrics, a * 10, mx, my, mz, d, weight);
    addPlane(quadrics, b * 10, mx, my, mz, d, weight);
  }

  const alive = new Uint8Array(vertexCount).fill(1);
  const version = new Int32Array(vertexCount);
  const heap = new CandidateHeap();
  const qsum = new Float64Array(10);

  function boundaryEdgeAllowed(a: number, b: number): boolean {
    const aBoundary = bAdj[a].size > 0;
    const bBoundary = bAdj[b].size > 0;
    if (!aBoundary && !bBoundary) return true;
    if (aBoundary !== bBoundary) return false;
    if (!bAdj[a].has(b) || bAdj[a].size !== 2 || bAdj[b].size !== 2) return false;
    let otherB = -1;
    for (const n of bAdj[b]) {
      if (n !== a) otherB = n;
    }
    if (otherB < 0 || otherB === a || bAdj[a].has(otherB)) return false;
    return true;
  }

  /**
   * Rejects collapses that flip, fold or flatten a neighbouring triangle, or
   * that would leave two triangles on the same three vertices (for example a
   * closed shell folding into a flat two-triangle pillow).
   */
  function trianglesSurviveCollapse(a: number, b: number, px: number, py: number, pz: number): boolean {
    const check = (list: number[], moving: number, other: number): boolean => {
      for (let idx = 0; idx < list.length; idx++) {
        const t = list[idx];
        if (!triAlive[t]) continue;
        const i0 = tri[t * 3];
        const i1 = tri[t * 3 + 1];
        const i2 = tri[t * 3 + 2];
        if (i0 === other || i1 === other || i2 === other) continue;
        const ax = i0 === moving ? px : pos[i0 * 3];
        const ay = i0 === moving ? py : pos[i0 * 3 + 1];
        const az = i0 === moving ? pz : pos[i0 * 3 + 2];
        const bx = i1 === moving ? px : pos[i1 * 3];
        const by = i1 === moving ? py : pos[i1 * 3 + 1];
        const bz = i1 === moving ? pz : pos[i1 * 3 + 2];
        const cx = i2 === moving ? px : pos[i2 * 3];
        const cy = i2 === moving ? py : pos[i2 * 3 + 1];
        const cz = i2 === moving ? pz : pos[i2 * 3 + 2];
        const ux = bx - ax;
        const uy = by - ay;
        const uz = bz - az;
        const vx = cx - ax;
        const vy = cy - ay;
        const vz = cz - az;
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;

        const ox0 = pos[i0 * 3];
        const oy0 = pos[i0 * 3 + 1];
        const oz0 = pos[i0 * 3 + 2];
        const ox1 = pos[i1 * 3];
        const oy1 = pos[i1 * 3 + 1];
        const oz1 = pos[i1 * 3 + 2];
        const ox2 = pos[i2 * 3];
        const oy2 = pos[i2 * 3 + 1];
        const oz2 = pos[i2 * 3 + 2];
        const oux = ox1 - ox0;
        const ouy = oy1 - oy0;
        const ouz = oz1 - oz0;
        const ovx = ox2 - ox0;
        const ovy = oy2 - oy0;
        const ovz = oz2 - oz0;
        const onx = ouy * ovz - ouz * ovy;
        const ony = ouz * ovx - oux * ovz;
        const onz = oux * ovy - ouy * ovx;
        const oldLen = Math.hypot(onx, ony, onz);
        const newLen = Math.hypot(nx, ny, nz);
        if (oldLen < 1e-14) continue;
        if (newLen < 1e-16) return false;
        const dot = (nx * onx + ny * ony + nz * onz) / (oldLen * newLen);
        if (dot < 0.1) return false;
      }
      return true;
    };

    // Merging a and b turns a triangle (b, x, y) into (a, x, y). Reject the
    // collapse when (a, x, y) already exists, so the two faces never coincide.
    const pairKey = (x: number, y: number): string => (x < y ? `${x},${y}` : `${y},${x}`);
    const keptPairs = new Set<string>();
    for (const t of vTris[a]) {
      if (!triAlive[t]) continue;
      const i0 = tri[t * 3];
      const i1 = tri[t * 3 + 1];
      const i2 = tri[t * 3 + 2];
      if (i0 === b || i1 === b || i2 === b) continue;
      if (i0 === a) keptPairs.add(pairKey(i1, i2));
      else if (i1 === a) keptPairs.add(pairKey(i0, i2));
      else keptPairs.add(pairKey(i0, i1));
    }
    if (keptPairs.size > 0) {
      for (const t of vTris[b]) {
        if (!triAlive[t]) continue;
        const i0 = tri[t * 3];
        const i1 = tri[t * 3 + 1];
        const i2 = tri[t * 3 + 2];
        if (i0 === a || i1 === a || i2 === a) continue;
        let key: string;
        if (i0 === b) key = pairKey(i1, i2);
        else if (i1 === b) key = pairKey(i0, i2);
        else key = pairKey(i0, i1);
        if (keptPairs.has(key)) return false;
      }
    }

    return check(vTris[a], a, b) && check(vTris[b], b, a);
  }

  function makeCandidate(a: number, b: number): Candidate | null {
    if (!alive[a] || !alive[b] || !adj[a].has(b)) return null;
    if (!boundaryEdgeAllowed(a, b)) return null;

    const qa = a * 10;
    const qb = b * 10;
    for (let k = 0; k < 10; k++) qsum[k] = quadrics[qa + k] + quadrics[qb + k];
    const q0 = qsum[0];
    const q1 = qsum[1];
    const q2 = qsum[2];
    const q3 = qsum[3];
    const q4 = qsum[4];
    const q5 = qsum[5];
    const q6 = qsum[6];
    const q7 = qsum[7];
    const q8 = qsum[8];

    const ax = pos[a * 3];
    const ay = pos[a * 3 + 1];
    const az = pos[a * 3 + 2];
    const bx = pos[b * 3];
    const by = pos[b * 3 + 1];
    const bz = pos[b * 3 + 2];
    const midX = (ax + bx) * 0.5;
    const midY = (ay + by) * 0.5;
    const midZ = (az + bz) * 0.5;
    const edgeLength = Math.hypot(bx - ax, by - ay, bz - az);

    let px = midX;
    let py = midY;
    let pz = midZ;
    let best = evaluate(qsum, 0, px, py, pz);

    if (boundaryEdgeAllowed(a, b)) {
      const aBoundary = bAdj[a].size > 0;
      if (aBoundary) {
        // Keep the new vertex on the boundary segment.
        const dx = bx - ax;
        const dy = by - ay;
        const dz = bz - az;
        const den =
          q0 * dx * dx +
          2 * q1 * dx * dy +
          2 * q2 * dx * dz +
          q4 * dy * dy +
          2 * q5 * dy * dz +
          q7 * dz * dz;
        const gx = q0 * ax + q1 * ay + q2 * az + q3;
        const gy = q1 * ax + q4 * ay + q5 * az + q6;
        const gz = q2 * ax + q5 * ay + q7 * az + q8;
        const num = dx * gx + dy * gy + dz * gz;
        const t = den > 1e-24 ? Math.min(1, Math.max(0, -num / den)) : 0.5;
        px = ax + dx * t;
        py = ay + dy * t;
        pz = az + dz * t;
        best = evaluate(qsum, 0, px, py, pz);
      } else {
        // Free optimum: solve the 3x3 normal equations, then compare with the
        // midpoint and both endpoints. Reject an optimum that jumps far away.
        const a00 = q0;
        const a01 = q1;
        const a02 = q2;
        const a11 = q4;
        const a12 = q5;
        const a22 = q7;
        const r0 = -q3;
        const r1 = -q6;
        const r2 = -q8;
        const c00 = a11 * a22 - a12 * a12;
        const c01 = a01 * a22 - a12 * a02;
        const c02 = a01 * a12 - a11 * a02;
        const det = a00 * c00 - a01 * c01 + a02 * c02;
        const scale = Math.max(Math.abs(a00), Math.abs(a11), Math.abs(a22), 1e-12);
        let freeX = NaN;
        let freeY = NaN;
        let freeZ = NaN;
        if (Math.abs(det) > 1e-9 * scale * scale * scale) {
          const x = (r0 * c00 - a01 * (r1 * a22 - a12 * r2) + a02 * (r1 * a12 - a11 * r2)) / det;
          const y = (a00 * (r1 * a22 - a12 * r2) - r0 * c01 + a02 * (a01 * r2 - r1 * a02)) / det;
          const z = (a00 * (a11 * r2 - r1 * a12) - a01 * (a01 * r2 - r1 * a02) + r0 * c02) / det;
          if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
            const jump = Math.hypot(x - midX, y - midY, z - midZ);
            if (jump <= edgeLength * 2.5) {
              freeX = x;
              freeY = y;
              freeZ = z;
            }
          }
        }
        const consider = (x: number, y: number, z: number): void => {
          const error = evaluate(qsum, 0, x, y, z);
          if (error < best) {
            best = error;
            px = x;
            py = y;
            pz = z;
          }
        };
        if (Number.isFinite(freeX)) consider(freeX, freeY, freeZ);
        consider(ax, ay, az);
        consider(bx, by, bz);
      }
    }

    if (!Number.isFinite(best) || !Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) {
      return null;
    }
    if (!trianglesSurviveCollapse(a, b, px, py, pz)) return null;
    return {
      cost: Math.max(0, best),
      a,
      b,
      px,
      py,
      pz,
      va: version[a],
      vb: version[b],
    };
  }

  function collapse(candidate: Candidate): void {
    const { a, b, px, py, pz } = candidate;

    // Merge vertex colour, weighted by how many triangles each side carries.
    const wa = Math.max(1, vTris[a].length);
    const wb = Math.max(1, vTris[b].length);
    const total = wa + wb;
    for (let c = 0; c < 3; c++) {
      col[a * 3 + c] = (col[a * 3 + c] * wa + col[b * 3 + c] * wb) / total;
    }
    pos[a * 3] = px;
    pos[a * 3 + 1] = py;
    pos[a * 3 + 2] = pz;
    for (let k = 0; k < 10; k++) quadrics[a * 10 + k] += quadrics[b * 10 + k];

    if (bAdj[a].size > 0) {
      let other = -1;
      for (const n of bAdj[b]) {
        if (n !== a) other = n;
      }
      bAdj[b].clear();
      bAdj[a].delete(b);
      if (other >= 0) {
        bAdj[other].delete(b);
        bAdj[other].add(a);
        bAdj[a].add(other);
      }
    } else {
      bAdj[b].clear();
    }

    const moved: number[] = [];
    const comp = compOf[a];
    let killed = 0;
    for (const t of vTris[b]) {
      if (!triAlive[t]) continue;
      const i0 = tri[t * 3];
      const i1 = tri[t * 3 + 1];
      const i2 = tri[t * 3 + 2];
      if (i0 === a || i1 === a || i2 === a) {
        triAlive[t] = 0;
        aliveTriangles -= 1;
        killed += 1;
        continue;
      }
      if (i0 === b) tri[t * 3] = a;
      else if (i1 === b) tri[t * 3 + 1] = a;
      else tri[t * 3 + 2] = a;
      moved.push(t);
    }
    if (comp >= 0) compAlive[comp] -= killed;

    // Rebuild adjacency around the surviving vertex from live triangles.
    const touched = new Set<number>();
    for (const n of adj[a]) touched.add(n);
    for (const n of adj[b]) touched.add(n);
    touched.delete(a);
    touched.delete(b);
    for (const n of touched) {
      adj[n].delete(a);
      adj[n].delete(b);
    }
    adj[a].clear();
    adj[b].clear();

    const live = new Set<number>();
    for (const t of vTris[a]) {
      if (triAlive[t]) live.add(t);
    }
    for (const t of moved) live.add(t);
    vTris[a] = Array.from(live);
    vTris[b] = [];
    for (const t of vTris[a]) {
      const i0 = tri[t * 3];
      const i1 = tri[t * 3 + 1];
      const i2 = tri[t * 3 + 2];
      adj[i0].add(i1);
      adj[i1].add(i0);
      adj[i1].add(i2);
      adj[i2].add(i1);
      adj[i2].add(i0);
      adj[i0].add(i2);
    }

    alive[b] = 0;
    version[a] += 1;
    version[b] += 1;
  }

  for (const record of edges.values()) {
    const candidate = makeCandidate(record.a, record.b);
    if (candidate) heap.push(candidate);
  }

  const target = Math.max(0, Math.floor(targetTriangles));
  while (aliveTriangles > target && heap.size > 0) {
    const candidate = heap.pop()!;
    const { a, b } = candidate;
    if (!alive[a] || !alive[b] || version[a] !== candidate.va || version[b] !== candidate.vb) continue;
    if (!adj[a].has(b) || !boundaryEdgeAllowed(a, b)) continue;
    const comp = compOf[a];
    if (comp >= 0 && compAlive[comp] <= compFloor[comp]) continue;
    if (!trianglesSurviveCollapse(a, b, candidate.px, candidate.py, candidate.pz)) continue;
    collapse(candidate);
    if (aliveTriangles <= target) break;
    for (const n of adj[a]) {
      const next = makeCandidate(a, n);
      if (next) heap.push(next);
    }
  }

  // Compact surviving vertices and triangles, dropping any duplicate or
  // collapsed face that was already present in the input.
  const remap = new Int32Array(vertexCount).fill(-1);
  const seenFaces = new Set<string>();
  const outPositions: number[] = [];
  const outColors: number[] = [];
  const outIndices: number[] = [];
  for (let t = 0; t < triangleCount; t++) {
    if (!triAlive[t]) continue;
    const v0 = tri[t * 3];
    const v1 = tri[t * 3 + 1];
    const v2 = tri[t * 3 + 2];
    if (v0 === v1 || v1 === v2 || v0 === v2) continue;
    const lo = Math.min(v0, v1, v2);
    const hi = Math.max(v0, v1, v2);
    const mid = v0 + v1 + v2 - lo - hi;
    const faceKey = `${lo},${mid},${hi}`;
    if (seenFaces.has(faceKey)) continue;
    seenFaces.add(faceKey);
    for (let k = 0; k < 3; k++) {
      const v = tri[t * 3 + k];
      let mapped = remap[v];
      if (mapped < 0) {
        mapped = outPositions.length / 3;
        remap[v] = mapped;
        outPositions.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
        outColors.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]);
      }
      outIndices.push(mapped);
    }
  }

  return {
    positions: new Float32Array(outPositions),
    colors: new Float32Array(outColors),
    indices: new Uint32Array(outIndices),
  };
}
