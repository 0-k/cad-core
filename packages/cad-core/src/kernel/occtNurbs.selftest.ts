/**
 * L3.3 exact NURBS CV net via OcctKernel.nurbsSurface.
 */
import { OcctKernel } from "occt-wasm";
import { defaultNurbsNet, setNurbsPole } from "../domain/nurbsNet";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

const k = await OcctKernel.init();
const net = defaultNurbsNet(40, 12);

const face = k.nurbsSurface({
  degreeU: net.degreeU,
  degreeV: net.degreeV,
  poles: net.poles,
  knotsU: net.knotsU,
  knotsV: net.knotsV,
  multiplicitiesU: net.multiplicitiesU,
  multiplicitiesV: net.multiplicitiesV,
});
const data = k.surfaceData(face);
assert(data.kind === "bspline", `kind ${data.kind}`);
assert(data.bspline.degreeU === 2 && data.bspline.degreeV === 2, "degrees");
assert(data.bspline.poles.length === 3, "u poles");
assert(data.bspline.poles[0]!.length === 3, "v poles");

const bumped = setNurbsPole(net, 1, 1, { x: 20, y: 20, z: 25 });
const face2 = k.nurbsSurface({
  degreeU: bumped.degreeU,
  degreeV: bumped.degreeV,
  poles: bumped.poles,
  knotsU: bumped.knotsU,
  knotsV: bumped.knotsV,
  multiplicitiesU: bumped.multiplicitiesU,
  multiplicitiesV: bumped.multiplicitiesV,
});
const bb1 = k.getBoundingBox(face);
const bb2 = k.getBoundingBox(face2);
assert(bb2.zmax > bb1.zmax, `bump raised z ${bb1.zmax} → ${bb2.zmax}`);

const brep = k.toBREP(face2);
assert(typeof brep === "string" && brep.length > 10, "brep");
const roundTrip = k.fromBREP(brep);
const mesh = k.tessellate(roundTrip);
assert(mesh.triangleCount > 0, "tessellate");

console.log("occt nurbs selftest: ok", {
  tris: mesh.triangleCount,
  zmax: bb2.zmax,
});
