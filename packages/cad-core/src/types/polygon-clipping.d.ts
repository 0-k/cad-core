declare module "polygon-clipping" {
  type Pair = [number, number];
  type Ring = Pair[];
  type Polygon = Ring[];
  type MultiPolygon = Polygon[];

  interface PolygonClipping {
    union(...polys: (Polygon | MultiPolygon)[]): MultiPolygon;
    difference(
      subject: Polygon | MultiPolygon,
      ...clips: (Polygon | MultiPolygon)[]
    ): MultiPolygon;
    intersection(...polys: (Polygon | MultiPolygon)[]): MultiPolygon;
    xor(...polys: (Polygon | MultiPolygon)[]): MultiPolygon;
  }

  const polygonClipping: PolygonClipping;
  export default polygonClipping;
  export type { Pair, Ring, Polygon, MultiPolygon };
}
