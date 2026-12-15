import type { CadDocument, RevolveFeature, Vec2 } from "./types";

export type RevolveAxis2 = {
  origin: Vec2;
  /** Unit direction in the sketch plane (XY). */
  direction: Vec2;
  /** Optional source line entity. */
  entityId?: string;
};

/** Resolve revolve axis from feature fields or legacy fixed Y. */
export function resolveRevolveAxis(
  doc: CadDocument,
  feature: RevolveFeature,
): RevolveAxis2 | null {
  if (feature.axisEntityId) {
    const e = doc.entities[feature.axisEntityId];
    if (e?.type === "line") {
      const dx = e.end.x - e.start.x;
      const dy = e.end.y - e.start.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-9) return null;
      return {
        origin: { ...e.start },
        direction: { x: dx / len, y: dy / len },
        entityId: e.id,
      };
    }
  }
  if (feature.axisFrom && feature.axisTo) {
    const dx = feature.axisTo.x - feature.axisFrom.x;
    const dy = feature.axisTo.y - feature.axisFrom.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return null;
    return {
      origin: { ...feature.axisFrom },
      direction: { x: dx / len, y: dy / len },
      entityId: feature.axisEntityId,
    };
  }
  // Legacy: +Y through origin
  if (feature.axis === "y" || (!feature.axisFrom && !feature.axisEntityId)) {
    return {
      origin: { x: 0, y: 0 },
      direction: { x: 0, y: 1 },
    };
  }
  if (feature.axis === "x") {
    return {
      origin: { x: 0, y: 0 },
      direction: { x: 1, y: 0 },
    };
  }
  return null;
}

export function axisLabel(axis: RevolveAxis2 | null): string {
  if (!axis) return "Not set — pick a sketch line";
  if (axis.entityId) return `Line ${axis.entityId.slice(-6)}`;
  const { origin: o, direction: d } = axis;
  return `(${o.x.toFixed(1)}, ${o.y.toFixed(1)}) → ${d.x.toFixed(2)},${d.y.toFixed(2)}`;
}

export function axisHashKey(axis: RevolveAxis2 | null): string {
  if (!axis) return "none";
  if (axis.entityId) return `e:${axis.entityId}`;
  return `p:${axis.origin.x.toFixed(4)},${axis.origin.y.toFixed(4)}:${axis.direction.x.toFixed(4)},${axis.direction.y.toFixed(4)}`;
}
