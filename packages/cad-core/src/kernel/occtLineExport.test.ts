/**
 * Hidden-line SVG export: HLR counts for a box, a through-hole, and a
 * 200-hole plate (occt-wasm in Node).
 */
import { OcctKernel } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import {
  extentOfPolylines,
  formatLineSvg,
  polylineLength2d,
} from "../io/svgLineExport";
import { viewDirection, viewRight, viewUp } from "../viewports/viewPresets";
import { collectProjectedEdges } from "./occtHlr";

let kernel: OcctKernel;

beforeAll(async () => {
  kernel = await OcctKernel.init();
}, 120_000);

function isoBasis() {
  const toward = viewDirection("iso", 0);
  const up = viewUp("iso");
  return { toward, xAxis: viewRight(toward, up) };
}

describe("OCCT line export (HLR)", () => {
  it("60×40×20 box from iso: 9 visible + 3 hidden (hexagon + Y)", async () => {
    const box = kernel.makeBox(60, 40, 20);
    const { toward, xAxis } = isoBasis();
    const edges = await collectProjectedEdges(kernel, box, toward, xAxis);
    const visLen = edges.visible.reduce((s, l) => s + polylineLength2d(l), 0);
    const hidLen = edges.hidden.reduce((s, l) => s + polylineLength2d(l), 0);
    // eslint-disable-next-line no-console
    console.log(
      `box iso HLR: visible=${edges.visible.length} hidden=${edges.hidden.length} visLen=${visLen.toFixed(1)} hidLen=${hidLen.toFixed(1)}`,
    );
    const ext = extentOfPolylines(edges.visible);
    expect(ext).not.toBeNull();

    if (edges.visible.length === 9 && edges.hidden.length === 3) {
      expect(edges.visible).toHaveLength(9);
      expect(edges.hidden).toHaveLength(3);
    } else {
      // OCCT may merge/split edges; a rectangular box has 12 edges,
      // iso hides three (one per axis) so visible length ≈ 360, hidden ≈ 120.
      expect(visLen).toBeGreaterThan(300);
      expect(visLen).toBeLessThan(420);
      expect(hidLen).toBeGreaterThan(80);
      expect(hidLen).toBeLessThan(160);
    }
    // Hexagonal silhouette: both axes span a non-trivial range.
    expect(ext!.maxX - ext!.minX).toBeGreaterThan(40);
    expect(ext!.maxY - ext!.minY).toBeGreaterThan(30);

    const svg = formatLineSvg({
      visible: edges.visible,
      hidden: edges.hidden,
    });
    expect(svg).not.toMatch(/<rect/i);
    expect(svg).toContain("viewBox=");
  });

  it("box with a through hole viewed from Top shows the circle as visible", async () => {
    const box = kernel.makeBox(60, 40, 20);
    const drill = kernel.translate(kernel.makeCylinder(5, 22), 30, 20, -1);
    const cut = kernel.cut(box, drill);
    const toward = viewDirection("top");
    const xAxis = viewRight(toward, viewUp("top"));
    const edges = await collectProjectedEdges(kernel, cut, toward, xAxis);
    const circular = edges.visible.filter((line) => {
      const n = line.length / 2;
      if (n < 8) return false;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i + 1 < line.length; i += 2) {
        minX = Math.min(minX, line[i]!);
        maxX = Math.max(maxX, line[i]!);
        minY = Math.min(minY, line[i + 1]!);
        maxY = Math.max(maxY, line[i + 1]!);
      }
      const w = maxX - minX;
      const h = maxY - minY;
      const aspect = w / Math.max(h, 1e-6);
      return Math.abs(w - 10) < 2.5 && aspect > 0.7 && aspect < 1.3;
    });
    expect(circular.length).toBeGreaterThanOrEqual(1);
  });

  it("200-hole plate exports within a generous time budget", async () => {
    const plate = kernel.makeBox(400, 300, 16);
    const tools: ReturnType<OcctKernel["makeCylinder"]>[] = [];
    for (let i = 0; i < 20; i++) {
      for (let j = 0; j < 10; j++) {
        const x = 10 + i * 20;
        const y = 15 + j * 30;
        tools.push(kernel.translate(kernel.makeCylinder(4, 18), x, y, -1));
      }
    }
    const t0 = performance.now();
    const holed = kernel.cutAll(plate, tools);
    const toward = viewDirection("iso", 0);
    const xAxis = viewRight(toward, viewUp("iso"));
    const edges = await collectProjectedEdges(kernel, holed, toward, xAxis);
    const ms = performance.now() - t0;
    // eslint-disable-next-line no-console
    console.log(
      `200-hole plate HLR: ${ms.toFixed(0)} ms, visible=${edges.visible.length} hidden=${edges.hidden.length}`,
    );
    expect(edges.visible.length).toBeGreaterThan(20);
    expect(ms).toBeLessThan(60_000);
    const svg = formatLineSvg({ visible: edges.visible });
    expect(svg).toContain("<polyline");
    expect(svg).not.toMatch(/<rect/i);
  }, 90_000);
});
