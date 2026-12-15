import { visibleEntities } from "../domain/document";
import { samplePill } from "../domain/ellipsePill";
import type { CadDocument } from "../domain/types";
import { triggerDownload } from "./json";

/** Minimal DXF R12 ASCII for lines/circles/rects. */
export function documentToDxf(doc: CadDocument): string {
  const lines: string[] = ["0", "SECTION", "2", "ENTITIES"];

  for (const e of visibleEntities(doc)) {
    const layer = doc.layers.find((l) => l.id === e.layerId)?.name ?? "0";
    const lt =
      e.lineStyle === "dashed"
        ? "DASHED"
        : e.lineStyle === "center"
          ? "CENTER"
          : "CONTINUOUS";
    if (e.type === "line") {
      lines.push(
        "0",
        "LINE",
        "8",
        layer,
        "6",
        lt,
        "10",
        String(e.start.x),
        "20",
        String(e.start.y),
        "30",
        "0",
        "11",
        String(e.end.x),
        "21",
        String(e.end.y),
        "31",
        "0",
      );
    } else if (e.type === "circle") {
      lines.push(
        "0",
        "CIRCLE",
        "8",
        layer,
        "10",
        String(e.center.x),
        "20",
        String(e.center.y),
        "30",
        "0",
        "40",
        String(e.radius),
      );
    } else if (e.type === "ellipse") {
      lines.push(
        "0",
        "ELLIPSE",
        "8",
        layer,
        "10",
        String(e.center.x),
        "20",
        String(e.center.y),
        "30",
        "0",
        "11",
        String(e.radiusX),
        "21",
        "0",
        "31",
        "0",
        "40",
        String(Math.abs(e.radiusY) / Math.max(Math.abs(e.radiusX), 1e-9)),
        "41",
        "0",
        "42",
        String(Math.PI * 2),
      );
    } else if (e.type === "pill") {
      const pts = samplePill(e.origin, e.width, e.height, 16);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        lines.push(
          "0",
          "LINE",
          "8",
          layer,
          "10",
          String(a.x),
          "20",
          String(a.y),
          "30",
          "0",
          "11",
          String(b.x),
          "21",
          String(b.y),
          "31",
          "0",
        );
      }
    } else if (e.type === "rect") {
      const pts = [
        e.origin,
        { x: e.origin.x + e.width, y: e.origin.y },
        { x: e.origin.x + e.width, y: e.origin.y + e.height },
        { x: e.origin.x, y: e.origin.y + e.height },
      ];
      for (let i = 0; i < 4; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % 4]!;
        lines.push(
          "0",
          "LINE",
          "8",
          layer,
          "10",
          String(a.x),
          "20",
          String(a.y),
          "30",
          "0",
          "11",
          String(b.x),
          "21",
          String(b.y),
          "31",
          "0",
        );
      }
    } else if (e.type === "dimension") {
      lines.push(
        "0",
        "LINE",
        "8",
        layer,
        "10",
        String(e.from.x),
        "20",
        String(e.from.y),
        "30",
        "0",
        "11",
        String(e.to.x),
        "21",
        String(e.to.y),
        "31",
        "0",
      );
    } else if (e.type === "polyline" && e.vertices.length >= 2) {
      const verts = e.vertices;
      lines.push(
        "0",
        "LWPOLYLINE",
        "8",
        layer,
        "90",
        String(verts.length),
        "70",
        e.closed ? "1" : "0",
      );
      for (const v of verts) {
        lines.push("10", String(v.x), "20", String(v.y));
        if (v.bulge && Math.abs(v.bulge) > 1e-12) {
          lines.push("42", String(v.bulge));
        }
      }
    } else if (e.type === "arc") {
      // DXF ARC is always CCW from start→end in degrees [0,360)
      const normDeg = (rad: number) => {
        let d = (rad * 180) / Math.PI;
        d %= 360;
        if (d < 0) d += 360;
        return d;
      };
      let startDeg = normDeg(e.startAngle);
      let endDeg = normDeg(e.endAngle);
      if (!e.ccw) {
        const t = startDeg;
        startDeg = endDeg;
        endDeg = t;
      }
      lines.push(
        "0",
        "ARC",
        "8",
        layer,
        "6",
        lt,
        "10",
        String(e.center.x),
        "20",
        String(e.center.y),
        "30",
        "0",
        "40",
        String(e.radius),
        "50",
        String(startDeg),
        "51",
        String(endDeg),
      );
    }
  }

  lines.push("0", "ENDSEC", "0", "EOF");
  return lines.join("\n");
}

export function downloadDxf(doc: CadDocument): void {
  const blob = new Blob([documentToDxf(doc)], { type: "application/dxf" });
  triggerDownload(
    blob,
    `${doc.name.replace(/[^\w.-]+/g, "_") || "drawing"}.dxf`,
  );
}
