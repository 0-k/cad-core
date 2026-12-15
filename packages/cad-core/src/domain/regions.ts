import { sampleArc } from "./arcs";
import { samplePolylineVertices } from "./bulge";
import { sampleEllipse, samplePill } from "./ellipsePill";
import { sampleCatmullRom } from "./spline";
import type { CadEntity, Vec2 } from "./types";

const POLY_SEGS = 64;

export type LoopProblemReason = "open-chain" | "branch" | "self-intersect";

export type LoopProblem = {
  entityIds: string[];
  reason: LoopProblemReason;
};

export type CircleLoop = {
  kind: "circle";
  center: Vec2;
  radius: number;
  entityIds: string[];
};

export type PolyLoop = {
  kind: "poly";
  pts: Vec2[];
  entityIds: string[];
};

export type SketchLoop = CircleLoop | PolyLoop;

export type SketchRegion = {
  outer: SketchLoop;
  holes: SketchLoop[];
};

/** Sketch entities that can form region loops (everything except text/dimension). */
export function isRegionSketchEntity(e: CadEntity): boolean {
  return (
    e.type === "line" ||
    e.type === "rect" ||
    e.type === "circle" ||
    e.type === "ellipse" ||
    e.type === "pill" ||
    e.type === "polyline" ||
    e.type === "arc" ||
    e.type === "spline"
  );
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function samePoint(a: Vec2, b: Vec2, tol: number): boolean {
  return dist(a, b) <= tol;
}

function dropDuplicateClose(pts: Vec2[], tol: number): Vec2[] {
  if (pts.length === 0) return pts;
  const out: Vec2[] = [{ x: pts[0]!.x, y: pts[0]!.y }];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i]!;
    const last = out[out.length - 1]!;
    if (!samePoint(p, last, tol)) out.push({ x: p.x, y: p.y });
  }
  if (out.length > 1 && samePoint(out[0]!, out[out.length - 1]!, tol)) {
    out.pop();
  }
  return out;
}

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids)];
}

function rectCorners(origin: Vec2, width: number, height: number): Vec2[] {
  const x0 = Math.min(origin.x, origin.x + width);
  const y0 = Math.min(origin.y, origin.y + height);
  const x1 = Math.max(origin.x, origin.x + width);
  const y1 = Math.max(origin.y, origin.y + height);
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
}

function closedPrimitiveLoop(e: CadEntity, tol: number): SketchLoop | null {
  if (e.type === "rect") {
    return {
      kind: "poly",
      pts: rectCorners(e.origin, e.width, e.height),
      entityIds: [e.id],
    };
  }
  if (e.type === "circle") {
    if (!(e.radius > tol)) return null;
    return {
      kind: "circle",
      center: { x: e.center.x, y: e.center.y },
      radius: e.radius,
      entityIds: [e.id],
    };
  }
  if (e.type === "ellipse") {
    const pts = dropDuplicateClose(
      sampleEllipse(e.center, e.radiusX, e.radiusY, POLY_SEGS),
      tol,
    );
    if (pts.length < 3) return null;
    return { kind: "poly", pts, entityIds: [e.id] };
  }
  if (e.type === "pill") {
    const pts = dropDuplicateClose(
      samplePill(e.origin, e.width, e.height, 16),
      tol,
    );
    if (pts.length < 3) return null;
    return { kind: "poly", pts, entityIds: [e.id] };
  }
  if (e.type === "polyline" && e.closed && e.vertices.length >= 3) {
    const sampled = samplePolylineVertices(e.vertices, true, POLY_SEGS / 2);
    const pts = dropDuplicateClose(sampled, tol);
    if (pts.length < 3) return null;
    return { kind: "poly", pts, entityIds: [e.id] };
  }
  if (e.type === "spline" && e.closed && e.controlPoints.length >= 3) {
    const sampled = sampleCatmullRom(e.controlPoints, 16, true);
    const pts = dropDuplicateClose(sampled, tol);
    if (pts.length < 3) return null;
    return { kind: "poly", pts, entityIds: [e.id] };
  }
  return null;
}

type OpenSeg = {
  entity: CadEntity;
  start: Vec2;
  end: Vec2;
  path: Vec2[];
};

function openSegment(e: CadEntity): OpenSeg | null {
  if (e.type === "line") {
    return { entity: e, start: e.start, end: e.end, path: [e.start, e.end] };
  }
  if (e.type === "arc") {
    const path = sampleArc(
      e.center,
      e.radius,
      e.startAngle,
      e.endAngle,
      e.ccw,
      Math.max(24, Math.round(POLY_SEGS * 0.75)),
    );
    if (path.length < 2) return null;
    return {
      entity: e,
      start: path[0]!,
      end: path[path.length - 1]!,
      path,
    };
  }
  if (e.type === "polyline" && !e.closed && e.vertices.length >= 2) {
    const path = samplePolylineVertices(e.vertices, false, POLY_SEGS / 2);
    if (path.length < 2) return null;
    return {
      entity: e,
      start: path[0]!,
      end: path[path.length - 1]!,
      path,
    };
  }
  if (e.type === "spline" && !e.closed && e.controlPoints.length >= 2) {
    const path = sampleCatmullRom(e.controlPoints, 16, false);
    if (path.length < 2) return null;
    return {
      entity: e,
      start: path[0]!,
      end: path[path.length - 1]!,
      path,
    };
  }
  return null;
}

function find(parent: number[], i: number): number {
  let x = i;
  while (parent[x] !== x) {
    parent[x] = parent[parent[x]!]!;
    x = parent[x]!;
  }
  return x;
}

function union(parent: number[], a: number, b: number): void {
  const ra = find(parent, a);
  const rb = find(parent, b);
  if (ra !== rb) parent[rb] = ra;
}

/**
 * Proper intersection of two segments (not merely a shared endpoint).
 */
function segmentsCross(
  a: Vec2,
  b: Vec2,
  c: Vec2,
  d: Vec2,
  tol: number,
): boolean {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const cdx = d.x - c.x;
  const cdy = d.y - c.y;
  const den = abx * cdy - aby * cdx;
  if (Math.abs(den) < 1e-18) {
    // Collinear overlap: treat as a crossing if interiors overlap.
    const cross = (c.x - a.x) * aby - (c.y - a.y) * abx;
    if (Math.abs(cross) > tol * (Math.hypot(abx, aby) + 1e-12)) return false;
    const on = (p: Vec2, q: Vec2, r: Vec2) => {
      const dot = (r.x - p.x) * (q.x - p.x) + (r.y - p.y) * (q.y - p.y);
      const len2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      return dot > tol * Math.sqrt(len2) && dot < len2 - tol * Math.sqrt(len2);
    };
    return on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b);
  }
  const t = ((c.x - a.x) * cdy - (c.y - a.y) * cdx) / den;
  const u = ((c.x - a.x) * aby - (c.y - a.y) * abx) / den;
  const eps = 1e-9;
  return t > eps && t < 1 - eps && u > eps && u < 1 - eps;
}

function polySelfIntersects(pts: Vec2[], tol: number): boolean {
  const n = pts.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    for (let j = i + 1; j < n; j++) {
      const touch =
        j === i ||
        j === (i + 1) % n ||
        i === (j + 1) % n ||
        (i === 0 && j === n - 1);
      if (touch) continue;
      const c = pts[j]!;
      const d = pts[(j + 1) % n]!;
      if (segmentsCross(a, b, c, d, tol)) return true;
    }
  }
  return false;
}

function loopSelfIntersects(loop: SketchLoop, tol: number): boolean {
  if (loop.kind === "circle") return false;
  return polySelfIntersects(loop.pts, tol);
}

function chainLoops(
  segs: OpenSeg[],
  tol: number,
): { loops: SketchLoop[]; problems: LoopProblem[] } {
  const loops: SketchLoop[] = [];
  const problems: LoopProblem[] = [];
  if (segs.length === 0) return { loops, problems };

  const pts: Vec2[] = [];
  for (const s of segs) {
    pts.push(s.start, s.end);
  }
  const parent = pts.map((_, i) => i);
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      if (samePoint(pts[i]!, pts[j]!, tol)) union(parent, i, j);
    }
  }
  const clusterOf = (segIndex: number, end: 0 | 1) =>
    find(parent, segIndex * 2 + end);

  const adj = new Map<number, Array<{ seg: number; other: number }>>();
  const addAdj = (c: number, seg: number, other: number) => {
    const list = adj.get(c) ?? [];
    list.push({ seg, other });
    adj.set(c, list);
  };
  for (let i = 0; i < segs.length; i++) {
    const c0 = clusterOf(i, 0);
    const c1 = clusterOf(i, 1);
    addAdj(c0, i, c1);
    addAdj(c1, i, c0);
  }

  const usedSeg = new Uint8Array(segs.length);
  const visitComponent = (startSeg: number) => {
    const stack = [startSeg];
    const componentSegs: number[] = [];
    const componentClusters = new Set<number>();
    usedSeg[startSeg] = 1;
    while (stack.length) {
      const si = stack.pop()!;
      componentSegs.push(si);
      const c0 = clusterOf(si, 0);
      const c1 = clusterOf(si, 1);
      componentClusters.add(c0);
      componentClusters.add(c1);
      for (const c of [c0, c1]) {
        for (const n of adj.get(c) ?? []) {
          if (!usedSeg[n.seg]) {
            usedSeg[n.seg] = 1;
            stack.push(n.seg);
          }
        }
      }
    }
    const ids = uniqueIds(componentSegs.map((i) => segs[i]!.entity.id));
    const degrees = [...componentClusters].map((c) => (adj.get(c) ?? []).length);
    if (degrees.some((d) => d > 2)) {
      problems.push({ entityIds: ids, reason: "branch" });
      return;
    }
    if (degrees.some((d) => d < 2)) {
      problems.push({ entityIds: ids, reason: "open-chain" });
      return;
    }
    // All degree 2 → one cycle. Walk it.
    const start = componentSegs[0]!;
    const ordered: Array<{ seg: number; reverse: boolean }> = [];
    let currSeg = start;
    let fromCluster = clusterOf(start, 0);
    const startCluster = fromCluster;
    for (let step = 0; step < componentSegs.length; step++) {
      const c0 = clusterOf(currSeg, 0);
      const reverse = fromCluster !== c0;
      ordered.push({ seg: currSeg, reverse });
      const toCluster = reverse ? c0 : clusterOf(currSeg, 1);
      const nexts = (adj.get(toCluster) ?? []).filter(
        (n) => n.seg !== currSeg,
      );
      if (nexts.length !== 1) {
        problems.push({ entityIds: ids, reason: "branch" });
        return;
      }
      currSeg = nexts[0]!.seg;
      fromCluster = toCluster;
      if (currSeg === start && fromCluster === startCluster && step > 0) break;
    }
    if (ordered.length !== componentSegs.length) {
      problems.push({ entityIds: ids, reason: "branch" });
      return;
    }
    const path: Vec2[] = [];
    for (const { seg, reverse } of ordered) {
      const raw = segs[seg]!.path;
      const ptsSeg = reverse ? [...raw].reverse() : raw;
      if (path.length === 0) {
        path.push(...ptsSeg.map((p) => ({ x: p.x, y: p.y })));
      } else {
        path.push(...ptsSeg.slice(1).map((p) => ({ x: p.x, y: p.y })));
      }
    }
    const cleaned = dropDuplicateClose(path, tol);
    if (cleaned.length < 3) {
      problems.push({ entityIds: ids, reason: "open-chain" });
      return;
    }
    const loop: PolyLoop = { kind: "poly", pts: cleaned, entityIds: ids };
    if (loopSelfIntersects(loop, tol)) {
      problems.push({ entityIds: ids, reason: "self-intersect" });
      return;
    }
    loops.push(loop);
  };

  for (let i = 0; i < segs.length; i++) {
    if (!usedSeg[i]) visitComponent(i);
  }
  return { loops, problems };
}

/**
 * Closed primitives become exact loops; open line/arc/polyline/spline
 * entities are chained by coincident endpoints into closed loops.
 */
export function loopsFromEntities(
  entities: CadEntity[],
  tol = 1e-3,
): { loops: SketchLoop[]; problems: LoopProblem[] } {
  const loops: SketchLoop[] = [];
  const problems: LoopProblem[] = [];
  const open: OpenSeg[] = [];
  for (const e of entities) {
    if (!isRegionSketchEntity(e)) continue;
    const closed = closedPrimitiveLoop(e, tol);
    if (closed) {
      if (loopSelfIntersects(closed, tol)) {
        problems.push({ entityIds: [e.id], reason: "self-intersect" });
      } else {
        loops.push(closed);
      }
      continue;
    }
    const seg = openSegment(e);
    if (seg) open.push(seg);
  }
  const chained = chainLoops(open, tol);
  loops.push(...chained.loops);
  problems.push(...chained.problems);
  return { loops, problems };
}

function shoelace(pts: Vec2[]): number {
  let a = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % n]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

export function loopArea(loop: SketchLoop): number {
  if (loop.kind === "circle") return Math.PI * loop.radius * loop.radius;
  return Math.abs(shoelace(loop.pts));
}

/** Even-odd point-in-polygon. */
export function pointInPoly(p: Vec2, pts: Vec2[]): boolean {
  let inside = false;
  const n = pts.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const pi = pts[i]!;
    const pj = pts[j]!;
    const intersect =
      pi.y > p.y !== pj.y > p.y &&
      p.x < ((pj.x - pi.x) * (p.y - pi.y)) / (pj.y - pi.y) + pi.x;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInLoop(p: Vec2, loop: SketchLoop, tol = 1e-3): boolean {
  if (loop.kind === "circle") {
    return dist(p, loop.center) < loop.radius - tol * 0.5;
  }
  return pointInPoly(p, loop.pts);
}

/**
 * A point strictly inside the loop and near the boundary, so nested
 * children (islands sitting around a hole's center) do not inflate depth.
 */
function polyInteriorPoint(pts: Vec2[]): Vec2 {
  const area = shoelace(pts);
  const sign = area >= 0 ? 1 : -1;
  let best: { q: Vec2; len: number } | null = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-12) continue;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const nx = (-dy / len) * sign;
    const ny = (dx / len) * sign;
    const eps = Math.min(0.05 * len, 0.5);
    const q = { x: mx + nx * eps, y: my + ny * eps };
    if (pointInPoly(q, pts) && (!best || len > best.len)) {
      best = { q, len };
    }
  }
  if (best) return best.q;
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  return { x: cx / pts.length, y: cy / pts.length };
}

export function loopRepresentative(loop: SketchLoop): Vec2 {
  if (loop.kind === "circle") {
    // Just inside the rim, not the center (islands often sit on the center).
    const r = Math.max(loop.radius * 0.92, loop.radius - 0.5);
    return { x: loop.center.x + r, y: loop.center.y };
  }
  return polyInteriorPoint(loop.pts);
}

function circleSegmentCrosses(
  center: Vec2,
  radius: number,
  a: Vec2,
  b: Vec2,
  tol: number,
): boolean {
  const d1 = dist(a, center);
  const d2 = dist(b, center);
  const r = radius;
  // Endpoint on opposite sides of the circumference.
  if ((d1 - r) * (d2 - r) < -tol * r) return true;
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len2 = vx * vx + vy * vy;
  if (len2 < 1e-18) return false;
  let t = ((center.x - a.x) * vx + (center.y - a.y) * vy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = a.x + t * vx;
  const py = a.y + t * vy;
  const d = Math.hypot(px - center.x, py - center.y);
  const da = dist(a, center);
  const db = dist(b, center);
  const minD = Math.min(da, db, d);
  const maxD = Math.max(da, db, d);
  return minD < r - tol && maxD > r + tol;
}

function loopsCross(a: SketchLoop, b: SketchLoop, tol: number): boolean {
  if (a.kind === "circle" && b.kind === "circle") {
    const d = dist(a.center, b.center);
    const r1 = a.radius;
    const r2 = b.radius;
    const lo = Math.abs(r1 - r2);
    const hi = r1 + r2;
    return d > lo + tol && d < hi - tol;
  }
  if (a.kind === "circle" && b.kind === "poly") {
    const n = b.pts.length;
    for (let i = 0; i < n; i++) {
      if (
        circleSegmentCrosses(a.center, a.radius, b.pts[i]!, b.pts[(i + 1) % n]!, tol)
      ) {
        return true;
      }
    }
    return false;
  }
  if (a.kind === "poly" && b.kind === "circle") return loopsCross(b, a, tol);
  if (a.kind !== "poly" || b.kind !== "poly") return false;
  const pa = a.pts;
  const pb = b.pts;
  const na = pa.length;
  const nb = pb.length;
  for (let i = 0; i < na; i++) {
    const p0 = pa[i]!;
    const p1 = pa[(i + 1) % na]!;
    for (let j = 0; j < nb; j++) {
      if (segmentsCross(p0, p1, pb[j]!, pb[(j + 1) % nb]!, tol)) return true;
    }
  }
  return false;
}

/**
 * Nesting depth by point-in-polygon on a sampled representative point.
 * Even depth = outer boundary; odd depth = hole of its immediate parent.
 * Crossing loops are reported and skipped (no auto-splitting).
 */
export function buildRegions(
  loops: SketchLoop[],
  tol = 1e-3,
): { regions: SketchRegion[]; problems: LoopProblem[] } {
  const problems: LoopProblem[] = [];
  const skip = new Set<number>();
  for (let i = 0; i < loops.length; i++) {
    for (let j = i + 1; j < loops.length; j++) {
      if (loopsCross(loops[i]!, loops[j]!, tol)) {
        skip.add(i);
        skip.add(j);
        problems.push({
          entityIds: uniqueIds([
            ...loops[i]!.entityIds,
            ...loops[j]!.entityIds,
          ]),
          reason: "self-intersect",
        });
      }
    }
  }
  const usable: Array<{ loop: SketchLoop; index: number; depth: number; parent: number }> =
    [];
  for (let i = 0; i < loops.length; i++) {
    if (skip.has(i)) continue;
    const pt = loopRepresentative(loops[i]!);
    let depth = 0;
    for (let j = 0; j < loops.length; j++) {
      if (i === j || skip.has(j)) continue;
      if (!pointInLoop(pt, loops[j]!, tol)) continue;
      depth += 1;
    }
    usable.push({ loop: loops[i]!, index: i, depth, parent: -1 });
  }
  // Recompute parent from depths: among containers, pick depth === this.depth-1
  // with the smallest area (innermost).
  for (const u of usable) {
    if (u.depth === 0) continue;
    const pt = loopRepresentative(u.loop);
    let best: { idx: number; area: number } | null = null;
    for (const v of usable) {
      if (v.index === u.index) continue;
      if (v.depth !== u.depth - 1) continue;
      if (!pointInLoop(pt, v.loop, tol)) continue;
      const area = loopArea(v.loop);
      if (!best || area < best.area) best = { idx: v.index, area };
    }
    u.parent = best?.idx ?? -1;
  }

  const regions: SketchRegion[] = [];
  const holesByOuter = new Map<number, SketchLoop[]>();
  for (const u of usable) {
    if (u.depth % 2 === 0) {
      regions.push({ outer: u.loop, holes: [] });
      holesByOuter.set(u.index, regions[regions.length - 1]!.holes);
    }
  }
  for (const u of usable) {
    if (u.depth % 2 === 1 && u.parent >= 0) {
      const holes = holesByOuter.get(u.parent);
      if (holes) holes.push(u.loop);
    }
  }
  return { regions, problems };
}

export function formatRegionProblems(problems: LoopProblem[]): string {
  if (problems.length === 0) return "";
  return problems
    .map((p) => `${p.reason} (${p.entityIds.length} entit${p.entityIds.length === 1 ? "y" : "ies"})`)
    .join("; ");
}
