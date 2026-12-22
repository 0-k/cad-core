import type { LucideProps } from "lucide-react";

/** Three-point circular arc (not a polyline). */
export function ArcIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M5 19a11 11 0 0 1 15-13.5" />
      <circle cx="5" cy="19" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="13" cy="5.2" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="20" cy="5.5" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Horizontal constraint — spirit level (not MoveHorizontal arrows). */
export function LevelHorizontalIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect x="2" y="9" width="20" height="6" rx="2" />
      <path d="M8 9v6" />
      <path d="M16 9v6" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Vertical constraint — upright spirit level (not MoveVertical arrows). */
export function LevelVerticalIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect x="8.5" y="2" width="7" height="20" rx="2.5" />
      <path d="M8.5 7.5h7" />
      <path d="M8.5 16.5h7" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Parallel constraint — two slanted strokes (∥), not Columns2 layout. */
export function ParallelIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M8 4 L14 20" />
      <path d="M16 4 L22 20" />
    </svg>
  );
}

/** Stadium / pill silhouette. */
export function PillIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M8 6h8a5 5 0 0 1 0 12H8a5 5 0 0 1 0-12z" />
    </svg>
  );
}

/**
 * Offset / parallel copy — concentric rounded outlines (no arrow).
 * Reads as “shape + offset twin”, not a factory/socket glyph.
 */
export function OffsetIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <rect
        x="8"
        y="8"
        width="8"
        height="8"
        rx="1.5"
        strokeDasharray="2.5 2"
      />
    </svg>
  );
}

/**
 * Extend a line to a boundary (not UnfoldHorizontal / center-line).
 * Solid segment → dashed tip → vertical boundary.
 */
export function ExtendIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 12h9" />
      <path d="M12 12h6" strokeDasharray="2.5 2.5" />
      <path d="M19 5v14" />
      <path d="M15 9l3 3-3 3" />
    </svg>
  );
}

/**
 * Center-point line — click center, then end (symmetric).
 * Not VectorSquare (reads as rectangle handles).
 */
export function CenterPointLineIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 12h18" />
      <circle cx="12" cy="12" r="2.25" fill="currentColor" stroke="none" />
      <path d="M5 9v6" />
      <path d="M19 9v6" />
    </svg>
  );
}

/** 3-point NURBS / spline — curve with three control points. */
export function Spline3PointIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M4 18 C 8 6, 16 6, 20 18" />
      <circle cx="4" cy="18" r="1.75" fill="currentColor" stroke="none" />
      <circle cx="12" cy="8" r="1.75" fill="currentColor" stroke="none" />
      <circle cx="20" cy="18" r="1.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Multi-fit spline — curve with several control points. */
export function SplineFitIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 16 C 7 4, 11 20, 15 8 C 17 2, 20 10, 21 14" />
      <circle cx="3" cy="16" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="9" cy="10" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="15" cy="8" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="21" cy="14" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Open multi-segment polyline (zigzag + vertices). */
export function PolylineIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 17 L8 7 L13 15 L21 5" />
      <circle cx="3" cy="17" r="1.75" fill="currentColor" stroke="none" />
      <circle cx="8" cy="7" r="1.75" fill="currentColor" stroke="none" />
      <circle cx="13" cy="15" r="1.75" fill="currentColor" stroke="none" />
      <circle cx="21" cy="5" r="1.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Closed irregular polygon with vertices. */
export function PolygonIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M12 3 L20 9 L17 20 L7 20 L4 9 Z" />
      <circle cx="12" cy="3" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="20" cy="9" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="17" cy="20" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="7" cy="20" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="4" cy="9" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Rectangular array — spaced copies of a cell (not a window/grid pane).
 * Reads as “instances in a grid” rather than LayoutGrid / Grid2x2.
 */
export function ArrayIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect x="2.5" y="2.5" width="7" height="7" rx="1.25" />
      <rect x="14.5" y="2.5" width="7" height="7" rx="1.25" />
      <rect x="2.5" y="14.5" width="7" height="7" rx="1.25" />
      <rect
        x="14.5"
        y="14.5"
        width="7"
        height="7"
        rx="1.25"
        opacity="0.4"
      />
      <path d="M11 6h2" />
      <path d="M6 11v2" />
    </svg>
  );
}

/** Line tangent to circle (not Lucide Radius / spoke). */
export function TangentIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="M2 17.5h20" />
      <circle cx="11" cy="17.5" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Shared Venn geometry: left (9,12) r≈6.5, right (15,12) r≈6.5. */
const BOOL_LENS =
  "M12 6.25 A6.5 6.5 0 0 1 12 17.75 A6.5 6.5 0 0 1 12 6.25";

/** Boolean union — two overlapping circles (A ∪ B). */
export function BooleanUnionIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="9" cy="12" r="6.5" fill="currentColor" fillOpacity={0.28} />
      <circle cx="15" cy="12" r="6.5" fill="currentColor" fillOpacity={0.28} />
    </svg>
  );
}

/** Boolean difference — subject minus clip (A − B). */
export function BooleanDifferenceIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {/* Left crescent only (A − B). */}
      <path
        fill="currentColor"
        fillOpacity={0.9}
        stroke="none"
        d="M12 6.25 A6.5 6.5 0 1 0 12 17.75 A6.5 6.5 0 0 0 12 6.25 Z"
      />
      <circle cx="15" cy="12" r="6.5" fill="none" strokeOpacity={0.5} />
    </svg>
  );
}

/** Boolean intersection — overlap only (A ∩ B). */
export function BooleanIntersectIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="9" cy="12" r="6.5" fill="none" strokeOpacity={0.45} />
      <circle cx="15" cy="12" r="6.5" fill="none" strokeOpacity={0.45} />
      <path d={BOOL_LENS} fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Boolean XOR — exclusive regions, empty overlap (A △ B). */
export function BooleanXorIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path
        fill="currentColor"
        fillOpacity={0.85}
        fillRule="evenodd"
        stroke="none"
        d="M9 5.5 A6.5 6.5 0 1 0 9 18.5 A6.5 6.5 0 1 0 9 5.5 Z M15 5.5 A6.5 6.5 0 1 0 15 18.5 A6.5 6.5 0 1 0 15 5.5 Z"
      />
      <circle cx="9" cy="12" r="6.5" fill="none" strokeOpacity={0.4} />
      <circle cx="15" cy="12" r="6.5" fill="none" strokeOpacity={0.4} />
    </svg>
  );
}

/** Extrude — isometric box with pull arrow (solid from sketch). */
export function SolidExtrudeIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M4 16 L12 20 L20 16 L12 12 Z" fill="currentColor" fillOpacity={0.12} />
      <path d="M4 16 V10 L12 6 L20 10 V16" />
      <path d="M12 6 V12" />
      <path d="M4 16 L12 12 L20 16" />
      <path d="M12 3.5 V8" />
      <path d="M9.5 5.5 L12 3 L14.5 5.5" />
    </svg>
  );
}

/** Revolve — axis + profile arc suggesting rotation. */
export function SolidRevolveIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M7 3 v18" strokeDasharray="2.5 2" />
      <path d="M7 6 H14" />
      <path d="M7 18 H13" />
      <path d="M14 6 C19 8, 19 16, 13 18" />
      <path
        d="M15 5.5 A8 8 0 0 1 18.5 12"
        fill="none"
      />
      <path d="M17.2 10.2 L18.8 12.2 L16.2 12.6" />
    </svg>
  );
}

/** Fillet — isometric corner with rounded edge. */
export function SolidFilletIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M5 18 V9 L12 5 L19 9 V18 L12 22 Z" fill="currentColor" fillOpacity={0.1} />
      <path d="M5 18 L12 14 L19 18" />
      <path d="M12 5 V14" />
      <path d="M5 9 L12 14 L19 9" />
      {/* Rounded front vertical edge hint */}
      <path d="M12 14 C14.5 13.2, 16 15.2, 16 17.2" />
    </svg>
  );
}

/** Shell — isometric hollow box (open top, inner wall). */
export function SolidShellIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path
        d="M5 17 V10 L12 6 L19 10 V17 L12 21 Z"
        fill="currentColor"
        fillOpacity={0.1}
      />
      <path d="M5 17 L12 13 L19 17" />
      <path d="M5 10 L12 13 L19 10" />
      <path d="M12 6 V13" />
      <path
        d="M8.5 15.2 L12 13.3 L15.5 15.2 L12 17.2 Z"
        fill="none"
        strokeDasharray="2 1.75"
      />
      <path d="M8.5 15.2 V12.4 L12 10.6 L15.5 12.4" strokeDasharray="2 1.75" />
    </svg>
  );
}

/** Chamfer — isometric corner with beveled edge. */
export function SolidChamferIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M5 18 V9 L12 5 L19 9 V18 L12 22 Z" fill="currentColor" fillOpacity={0.1} />
      <path d="M5 18 L12 14 L19 18" />
      <path d="M12 5 V14" />
      <path d="M5 9 L12 14 L19 9" />
      <path d="M10.5 15.2 L14.5 16.8" />
    </svg>
  );
}

/** Solid cut — isometric A minus B. */
export function SolidCutIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path
        d="M3 15 L9 18 L15 15 L9 12 Z"
        fill="currentColor"
        fillOpacity={0.2}
      />
      <path d="M3 15 V10 L9 7 L15 10 V15" />
      <path d="M9 7 V12" />
      <path d="M3 15 L9 12 L15 15" />
      <path
        d="M11 13 L16 15.5 L21 13 L16 10.5 Z"
        strokeDasharray="2.5 2"
        opacity={0.7}
      />
      <path d="M11 13 V9.5 L16 7 L21 9.5 V13" strokeDasharray="2.5 2" opacity={0.7} />
    </svg>
  );
}

/** Solid fuse — two isometric boxes joined. */
export function SolidFuseIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path
        d="M2.5 14.5 L8 17.5 L13.5 14.5 L8 11.5 Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M2.5 14.5 V10 L8 7 L13.5 10 V14.5" />
      <path d="M8 7 V11.5" />
      <path
        d="M10.5 15.5 L16 18.5 L21.5 15.5 L16 12.5 Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M10.5 15.5 V11 L16 8 L21.5 11 V15.5" />
      <path d="M16 8 V12.5" />
      <path d="M10.5 15.5 L16 12.5 L21.5 15.5" />
    </svg>
  );
}

/** Solid common — overlapping isometric boxes, lens filled. */
export function SolidCommonIcon({ size = 16, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 14.5 L8.5 17.5 L14 14.5 L8.5 11.5 Z" opacity={0.55} />
      <path d="M3 14.5 V10 L8.5 7 L14 10 V14.5" opacity={0.55} />
      <path d="M10 15.5 L15.5 18.5 L21 15.5 L15.5 12.5 Z" opacity={0.55} />
      <path d="M10 15.5 V11 L15.5 8 L21 11 V15.5" opacity={0.55} />
      <path
        d="M10 13.2 L12.5 14.6 L15 13.2 L12.5 11.8 Z"
        fill="currentColor"
        fillOpacity={0.55}
        stroke="none"
      />
    </svg>
  );
}
