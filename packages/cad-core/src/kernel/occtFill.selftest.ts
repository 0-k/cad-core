/**
 * L3.5 fillSurface: N-sided free-edge fill + G1 support-face rim + thicken.
 */
import { OcctKernel } from "occt-wasm";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

const k = await OcctKernel.init();

// --- G0 free-edge fill (sketch-style) ---
const corners = [
  { x: 0, y: 0, z: 0 },
  { x: 50, y: 0, z: 0 },
  { x: 50, y: 40, z: 8 },
  { x: 0, y: 40, z: 0 },
];
const edges = corners.map((a, i) => {
  const b = corners[(i + 1) % corners.length]!;
  return k.makeLineEdge(a, b);
});

const face = k.fillSurface(edges, { degree: 3, maxDegree: 8, iterations: 2 });
assert(k.surfaceType(face) === "bspline", "fill is bspline");
const mesh = k.tessellate(face);
assert(mesh.triangleCount > 0, "tessellate");
const bb = k.getBoundingBox(face);
assert(bb.zmax > 0, `zmax ${bb.zmax}`);

const uv = k.uvBounds(face);
const n = k.surfaceNormal(
  face,
  (uv.uMin + uv.uMax) / 2,
  (uv.vMin + uv.vMax) / 2,
);
const nLen = Math.hypot(n.x, n.y, n.z) || 1;
const thick = k.extrude(
  face,
  (n.x / nLen) * 2,
  (n.y / nLen) * 2,
  (n.z / nLen) * 2,
);
const bb2 = k.getBoundingBox(thick);
assert(bb2.zmax - bb2.zmin > bb.zmax - bb.zmin, "thickened");

const brep = k.toBREP(face);
assert(brep.length > 10, "brep");
const roundTrip = k.fromBREP(brep);
assert(k.tessellate(roundTrip).triangleCount > 0, "round-trip");

// --- G1 support-face fill (cylinder top rim → dome-ish) ---
const cyl = k.makeCylinder(20, 40);
const cylFaces = k.getSubShapes(cyl, "face");
const lateral = cylFaces.find((f) => k.surfaceData(f).kind === "cylinder");
assert(lateral, "cylinder lateral face");
const latEdges = k.getSubShapes(lateral!, "edge");
const topEdge = latEdges
  .map((e) => {
    const ebb = k.getBoundingBox(e);
    return { e, z: (ebb.zmin + ebb.zmax) / 2 };
  })
  .sort((a, b) => b.z - a.z)[0]!;
const g1 = k.fillSurface(
  [{ edge: topEdge.e, support: lateral!, continuity: "G1" }],
  { degree: 3, maxDegree: 8, iterations: 2 },
);
assert(k.surfaceType(g1) === "bspline", "G1 fill bspline");
assert(k.tessellate(g1).triangleCount > 0, "G1 tessellate");

// --- G1 non-coplanar quad with vertical supports ---
const q = [
  { x: 0, y: 0, z: 0 },
  { x: 50, y: 0, z: 5 },
  { x: 50, y: 40, z: 12 },
  { x: 0, y: 40, z: 3 },
];
const supported = [];
for (let i = 0; i < 4; i++) {
  const a = q[i]!;
  const b = q[(i + 1) % 4]!;
  const edge = k.makeLineEdge(a, b);
  const c = { x: b.x, y: b.y, z: b.z - 20 };
  const d = { x: a.x, y: a.y, z: a.z - 20 };
  const wire = k.makeWire([
    k.makeLineEdge(a, b),
    k.makeLineEdge(b, c),
    k.makeLineEdge(c, d),
    k.makeLineEdge(d, a),
  ]);
  let support;
  try {
    support = k.makeFace(wire);
  } catch {
    support = k.makeNonPlanarFace(wire);
  }
  supported.push({ edge, support, continuity: "G1" as const });
}
const g1Quad = k.fillSurface(supported, {
  degree: 3,
  maxDegree: 8,
  iterations: 2,
});
assert(k.tessellate(g1Quad).triangleCount > 0, "G1 quad fill");

console.log("occt fill selftest: ok", {
  tris: mesh.triangleCount,
  zmax: bb.zmax,
  g1Tris: k.tessellate(g1).triangleCount,
  g1QuadTris: k.tessellate(g1Quad).triangleCount,
});
