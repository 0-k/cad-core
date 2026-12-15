import { newId } from "../domain/ids";
import {
  addEntity,
  removeEntities,
  updateEntity,
} from "../domain/document";
import type {
  ArcEntity,
  CadDocument,
  CadEntity,
  LineEntity,
  Vec2,
} from "../domain/types";
import { explodeEntity } from "./explode";

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function closestOnSegment(
  p: Vec2,
  a: Vec2,
  b: Vec2,
): { point: Vec2; t: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return { point: { ...a }, t: 0 };
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2),
  );
  return { point: { x: a.x + t * dx, y: a.y + t * dy }, t };
}

/** Infinite-line intersection; null if parallel. */
export function lineIntersection(
  a1: Vec2,
  a2: Vec2,
  b1: Vec2,
  b2: Vec2,
): Vec2 | null {
  const dax = a2.x - a1.x;
  const day = a2.y - a1.y;
  const dbx = b2.x - b1.x;
  const dby = b2.y - b1.y;
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) < 1e-12) return null;
  const t = ((b1.x - a1.x) * dby - (b1.y - a1.y) * dbx) / denom;
  return { x: a1.x + t * dax, y: a1.y + t * day };
}

function normAngle(a: number): number {
  let x = a % (Math.PI * 2);
  if (x < 0) x += Math.PI * 2;
  return x;
}

/** True if angle `a` lies on arc from start→end in ccw/cw sense. */
export function angleOnArc(
  a: number,
  start: number,
  end: number,
  ccw: boolean,
): boolean {
  const s = normAngle(start);
  const e = normAngle(end);
  const x = normAngle(a);
  if (ccw) {
    if (s <= e) return x >= s - 1e-9 && x <= e + 1e-9;
    return x >= s - 1e-9 || x <= e + 1e-9;
  }
  if (e <= s) return x >= e - 1e-9 && x <= s + 1e-9;
  return x >= e - 1e-9 || x <= s + 1e-9;
}

function pointOnArc(arc: ArcEntity, ang: number): Vec2 {
  return {
    x: arc.center.x + Math.cos(ang) * arc.radius,
    y: arc.center.y + Math.sin(ang) * arc.radius,
  };
}

function distPointToLineSeg(p: Vec2, a: Vec2, b: Vec2): number {
  return dist(p, closestOnSegment(p, a, b).point);
}

function distPointToArc(p: Vec2, arc: ArcEntity): number {
  const ang = Math.atan2(p.y - arc.center.y, p.x - arc.center.x);
  if (!angleOnArc(ang, arc.startAngle, arc.endAngle, arc.ccw)) {
    const a = pointOnArc(arc, arc.startAngle);
    const b = pointOnArc(arc, arc.endAngle);
    return Math.min(dist(p, a), dist(p, b));
  }
  return Math.abs(dist(p, arc.center) - arc.radius);
}

export type CurvePiece = LineEntity | ArcEntity;

function isCompound(e: CadEntity): boolean {
  return (
    e.type === "rect" ||
    e.type === "circle" ||
    e.type === "ellipse" ||
    e.type === "pill" ||
    e.type === "polyline" ||
    e.type === "spline"
  );
}

/** Flatten entity into line/arc cutters (virtual explode). */
export function curvesFromEntity(e: CadEntity): CurvePiece[] {
  if (e.type === "line" || e.type === "arc") return [e];
  if (isCompound(e)) {
    return explodeEntity(e).filter(
      (p): p is CurvePiece => p.type === "line" || p.type === "arc",
    );
  }
  return [];
}

export function curvesFromDoc(
  doc: CadDocument,
  exceptId?: string,
): CurvePiece[] {
  const out: CurvePiece[] = [];
  for (const e of Object.values(doc.entities)) {
    if (e.id === exceptId) continue;
    out.push(...curvesFromEntity(e));
  }
  return out;
}

function lineLineHits(a: LineEntity, b: LineEntity): Vec2[] {
  const p = lineIntersection(a.start, a.end, b.start, b.end);
  if (!p) return [];
  const ta = closestOnSegment(p, a.start, a.end).t;
  const tb = closestOnSegment(p, b.start, b.end).t;
  if (ta < -0.01 || ta > 1.01 || tb < -0.01 || tb > 1.01) return [];
  return [p];
}

function lineArcHits(line: LineEntity, arc: ArcEntity): Vec2[] {
  const dx = line.end.x - line.start.x;
  const dy = line.end.y - line.start.y;
  const fx = line.start.x - arc.center.x;
  const fy = line.start.y - arc.center.y;
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - arc.radius * arc.radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0 || a < 1e-18) return [];
  const hits: Vec2[] = [];
  const roots = [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)];
  for (const t of roots) {
    if (t < -0.01 || t > 1.01) continue;
    const p = { x: line.start.x + t * dx, y: line.start.y + t * dy };
    const ang = Math.atan2(p.y - arc.center.y, p.x - arc.center.x);
    if (angleOnArc(ang, arc.startAngle, arc.endAngle, arc.ccw)) hits.push(p);
  }
  return hits;
}

function arcArcHits(a: ArcEntity, b: ArcEntity): Vec2[] {
  const d = dist(a.center, b.center);
  if (d < 1e-12) return [];
  if (d > a.radius + b.radius + 1e-6) return [];
  if (d < Math.abs(a.radius - b.radius) - 1e-6) return [];
  const x =
    (d * d + a.radius * a.radius - b.radius * b.radius) / (2 * d);
  const h2 = a.radius * a.radius - x * x;
  if (h2 < -1e-6) return [];
  const h = Math.sqrt(Math.max(0, h2));
  const ux = (b.center.x - a.center.x) / d;
  const uy = (b.center.y - a.center.y) / d;
  const px = a.center.x + ux * x;
  const py = a.center.y + uy * x;
  const hits: Vec2[] = [];
  for (const sign of [-1, 1] as const) {
    const p = {
      x: px + -uy * h * sign,
      y: py + ux * h * sign,
    };
    const aa = Math.atan2(p.y - a.center.y, p.x - a.center.x);
    const ba = Math.atan2(p.y - b.center.y, p.x - b.center.x);
    if (
      angleOnArc(aa, a.startAngle, a.endAngle, a.ccw) &&
      angleOnArc(ba, b.startAngle, b.endAngle, b.ccw)
    ) {
      hits.push(p);
    }
  }
  return hits;
}

function cutPointsOnLine(target: LineEntity, cutters: CurvePiece[]): Vec2[] {
  const hits: Vec2[] = [];
  for (const c of cutters) {
    if (c.id === target.id) continue;
    if (c.type === "line") hits.push(...lineLineHits(target, c));
    else hits.push(...lineArcHits(target, c));
  }
  return hits;
}

function cutPointsOnArc(target: ArcEntity, cutters: CurvePiece[]): Vec2[] {
  const hits: Vec2[] = [];
  for (const c of cutters) {
    if (c.id === target.id) continue;
    if (c.type === "line") hits.push(...lineArcHits(c, target));
    else hits.push(...arcArcHits(target, c));
  }
  return hits;
}

function uniquePoints(pts: Vec2[], eps = 1e-4): Vec2[] {
  const out: Vec2[] = [];
  for (const p of pts) {
    if (out.some((q) => dist(p, q) < eps)) continue;
    out.push(p);
  }
  return out;
}

/** Remove the line interval that contains `pick` (between neighboring cuts). */
export function trimLineAtPick(
  target: LineEntity,
  cutters: CadEntity[],
  pick: Vec2,
): LineEntity | LineEntity[] | null {
  const curves = cutters.flatMap(curvesFromEntity);
  return trimLinePiece(target, curves, pick);
}

function trimLinePiece(
  target: LineEntity,
  cutters: CurvePiece[],
  pick: Vec2,
): LineEntity | LineEntity[] | null {
  const hits = uniquePoints(cutPointsOnLine(target, cutters));
  if (hits.length === 0) return null; // caller may delete whole entity

  const params = hits
    .map((p) => ({ p, t: closestOnSegment(p, target.start, target.end).t }))
    .filter((x) => x.t >= -0.02 && x.t <= 1.02)
    .sort((a, b) => a.t - b.t);

  if (params.length === 0) return null;

  const pickT = closestOnSegment(pick, target.start, target.end).t;
  const ts = [0, ...params.map((x) => x.t), 1];
  // Dedup sorted
  const knots: number[] = [];
  for (const t of ts) {
    if (knots.length === 0 || Math.abs(knots[knots.length - 1]! - t) > 1e-6) {
      knots.push(Math.max(0, Math.min(1, t)));
    }
  }

  let lo = 0;
  let hi = 1;
  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[i]!;
    const b = knots[i + 1]!;
    if (pickT >= a - 1e-9 && pickT <= b + 1e-9) {
      lo = a;
      hi = b;
      break;
    }
  }

  const at = (t: number): Vec2 => ({
    x: target.start.x + (target.end.x - target.start.x) * t,
    y: target.start.y + (target.end.y - target.start.y) * t,
  });

  const remainders: LineEntity[] = [];
  if (lo > 1e-6) {
    remainders.push({ ...target, id: newId("ent"), start: at(0), end: at(lo) });
  }
  if (hi < 1 - 1e-6) {
    remainders.push({
      ...target,
      id: remainders.length === 0 ? target.id : newId("ent"),
      start: at(hi),
      end: at(1),
    });
  }

  if (remainders.length === 0) return []; // delete all
  if (remainders.length === 1 && remainders[0]!.id === target.id) {
    return remainders[0]!;
  }
  // Keep original id on first remainder when possible
  if (remainders[0]!.id !== target.id) {
    remainders[0] = { ...remainders[0]!, id: target.id };
  }
  return remainders;
}

function trimArcPiece(
  target: ArcEntity,
  cutters: CurvePiece[],
  pick: Vec2,
): ArcEntity | ArcEntity[] | null {
  const hits = uniquePoints(cutPointsOnArc(target, cutters));
  if (hits.length === 0) return null;

  const pickAng = Math.atan2(
    pick.y - target.center.y,
    pick.x - target.center.x,
  );
  if (!angleOnArc(pickAng, target.startAngle, target.endAngle, target.ccw)) {
    return null;
  }

  const cutAngs = hits
    .map((p) => Math.atan2(p.y - target.center.y, p.x - target.center.x))
    .filter((a) =>
      angleOnArc(a, target.startAngle, target.endAngle, target.ccw),
    );

  if (cutAngs.length === 0) return null;

  // Walk arc from start → end collecting knots
  const ordered = orderAnglesOnArc(
    target.startAngle,
    target.endAngle,
    target.ccw,
    cutAngs,
  );

  // Find span containing pick
  let removeFrom = target.startAngle;
  let removeTo = target.endAngle;
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i]!;
    const b = ordered[i + 1]!;
    if (angleOnArc(pickAng, a, b, target.ccw)) {
      removeFrom = a;
      removeTo = b;
      break;
    }
  }

  const remainders: ArcEntity[] = [];
  // Portion start → removeFrom
  if (
    Math.abs(normAngle(removeFrom) - normAngle(target.startAngle)) > 1e-4
  ) {
    remainders.push({
      ...target,
      id: newId("ent"),
      startAngle: target.startAngle,
      endAngle: removeFrom,
    });
  }
  // Portion removeTo → end
  if (Math.abs(normAngle(removeTo) - normAngle(target.endAngle)) > 1e-4) {
    remainders.push({
      ...target,
      id: remainders.length === 0 ? target.id : newId("ent"),
      startAngle: removeTo,
      endAngle: target.endAngle,
    });
  }

  if (remainders.length === 0) return [];
  if (remainders[0]!.id !== target.id) {
    remainders[0] = { ...remainders[0]!, id: target.id };
  }
  return remainders;
}

function orderAnglesOnArc(
  start: number,
  end: number,
  ccw: boolean,
  cuts: number[],
): number[] {
  const mid = [...cuts];
  const score = (a: number) => {
    const s = normAngle(start);
    const x = normAngle(a);
    if (ccw) {
      return x >= s ? x - s : x - s + Math.PI * 2;
    }
    return x <= s ? s - x : s - x + Math.PI * 2;
  };
  mid.sort((a, b) => score(a) - score(b));
  return [start, ...mid, end];
}

/**
 * Extend a line to the nearest cutting edge beyond the nearer endpoint to pick.
 */
export function extendLineToEdge(
  target: LineEntity,
  boundaries: CadEntity[],
  pick: Vec2,
): LineEntity | null {
  const towardStart = dist(pick, target.start) < dist(pick, target.end);
  const cutters = boundaries.flatMap(curvesFromEntity).filter(
    (c) => c.id !== target.id,
  );
  return extendLineEnd(target, towardStart ? "start" : "end", cutters);
}

export function extendLineEnd(
  target: LineEntity,
  which: "start" | "end",
  cutters: CurvePiece[],
  preferNear?: Vec2,
): LineEntity | null {
  const tip = which === "start" ? target.start : target.end;
  const other = which === "start" ? target.end : target.start;
  const dir = { x: tip.x - other.x, y: tip.y - other.y };
  const len = Math.hypot(dir.x, dir.y);
  if (len < 1e-9) return null;
  const ux = dir.x / len;
  const uy = dir.y / len;
  const far = { x: tip.x + ux * 1e6, y: tip.y + uy * 1e6 };
  const ray: LineEntity = {
    ...target,
    id: "__ray__",
    start: other,
    end: far,
  };

  let best: Vec2 | null = null;
  let bestD = Infinity;
  for (const c of cutters) {
    if (c.id === target.id) continue;
    const hits =
      c.type === "line" ? lineLineHits(ray, c) : lineArcHits(ray, c);
    for (const p of hits) {
      const along = (p.x - tip.x) * ux + (p.y - tip.y) * uy;
      if (along < 1e-6) continue;
      // Prefer intersection near preferNear when provided
      const d = preferNear ? dist(preferNear, p) : along;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  if (!best) return null;
  if (which === "start") return { ...target, start: best };
  return { ...target, end: best };
}

/** Project cursor onto the extension ray beyond `tip`. */
export function extendPreviewPoint(
  other: Vec2,
  tip: Vec2,
  cursor: Vec2,
): Vec2 {
  const dir = { x: tip.x - other.x, y: tip.y - other.y };
  const len = Math.hypot(dir.x, dir.y);
  if (len < 1e-9) return { ...cursor };
  const ux = dir.x / len;
  const uy = dir.y / len;
  const along = (cursor.x - other.x) * ux + (cursor.y - other.y) * uy;
  const minAlong = len + 1e-3;
  const t = Math.max(minAlong, along);
  return { x: other.x + ux * t, y: other.y + uy * t };
}

/**
 * Power-trim one hit at `pick`. Explodes closed shapes first when needed.
 * Returns updated doc + id of the curve that was consumed (to avoid re-hits).
 */
export function powerTrimAt(
  doc: CadDocument,
  pick: Vec2,
  tol: number,
  consumed: Set<string>,
): { doc: CadDocument; consumedId: string | null } {
  // Prefer already-exploded line/arc; else compound
  let best: CadEntity | null = null;
  let bestD = tol;
  for (const e of Object.values(doc.entities)) {
    if (consumed.has(e.id)) continue;
    if (
      e.type !== "line" &&
      e.type !== "arc" &&
      e.type !== "rect" &&
      e.type !== "circle" &&
      e.type !== "ellipse" &&
      e.type !== "pill" &&
      e.type !== "polyline" &&
      e.type !== "spline"
    ) {
      continue;
    }
    const d =
      e.type === "line"
        ? distPointToLineSeg(pick, e.start, e.end)
        : e.type === "arc"
          ? distPointToArc(pick, e)
          : Math.min(
              ...curvesFromEntity(e).map((c) =>
                c.type === "line"
                  ? distPointToLineSeg(pick, c.start, c.end)
                  : distPointToArc(pick, c),
              ),
            );
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (!best) return { doc, consumedId: null };

  let next = doc;
  let target: CurvePiece | null = null;

  if (isCompound(best)) {
    const parts = explodeEntity(best);
    next = removeEntities(next, [best.id]);
    for (const p of parts) next = addEntity(next, p);
    let pieceBest = tol;
    for (const p of parts) {
      if (p.type !== "line" && p.type !== "arc") continue;
      if (consumed.has(p.id)) continue;
      const d =
        p.type === "line"
          ? distPointToLineSeg(pick, p.start, p.end)
          : distPointToArc(pick, p);
      if (d < pieceBest) {
        pieceBest = d;
        target = p;
      }
    }
    if (!target) return { doc: next, consumedId: null };
  } else if (best.type === "line" || best.type === "arc") {
    target = best;
  }

  if (!target || consumed.has(target.id)) {
    return { doc: next, consumedId: null };
  }

  const cutters = curvesFromDoc(next, target.id);
  if (target.type === "line") {
    const result = trimLinePiece(target, cutters, pick);
    if (result === null) {
      // No intersections — delete whole segment (power trim)
      next = removeEntities(next, [target.id]);
      return { doc: next, consumedId: target.id };
    }
    if (Array.isArray(result)) {
      next = removeEntities(next, [target.id]);
      for (const r of result) next = addEntity(next, r);
      return { doc: next, consumedId: target.id };
    }
    next = updateEntity(next, result);
    return { doc: next, consumedId: target.id };
  }

  // arc
  const result = trimArcPiece(target, cutters, pick);
  if (result === null) {
    next = removeEntities(next, [target.id]);
    return { doc: next, consumedId: target.id };
  }
  if (Array.isArray(result)) {
    next = removeEntities(next, [target.id]);
    for (const r of result) next = addEntity(next, r);
    return { doc: next, consumedId: target.id };
  }
  next = updateEntity(next, result);
  return { doc: next, consumedId: target.id };
}

/** Sample stroke and apply power trim at several points along new segment. */
export function powerTrimStrokeSegment(
  doc: CadDocument,
  a: Vec2,
  b: Vec2,
  tol: number,
  consumed: Set<string>,
): CadDocument {
  const len = dist(a, b);
  const steps = Math.max(1, Math.ceil(len / Math.max(tol * 0.5, 0.25)));
  let next = doc;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    const r = powerTrimAt(next, p, tol, consumed);
    next = r.doc;
    if (r.consumedId) consumed.add(r.consumedId);
  }
  return next;
}
