import { describe, expect, it } from "vitest";
import { formatLineSvg } from "./svgLineExport";

const boxOutline: number[][] = [
  [0, 0, 10, 0],
  [10, 0, 10, 8],
  [10, 8, 0, 8],
  [0, 8, 0, 0],
];
const hiddenEdge: number[][] = [[2, 2, 8, 6]];

describe("formatLineSvg", () => {
  it("writes a viewBox, black stroke, no background rect, no gnomon", () => {
    const svg = formatLineSvg({ visible: boxOutline });
    expect(svg).toContain("viewBox=");
    expect(svg).toMatch(/stroke="#000"/);
    expect(svg).not.toMatch(/<rect/i);
    expect(svg).not.toMatch(/fill="#fff"/i);
    expect(svg).not.toMatch(/fill="#ffffff"/i);
    expect(svg.toLowerCase()).not.toContain("<rect");
    expect(svg).not.toMatch(/<text/i);
    expect(svg).not.toContain("gnomon");
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain("stroke-linecap=\"round\"");
    expect(svg).toContain("stroke-linejoin=\"round\"");
    expect(svg).toContain('fill="none"');
  });

  it("omits hidden edges unless requested", () => {
    const off = formatLineSvg({
      visible: boxOutline,
      hidden: hiddenEdge,
      includeHidden: false,
    });
    expect(off).not.toContain("stroke-dasharray");
    expect(off).not.toContain("#999");
    const on = formatLineSvg({
      visible: boxOutline,
      hidden: hiddenEdge,
      includeHidden: true,
    });
    expect(on).toContain("stroke-dasharray");
    expect(on).toContain("#999");
  });

  it("returns a valid empty SVG for degenerate input", () => {
    const svg = formatLineSvg({ visible: [], hidden: [[0, 0]] });
    expect(svg).toContain("<svg");
    expect(svg).toContain("viewBox=");
    expect(svg).not.toMatch(/<rect/i);
    expect(svg).toContain('fill="none"');
  });
});
