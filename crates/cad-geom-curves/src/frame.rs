//! Orthonormal right-handed frames and plane placement.

use crate::error::CurveError;
use crate::vec2::Point2;
use crate::vec3::{Point3, Vec3};

/// Orthonormal right-handed frame in millimetres.
///
/// `z_dir` is `x_dir × y_dir`. A 2D sketch on this plane uses `origin`, `x_dir`,
/// `y_dir`; `z_dir` is the plane normal.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Frame {
    pub origin: Point3,
    pub x_dir: Vec3,
    pub y_dir: Vec3,
    pub z_dir: Vec3,
}

impl Frame {
    /// World XY (top): origin at 0, X right, Y up in the plane, Z out.
    pub fn world_xy() -> Self {
        Self {
            origin: Point3::ORIGIN,
            x_dir: Vec3::X,
            y_dir: Vec3::Y,
            z_dir: Vec3::Z,
        }
    }

    /// World XZ (front): origin at 0, X right, Z up in the plane, looking toward −Y.
    pub fn world_xz() -> Self {
        Self {
            origin: Point3::ORIGIN,
            x_dir: Vec3::X,
            y_dir: Vec3::Z,
            z_dir: -Vec3::Y,
        }
    }

    /// World YZ (side): origin at 0, Y forward, Z up in the plane, looking toward +X.
    pub fn world_yz() -> Self {
        Self {
            origin: Point3::ORIGIN,
            x_dir: Vec3::Y,
            y_dir: Vec3::Z,
            z_dir: Vec3::X,
        }
    }

    /// Build a frame from origin and two in-plane directions. `y` is orthonormalised
    /// against `x`; `z = x × y`.
    pub fn from_origin_xy(origin: Point3, x: Vec3, y: Vec3) -> Result<Self, CurveError> {
        if !origin.is_finite() {
            return Err(CurveError::NonFinite("frame origin"));
        }
        let x_dir = x.normalized()?;
        let z = x_dir.cross(y);
        let z_dir = z
            .normalized()
            .map_err(|_| CurveError::Degenerate("frame axes are parallel or a vector is zero"))?;
        let y_dir = z_dir.cross(x_dir);
        Ok(Self {
            origin,
            x_dir,
            y_dir,
            z_dir,
        })
    }

    /// Map plane coordinates to world.
    pub fn to_world(&self, p: Point2) -> Point3 {
        self.origin + self.x_dir * p.x + self.y_dir * p.y
    }

    /// Map a plane vector (no origin) to world.
    pub fn vec_to_world(&self, v: crate::vec2::Vec2) -> Vec3 {
        self.x_dir * v.x + self.y_dir * v.y
    }

    /// Project a world point onto the plane, returning plane coordinates.
    pub fn to_plane(&self, p: Point3) -> Point2 {
        let d = p - self.origin;
        Point2 {
            x: d.dot(self.x_dir),
            y: d.dot(self.y_dir),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn world_frames_are_right_handed_orthonormal() {
        for frame in [Frame::world_xy(), Frame::world_xz(), Frame::world_yz()] {
            assert!((frame.x_dir.length() - 1.0).abs() < 1e-15);
            assert!((frame.y_dir.length() - 1.0).abs() < 1e-15);
            assert!((frame.z_dir.length() - 1.0).abs() < 1e-15);
            assert!(frame.x_dir.dot(frame.y_dir).abs() < 1e-15);
            let z = frame.x_dir.cross(frame.y_dir);
            assert!((z - frame.z_dir).length() < 1e-15);
        }
    }

    #[test]
    fn custom_frame_round_trips_plane_coords() {
        let frame = Frame::from_origin_xy(
            Point3::new(10.0, 20.0, 30.0),
            Vec3::new(1.0, 1.0, 0.0),
            Vec3::new(-1.0, 1.0, 0.0),
        )
        .unwrap();
        let p2 = Point2::new(3.0, 4.0);
        let p3 = frame.to_world(p2);
        let back = frame.to_plane(p3);
        assert!((back.x - 3.0).abs() < 1e-12);
        assert!((back.y - 4.0).abs() < 1e-12);
    }
}
