import * as THREE from "three";
import type { OcctEdgePolyline } from "../kernel/occtClient";

const PICK_PX = 10;

/** Screen-space distance from pointer to a world-space polyline (px). */
export function distToPolylinePx(
  points: Float32Array,
  camera: THREE.Camera,
  width: number,
  height: number,
  clientX: number,
  clientY: number,
  canvasRect: DOMRect,
): number {
  const sx = clientX - canvasRect.left;
  const sy = clientY - canvasRect.top;
  let best = Infinity;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  for (let i = 0; i + 5 < points.length; i += 3) {
    a.set(points[i]!, points[i + 1]!, points[i + 2]!);
    b.set(points[i + 3]!, points[i + 4]!, points[i + 5]!);
    a.project(camera);
    b.project(camera);
    pa.set(((a.x + 1) / 2) * width, ((-a.y + 1) / 2) * height, 0);
    pb.set(((b.x + 1) / 2) * width, ((-b.y + 1) / 2) * height, 0);
    best = Math.min(best, distPointSeg2(sx, sy, pa.x, pa.y, pb.x, pb.y));
  }
  return best;
}

function distPointSeg2(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-8) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Nearest edge index under the pointer, or null if none within pick radius. */
export function pickEdgeIndex(
  edges: OcctEdgePolyline[],
  camera: THREE.Camera,
  width: number,
  height: number,
  clientX: number,
  clientY: number,
  canvasRect: DOMRect,
  maxPx = PICK_PX,
): number | null {
  let bestIdx: number | null = null;
  let bestDist = maxPx;
  for (const e of edges) {
    const d = distToPolylinePx(
      e.points,
      camera,
      width,
      height,
      clientX,
      clientY,
      canvasRect,
    );
    if (d < bestDist) {
      bestDist = d;
      bestIdx = e.index;
    }
  }
  return bestIdx;
}

export function buildEdgeLine(
  points: Float32Array,
  color: number,
  linewidth = 2,
): THREE.Line {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(points, 3));
  const mat = new THREE.LineBasicMaterial({
    color,
    depthTest: true,
    transparent: true,
    opacity: 0.95,
  });
  const line = new THREE.Line(geo, mat);
  line.userData.linewidth = linewidth;
  line.renderOrder = 10;
  return line;
}

export const EDGE_COLOR_ON = 0xe87a3a;
export const EDGE_COLOR_OFF = 0x6a90c8;
export const EDGE_COLOR_DIM = 0x4a4840;
