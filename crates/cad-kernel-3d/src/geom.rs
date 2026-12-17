//! Geometry layer: curves (shared crate) and surfaces.
//!
//! Phase 0 re-exports the shared curve layer and defines a planar surface.
//! Analytic curved surfaces are Phase 2; NURBS is Phase 6.

pub use cad_geom_curves::{
    place_on_plane, tessellate_curve2, tessellate_curve3, Arc2, Circle2, Curve2, Curve3,
    CurveError, Domain, Ellipse2, Frame, Line2, Line3, PlaneSketch, Point2, Point3, Polyline2,
    Polyline3, SpaceSketch, Vec2, Vec3,
};

/// Surface supporting a face. Phase 0: planes only.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Surface {
    Plane { frame: Frame },
}

impl Surface {
    pub fn plane(frame: Frame) -> Self {
        Surface::Plane { frame }
    }

    pub fn frame(&self) -> Frame {
        match self {
            Surface::Plane { frame } => *frame,
        }
    }
}
