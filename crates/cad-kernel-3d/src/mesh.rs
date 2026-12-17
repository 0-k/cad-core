//! Tessellation output types (MeshBuffers-compatible).
//!
//! Phase 0 defines the buffer layout. Filling them from a body is Phase 1.

use crate::provenance::EntityId;

/// Triangle mesh with face groups for picking, millimetres.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct MeshBuffers {
    pub positions: Vec<f32>,
    pub indices: Vec<u32>,
    pub face_groups: Vec<FaceGroup>,
    pub edge_polylines: Vec<EdgePolyline>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct FaceGroup {
    pub tri_start: u32,
    pub tri_count: u32,
    pub face_id: EntityId,
}

#[derive(Clone, Debug, PartialEq)]
pub struct EdgePolyline {
    pub positions: Vec<f32>,
    pub edge_id: EntityId,
}

/// Chord and angle options for later tessellation. Unused in Phase 0.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct TessellateOptions {
    pub chord_tol_mm: f64,
    pub angle_tol_rad: f64,
}

impl Default for TessellateOptions {
    fn default() -> Self {
        Self {
            chord_tol_mm: 0.1,
            angle_tol_rad: 0.1,
        }
    }
}
