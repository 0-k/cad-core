//! Tessellate curves to polylines with a chord-height tolerance (millimetres).

use crate::curve2::Curve2;
use crate::curve3::Curve3;
use crate::error::CurveError;
use crate::vec2::Point2;
use crate::vec3::Point3;

/// Open or closed polyline in a plane. Closed polylines do **not** repeat the
/// first point at the end (same convention as the 2D kernel rings).
#[derive(Clone, Debug, PartialEq)]
pub struct Polyline2 {
    pub points: Vec<Point2>,
    pub closed: bool,
}

/// Open or closed polyline in space. Closed polylines do not repeat the first point.
#[derive(Clone, Debug, PartialEq)]
pub struct Polyline3 {
    pub points: Vec<Point3>,
    pub closed: bool,
}

const MIN_PARAM_SPAN: f64 = 1e-12;
const MAX_DEPTH: u32 = 24;

fn require_chord_tol(chord_tol: f64) -> Result<(), CurveError> {
    if !chord_tol.is_finite() || chord_tol <= 0.0 {
        return Err(CurveError::InvalidParameter(
            "chord tolerance must be positive and finite",
        ));
    }
    Ok(())
}

fn resolve_range(
    domain_bounds: Option<(f64, f64)>,
    range: Option<(f64, f64)>,
) -> Result<(f64, f64), CurveError> {
    match (range, domain_bounds) {
        (Some(r), _) => {
            if !r.0.is_finite() || !r.1.is_finite() {
                return Err(CurveError::NonFinite("tessellation range"));
            }
            if r.0 == r.1 {
                return Err(CurveError::Degenerate("empty tessellation range"));
            }
            Ok(r)
        }
        (None, Some(b)) => Ok(b),
        (None, None) => Err(CurveError::UnboundedTessellation),
    }
}

fn tessellate_param<P, F>(eval: F, t0: f64, t1: f64, chord_tol: f64, closed: bool) -> Vec<P>
where
    P: Copy,
    F: Fn(f64) -> P,
    P: PointLike,
{
    let p0 = eval(t0);
    let p1 = eval(t1);
    let mut out = vec![p0];
    // Seed closed curves with quarter points so a 0..2π interval (p0 ≈ p1) splits.
    if closed {
        let dt = t1 - t0;
        let q1 = t0 + 0.25 * dt;
        let q2 = t0 + 0.50 * dt;
        let q3 = t0 + 0.75 * dt;
        rec(&eval, t0, q1, p0, eval(q1), chord_tol, 0, &mut out);
        rec(&eval, q1, q2, eval(q1), eval(q2), chord_tol, 0, &mut out);
        rec(&eval, q2, q3, eval(q2), eval(q3), chord_tol, 0, &mut out);
        rec(&eval, q3, t1, eval(q3), p1, chord_tol, 0, &mut out);
        if out
            .last()
            .map(|p| p.distance(p0) <= chord_tol * 1e-6)
            .unwrap_or(false)
        {
            out.pop();
        }
    } else {
        rec(&eval, t0, t1, p0, p1, chord_tol, 0, &mut out);
    }
    out
}

#[allow(clippy::too_many_arguments)]
fn rec<P, F>(eval: &F, t0: f64, t1: f64, p0: P, p1: P, chord_tol: f64, depth: u32, out: &mut Vec<P>)
where
    P: Copy + PointLike,
    F: Fn(f64) -> P,
{
    let tm = 0.5 * (t0 + t1);
    let pm = eval(tm);
    let chord_mid = p0.midpoint(p1);
    let span = (t1 - t0).abs();
    let good = pm.distance(chord_mid) <= chord_tol || span <= MIN_PARAM_SPAN || depth >= MAX_DEPTH;
    if good {
        out.push(p1);
        return;
    }
    rec(eval, t0, tm, p0, pm, chord_tol, depth + 1, out);
    rec(eval, tm, t1, pm, p1, chord_tol, depth + 1, out);
}

trait PointLike {
    fn distance(self, other: Self) -> f64;
    fn midpoint(self, other: Self) -> Self;
}

impl PointLike for Point2 {
    fn distance(self, other: Self) -> f64 {
        Point2::distance(self, other)
    }
    fn midpoint(self, other: Self) -> Self {
        Point2::midpoint(self, other)
    }
}

impl PointLike for Point3 {
    fn distance(self, other: Self) -> f64 {
        Point3::distance(self, other)
    }
    fn midpoint(self, other: Self) -> Self {
        Point3::midpoint(self, other)
    }
}

/// Tessellate a 2D curve. `range` is required for unbounded lines; for bounded
/// curves it overrides the natural domain when present.
pub fn tessellate_curve2(
    curve: &Curve2,
    chord_tol: f64,
    range: Option<(f64, f64)>,
) -> Result<Polyline2, CurveError> {
    require_chord_tol(chord_tol)?;
    let (t0, t1) = resolve_range(curve.domain().bounds(), range)?;
    let closed = curve.is_closed() && range.is_none();
    let points = tessellate_param(|t| curve.eval(t), t0, t1, chord_tol, closed);
    if points.len() < 2 {
        return Err(CurveError::Degenerate(
            "tessellation produced too few points",
        ));
    }
    Ok(Polyline2 { points, closed })
}

/// Tessellate a 3D curve with the same chord-height rule.
pub fn tessellate_curve3(
    curve: &Curve3,
    chord_tol: f64,
    range: Option<(f64, f64)>,
) -> Result<Polyline3, CurveError> {
    require_chord_tol(chord_tol)?;
    let (t0, t1) = resolve_range(curve.domain().bounds(), range)?;
    let closed = curve.is_closed() && range.is_none();
    let points = tessellate_param(|t| curve.eval(t), t0, t1, chord_tol, closed);
    if points.len() < 2 {
        return Err(CurveError::Degenerate(
            "tessellation produced too few points",
        ));
    }
    Ok(Polyline3 { points, closed })
}

/// Distance from a point to the chord `a--b`.
pub fn point_chord_distance_2(p: Point2, a: Point2, b: Point2) -> f64 {
    let ab = b - a;
    let ap = p - a;
    let len_sq = ab.length_sq();
    if len_sq == 0.0 {
        return ap.length();
    }
    let t = (ap.dot(ab) / len_sq).clamp(0.0, 1.0);
    (a + ab * t).distance(p)
}

pub fn point_chord_distance_3(p: Point3, a: Point3, b: Point3) -> f64 {
    let ab = b - a;
    let ap = p - a;
    let len_sq = ab.length_sq();
    if len_sq == 0.0 {
        return ap.length();
    }
    let t = (ap.dot(ab) / len_sq).clamp(0.0, 1.0);
    (a + ab * t).distance(p)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::curve2::Curve2;
    use crate::curve3::{place_on_plane, Curve3};
    use crate::frame::Frame;
    use crate::vec2::{Point2, Vec2};
    use std::f64::consts::FRAC_PI_2;

    fn max_curve_to_poly_2(
        curve: &Curve2,
        poly: &Polyline2,
        t0: f64,
        t1: f64,
        samples: u32,
    ) -> f64 {
        let n = poly.points.len();
        let seg_count = if poly.closed { n } else { n - 1 };
        let mut max_d = 0.0_f64;
        for i in 0..=samples {
            let u = i as f64 / samples as f64;
            let t = t0 + (t1 - t0) * u;
            let p = curve.eval(t);
            let mut best = f64::INFINITY;
            for s in 0..seg_count {
                let a = poly.points[s];
                let b = poly.points[(s + 1) % n];
                best = best.min(point_chord_distance_2(p, a, b));
            }
            max_d = max_d.max(best);
        }
        max_d
    }

    fn max_curve_to_poly_3(
        curve: &Curve3,
        poly: &Polyline3,
        t0: f64,
        t1: f64,
        samples: u32,
    ) -> f64 {
        let n = poly.points.len();
        let seg_count = if poly.closed { n } else { n - 1 };
        let mut max_d = 0.0_f64;
        for i in 0..=samples {
            let u = i as f64 / samples as f64;
            let t = t0 + (t1 - t0) * u;
            let p = curve.eval(t);
            let mut best = f64::INFINITY;
            for s in 0..seg_count {
                let a = poly.points[s];
                let b = poly.points[(s + 1) % n];
                best = best.min(point_chord_distance_3(p, a, b));
            }
            max_d = max_d.max(best);
        }
        max_d
    }

    #[test]
    fn line_tessellates_to_two_points() {
        let line = Curve2::line(Point2::ORIGIN, Vec2::X).unwrap();
        let poly = tessellate_curve2(&line, 0.1, Some((0.0, 10.0))).unwrap();
        assert!(!poly.closed);
        assert_eq!(poly.points.len(), 2);
        assert!((poly.points[0].x - 0.0).abs() < 1e-12);
        assert!((poly.points[1].x - 10.0).abs() < 1e-12);
    }

    #[test]
    fn circle_stays_within_chord_tolerance() {
        let r = 10.0;
        let tol = 0.05;
        let curve = Curve2::circle(Point2::ORIGIN, r).unwrap();
        let poly = tessellate_curve2(&curve, tol, None).unwrap();
        assert!(poly.closed);
        assert!(poly.points.len() >= 8);
        let err = max_curve_to_poly_2(&curve, &poly, 0.0, std::f64::consts::TAU, 720);
        assert!(
            err <= tol + 1e-9,
            "max deviation {err} exceeds chord_tol {tol}, n={}",
            poly.points.len()
        );
        // Area of the polygon should approach π r² from below.
        let mut area = 0.0;
        let n = poly.points.len();
        for i in 0..n {
            let p = poly.points[i];
            let q = poly.points[(i + 1) % n];
            area += p.x * q.y - q.x * p.y;
        }
        area *= 0.5;
        let exact = std::f64::consts::PI * r * r;
        assert!(area > 0.0);
        assert!(area < exact);
        assert!((exact - area) / exact < 0.02);
    }

    #[test]
    fn ellipse_stays_within_chord_tolerance() {
        let tol = 0.02;
        let curve = Curve2::ellipse(Point2::ORIGIN, 8.0, 3.0, 0.3).unwrap();
        let poly = tessellate_curve2(&curve, tol, None).unwrap();
        assert!(poly.closed);
        let err = max_curve_to_poly_2(&curve, &poly, 0.0, std::f64::consts::TAU, 720);
        assert!(err <= tol + 1e-9, "max deviation {err} exceeds {tol}");
    }

    #[test]
    fn arc_stays_within_chord_tolerance() {
        let tol = 0.03;
        let curve = Curve2::arc(Point2::ORIGIN, 5.0, 0.0, FRAC_PI_2).unwrap();
        let poly = tessellate_curve2(&curve, tol, None).unwrap();
        assert!(!poly.closed);
        let err = max_curve_to_poly_2(&curve, &poly, 0.0, FRAC_PI_2, 360);
        assert!(err <= tol + 1e-9, "max deviation {err} exceeds {tol}");
    }

    #[test]
    fn placed_circle_tessellation_matches_tolerance() {
        let tol = 0.04;
        let c2 = Curve2::circle(Point2::ORIGIN, 6.0).unwrap();
        let c3 = place_on_plane(c2, Frame::world_xz());
        let poly = tessellate_curve3(&c3, tol, None).unwrap();
        assert!(poly.closed);
        let err = max_curve_to_poly_3(&c3, &poly, 0.0, std::f64::consts::TAU, 720);
        assert!(err <= tol + 1e-9, "max deviation {err} exceeds {tol}");
        // All points lie in the XZ plane (y ≈ 0).
        for p in &poly.points {
            assert!(p.y.abs() < 1e-12, "point off XZ plane: {p:?}");
        }
    }

    #[test]
    fn unbounded_line_without_range_fails() {
        let line = Curve2::line(Point2::ORIGIN, Vec2::X).unwrap();
        assert_eq!(
            tessellate_curve2(&line, 0.1, None).unwrap_err(),
            CurveError::UnboundedTessellation
        );
    }
}
