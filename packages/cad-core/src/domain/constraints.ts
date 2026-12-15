import { updateEntity } from "./document";
import { newId } from "./ids";
import { getPoint, setPoint } from "./points";
import type {
  CadConstraint,
  CadDocument,
  CircleEntity,
  LineEntity,
  PointRef,
  Vec2,
} from "./types";

export function createCoincident(a: PointRef, b: PointRef): CadConstraint {
  return { id: newId("cns"), type: "coincident", a, b };
}

export function createDistance(
  a: PointRef,
  b: PointRef,
  distanceMm: number,
): CadConstraint {
  return {
    id: newId("cns"),
    type: "distance",
    a,
    b,
    distanceMm,
  };
}

export function createHorizontal(entityId: string): CadConstraint {
  return { id: newId("cns"), type: "horizontal", entityId };
}

export function createVertical(entityId: string): CadConstraint {
  return { id: newId("cns"), type: "vertical", entityId };
}

export function createParallel(
  aEntityId: string,
  bEntityId: string,
): CadConstraint {
  return { id: newId("cns"), type: "parallel", aEntityId, bEntityId };
}

export function createEqual(
  aEntityId: string,
  bEntityId: string,
): CadConstraint {
  return { id: newId("cns"), type: "equal", aEntityId, bEntityId };
}

export function createAngle(
  aEntityId: string,
  bEntityId: string,
  angleDeg: number,
): CadConstraint {
  return { id: newId("cns"), type: "angle", aEntityId, bEntityId, angleDeg };
}

export function createTangent(
  lineEntityId: string,
  circleEntityId: string,
): CadConstraint {
  return { id: newId("cns"), type: "tangent", lineEntityId, circleEntityId };
}

function asLine(doc: CadDocument, id: string): LineEntity | null {
  const e = doc.entities[id];
  return e?.type === "line" ? e : null;
}

function asCircle(doc: CadDocument, id: string): CircleEntity | null {
  const e = doc.entities[id];
  return e?.type === "circle" ? e : null;
}

function lineLen(l: LineEntity): number {
  return Math.hypot(l.end.x - l.start.x, l.end.y - l.start.y);
}

function lineAngle(l: LineEntity): number {
  return Math.atan2(l.end.y - l.start.y, l.end.x - l.start.x);
}

function normPi(a: number): number {
  let x = a;
  while (x <= -Math.PI) x += Math.PI * 2;
  while (x > Math.PI) x -= Math.PI * 2;
  return x;
}

/**
 * Sequential solver for point + line orientation/length constraints.
 */
export function solveConstraints(doc: CadDocument, iterations = 12): CadDocument {
  const list = doc.constraints ?? [];
  if (list.length === 0) return doc;

  let next = doc;
  for (let iter = 0; iter < iterations; iter++) {
    let moved = false;
    for (const c of list) {
      if (c.type === "coincident") {
        const pa = getPoint(next, c.a);
        const pb = getPoint(next, c.b);
        if (!pa || !pb) continue;
        const mid: Vec2 = {
          x: (pa.x + pb.x) / 2,
          y: (pa.y + pb.y) / 2,
        };
        if (Math.hypot(pa.x - mid.x, pa.y - mid.y) > 1e-9) {
          const ea = next.entities[c.a.entityId];
          if (ea) {
            const updated = setPoint(ea, c.a.role, mid);
            if (updated) {
              next = updateEntity(next, updated);
              moved = true;
            }
          }
        }
        if (Math.hypot(pb.x - mid.x, pb.y - mid.y) > 1e-9) {
          const eb = next.entities[c.b.entityId];
          if (eb) {
            const updated = setPoint(eb, c.b.role, mid);
            if (updated) {
              next = updateEntity(next, updated);
              moved = true;
            }
          }
        }
      } else if (c.type === "distance") {
        const pa = getPoint(next, c.a);
        const pb = getPoint(next, c.b);
        if (!pa || !pb) continue;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const len = Math.hypot(dx, dy);
        const target = c.distanceMm;
        if (!Number.isFinite(target) || target < 0) continue;
        if (len < 1e-12) {
          const nb: Vec2 = { x: pa.x + target, y: pa.y };
          const eb = next.entities[c.b.entityId];
          if (eb) {
            const updated = setPoint(eb, c.b.role, nb);
            if (updated) {
              next = updateEntity(next, updated);
              moved = true;
            }
          }
          continue;
        }
        if (Math.abs(len - target) < 1e-7) continue;
        const s = target / len;
        const nb: Vec2 = { x: pa.x + dx * s, y: pa.y + dy * s };
        const eb = next.entities[c.b.entityId];
        if (eb) {
          const updated = setPoint(eb, c.b.role, nb);
          if (updated) {
            next = updateEntity(next, updated);
            moved = true;
          }
        }
      } else if (c.type === "horizontal") {
        const line = asLine(next, c.entityId);
        if (!line) continue;
        if (Math.abs(line.end.y - line.start.y) < 1e-9) continue;
        next = updateEntity(next, {
          ...line,
          end: { x: line.end.x, y: line.start.y },
        });
        moved = true;
      } else if (c.type === "vertical") {
        const line = asLine(next, c.entityId);
        if (!line) continue;
        if (Math.abs(line.end.x - line.start.x) < 1e-9) continue;
        next = updateEntity(next, {
          ...line,
          end: { x: line.start.x, y: line.end.y },
        });
        moved = true;
      } else if (c.type === "parallel") {
        const a = asLine(next, c.aEntityId);
        const b = asLine(next, c.bEntityId);
        if (!a || !b) continue;
        const alen = lineLen(a);
        const blen = lineLen(b);
        if (alen < 1e-12 || blen < 1e-12) continue;
        const ax = (a.end.x - a.start.x) / alen;
        const ay = (a.end.y - a.start.y) / alen;
        const bx = b.end.x - b.start.x;
        const by = b.end.y - b.start.y;
        const sign = ax * bx + ay * by >= 0 ? 1 : -1;
        const end: Vec2 = {
          x: b.start.x + ax * blen * sign,
          y: b.start.y + ay * blen * sign,
        };
        if (Math.hypot(end.x - b.end.x, end.y - b.end.y) < 1e-9) continue;
        next = updateEntity(next, { ...b, end });
        moved = true;
      } else if (c.type === "equal") {
        const a = asLine(next, c.aEntityId);
        const b = asLine(next, c.bEntityId);
        if (!a || !b) continue;
        const target = lineLen(a);
        const blen = lineLen(b);
        if (blen < 1e-12) continue;
        if (Math.abs(blen - target) < 1e-7) continue;
        const s = target / blen;
        const end: Vec2 = {
          x: b.start.x + (b.end.x - b.start.x) * s,
          y: b.start.y + (b.end.y - b.start.y) * s,
        };
        next = updateEntity(next, { ...b, end });
        moved = true;
      } else if (c.type === "angle") {
        const a = asLine(next, c.aEntityId);
        const b = asLine(next, c.bEntityId);
        if (!a || !b) continue;
        const blen = lineLen(b);
        if (blen < 1e-12) continue;
        const targetRad = (c.angleDeg * Math.PI) / 180;
        const aAng = lineAngle(a);
        const bAng = lineAngle(b);
        const cur = Math.abs(normPi(bAng - aAng));
        if (Math.abs(cur - targetRad) < 1e-7) continue;
        // Two candidates: aAng ± target
        const cand1 = aAng + targetRad;
        const cand2 = aAng - targetRad;
        const pick =
          Math.abs(normPi(cand1 - bAng)) <= Math.abs(normPi(cand2 - bAng))
            ? cand1
            : cand2;
        const end: Vec2 = {
          x: b.start.x + Math.cos(pick) * blen,
          y: b.start.y + Math.sin(pick) * blen,
        };
        next = updateEntity(next, { ...b, end });
        moved = true;
      } else if (c.type === "tangent") {
        const line = asLine(next, c.lineEntityId);
        const circle = asCircle(next, c.circleEntityId);
        if (!line || !circle) continue;
        const dx = line.end.x - line.start.x;
        const dy = line.end.y - line.start.y;
        const len = Math.hypot(dx, dy);
        if (len < 1e-12) continue;
        const nx = -dy / len;
        const ny = dx / len;
        const sd =
          (circle.center.x - line.start.x) * nx +
          (circle.center.y - line.start.y) * ny;
        const side = sd >= 0 ? 1 : -1;
        const want = side * circle.radius;
        const delta = sd - want;
        if (Math.abs(delta) < 1e-7) continue;
        // Translate line along normal so signed distance becomes ±r
        next = updateEntity(next, {
          ...line,
          start: {
            x: line.start.x + nx * delta,
            y: line.start.y + ny * delta,
          },
          end: {
            x: line.end.x + nx * delta,
            y: line.end.y + ny * delta,
          },
        });
        moved = true;
      }
    }
    if (!moved) break;
  }
  return next;
}

/**
 * Rough residual for UI / upgrade gating (mm or radians-ish units mixed).
 * Not a formal DOF metric — large values after solve ⇒ underconstrained/conflicted.
 */
export function estimateConstraintResidual(doc: CadDocument): number {
  const list = doc.constraints ?? [];
  let sum = 0;
  for (const c of list) {
    if (c.type === "coincident") {
      const pa = getPoint(doc, c.a);
      const pb = getPoint(doc, c.b);
      if (pa && pb) sum += Math.hypot(pa.x - pb.x, pa.y - pb.y);
    } else if (c.type === "distance") {
      const pa = getPoint(doc, c.a);
      const pb = getPoint(doc, c.b);
      if (pa && pb) {
        sum += Math.abs(Math.hypot(pb.x - pa.x, pb.y - pa.y) - c.distanceMm);
      }
    } else if (c.type === "horizontal") {
      const line = asLine(doc, c.entityId);
      if (line) sum += Math.abs(line.end.y - line.start.y);
    } else if (c.type === "vertical") {
      const line = asLine(doc, c.entityId);
      if (line) sum += Math.abs(line.end.x - line.start.x);
    } else if (c.type === "equal") {
      const a = asLine(doc, c.aEntityId);
      const b = asLine(doc, c.bEntityId);
      if (a && b) sum += Math.abs(lineLen(a) - lineLen(b));
    } else if (c.type === "parallel") {
      const a = asLine(doc, c.aEntityId);
      const b = asLine(doc, c.bEntityId);
      if (a && b) {
        const al = lineLen(a);
        const bl = lineLen(b);
        if (al > 1e-12 && bl > 1e-12) {
          const ax = (a.end.x - a.start.x) / al;
          const ay = (a.end.y - a.start.y) / al;
          const bx = (b.end.x - b.start.x) / bl;
          const by = (b.end.y - b.start.y) / bl;
          sum += Math.abs(ax * by - ay * bx);
        }
      }
    } else if (c.type === "angle") {
      const a = asLine(doc, c.aEntityId);
      const b = asLine(doc, c.bEntityId);
      if (a && b) {
        const a1 = Math.atan2(a.end.y - a.start.y, a.end.x - a.start.x);
        const a2 = Math.atan2(b.end.y - b.start.y, b.end.x - b.start.x);
        let d = Math.abs((((a2 - a1) * 180) / Math.PI) % 180);
        if (d > 90) d = 180 - d;
        sum += Math.abs(d - c.angleDeg) * 0.01;
      }
    } else if (c.type === "tangent") {
      const line = asLine(doc, c.lineEntityId);
      const circle = asCircle(doc, c.circleEntityId);
      if (line && circle) {
        const llen = lineLen(line);
        if (llen > 1e-12) {
          const nx = -(line.end.y - line.start.y) / llen;
          const ny = (line.end.x - line.start.x) / llen;
          const sd =
            (circle.center.x - line.start.x) * nx +
            (circle.center.y - line.start.y) * ny;
          sum += Math.abs(Math.abs(sd) - circle.radius);
        }
      }
    }
  }
  return sum;
}

/** Gate for ADR-0005: stay on sequential solver until residual/perf prove otherwise. */
export const SOLVER_UPGRADE_RESIDUAL_MM = 0.5;

export function constraintLabel(c: CadConstraint): string {
  switch (c.type) {
    case "coincident":
      return "Coincident";
    case "distance":
      return `Distance ${c.distanceMm.toFixed(2)} mm`;
    case "horizontal":
      return "Horizontal";
    case "vertical":
      return "Vertical";
    case "parallel":
      return "Parallel";
    case "equal":
      return "Equal length";
    case "angle":
      return `Angle ${c.angleDeg.toFixed(1)}°`;
    case "tangent":
      return "Tangent";
  }
}

/** Midpoint used for glyph / distance handle. */
export function constraintAnchor(
  doc: CadDocument,
  c: CadConstraint,
): Vec2 | null {
  if (c.type === "coincident" || c.type === "distance") {
    const pa = getPoint(doc, c.a);
    const pb = getPoint(doc, c.b);
    if (!pa || !pb) return null;
    return { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
  }
  if (c.type === "horizontal" || c.type === "vertical") {
    const line = asLine(doc, c.entityId);
    if (!line) return null;
    return {
      x: (line.start.x + line.end.x) / 2,
      y: (line.start.y + line.end.y) / 2,
    };
  }
  if (c.type === "tangent") {
    const line = asLine(doc, c.lineEntityId);
    const circle = asCircle(doc, c.circleEntityId);
    if (!line || !circle) return null;
    return {
      x: (line.start.x + line.end.x + circle.center.x) / 3,
      y: (line.start.y + line.end.y + circle.center.y) / 3,
    };
  }
  const a = asLine(doc, c.aEntityId);
  const b = asLine(doc, c.bEntityId);
  if (!a || !b) return null;
  return {
    x: (a.start.x + a.end.x + b.start.x + b.end.x) / 4,
    y: (a.start.y + a.end.y + b.start.y + b.end.y) / 4,
  };
}
