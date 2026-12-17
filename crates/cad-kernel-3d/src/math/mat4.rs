//! 4×4 affine matrices, column-major, millimetres.

use std::ops::Mul;

use cad_geom_curves::{Point3, Vec3};

/// Column-major 4×4 matrix. Translation lives in the last column (`m[12..15]`).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Mat4 {
    pub m: [f64; 16],
}

impl Mat4 {
    pub fn identity() -> Self {
        Self {
            m: [
                1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0,
            ],
        }
    }

    pub fn translation(v: Vec3) -> Self {
        let mut m = Self::identity();
        m.m[12] = v.x;
        m.m[13] = v.y;
        m.m[14] = v.z;
        m
    }

    pub fn transform_point(self, p: Point3) -> Point3 {
        let x = self.m[0] * p.x + self.m[4] * p.y + self.m[8] * p.z + self.m[12];
        let y = self.m[1] * p.x + self.m[5] * p.y + self.m[9] * p.z + self.m[13];
        let z = self.m[2] * p.x + self.m[6] * p.y + self.m[10] * p.z + self.m[14];
        Point3::new(x, y, z)
    }

    pub fn transform_vec(self, v: Vec3) -> Vec3 {
        let x = self.m[0] * v.x + self.m[4] * v.y + self.m[8] * v.z;
        let y = self.m[1] * v.x + self.m[5] * v.y + self.m[9] * v.z;
        let z = self.m[2] * v.x + self.m[6] * v.y + self.m[10] * v.z;
        Vec3::new(x, y, z)
    }
}

impl Mul for Mat4 {
    type Output = Self;

    fn mul(self, other: Self) -> Self {
        let mut m = [0.0; 16];
        for col in 0..4 {
            for row in 0..4 {
                let mut s = 0.0;
                for k in 0..4 {
                    s += self.m[k * 4 + row] * other.m[col * 4 + k];
                }
                m[col * 4 + row] = s;
            }
        }
        Self { m }
    }
}

impl Default for Mat4 {
    fn default() -> Self {
        Self::identity()
    }
}
