//! Versioned kernel API: requests/results and error types.
//!
//! Phase 0 exposes only version and capabilities. Solid operations are not
//! implemented; callers must not assume they exist until a later phase adds
//! them and lists them in [`capabilities`].

use serde::{Deserialize, Serialize};

/// Kernel API version. `0` is Phase 0 (foundations only). Existing calls keep
/// their meaning once a version is released; new calls are added additively.
pub const API_VERSION: u32 = 0;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct KernelVersion {
    pub api: u32,
    #[serde(rename = "crate")]
    pub crate_version: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    InvalidInput,
    Unsupported,
    ToleranceConflict,
    NonManifold,
    SelfIntersecting,
    Degenerate,
    BooleanFailed,
    NotImplemented,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct KernelError {
    pub code: ErrorCode,
    pub message: String,
    pub entities: Vec<String>,
}

impl KernelError {
    pub fn not_implemented(operation: &str) -> Self {
        Self {
            code: ErrorCode::NotImplemented,
            message: format!("{operation} is not implemented in this kernel version"),
            entities: Vec::new(),
        }
    }

    pub fn invalid_input(message: impl Into<String>) -> Self {
        Self {
            code: ErrorCode::InvalidInput,
            message: message.into(),
            entities: Vec::new(),
        }
    }
}

impl std::fmt::Display for KernelError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{:?}: {}", self.code, self.message)
    }
}

impl std::error::Error for KernelError {}

/// Crate version plus API version. No modelling capability is implied.
pub fn version() -> KernelVersion {
    KernelVersion {
        api: API_VERSION,
        crate_version: env!("CARGO_PKG_VERSION").to_string(),
    }
}

/// Operations this build supports. Phase 0: none (empty list).
pub fn capabilities() -> Vec<String> {
    Vec::new()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_is_phase_0() {
        let v = version();
        assert_eq!(v.api, 0);
        assert_eq!(v.crate_version, "0.1.0");
    }

    #[test]
    fn capabilities_are_empty() {
        assert!(capabilities().is_empty());
    }
}
