//! 3D CAD geometry kernel (B-rep), Apache-2.0.
//!
//! Phase 0: foundations only — math types, shared curve layer, validator
//! skeleton, native serialization, version/capability API. No solid operations.

pub mod api;
pub mod exchange;
pub mod geom;
pub mod math;
pub mod mesh;
pub mod ops;
pub mod provenance;
pub mod topo;
pub mod validate;
pub mod wasm;

pub use api::{capabilities, version, ErrorCode, KernelError, KernelVersion, API_VERSION};
pub use exchange::{deserialize, serialize, NativeDocument, NATIVE_FORMAT, NATIVE_FORMAT_VERSION};
pub use geom::{Curve2, Curve3, Frame, Point2, Point3, Surface, Vec2, Vec3};
pub use math::{ANGLE_TOL_RAD, MODEL_TOL_MM};
pub use topo::Model;
pub use validate::{validate, ValidationReport};
