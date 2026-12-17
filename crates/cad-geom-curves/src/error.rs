//! Errors for the shared curve layer.

use std::fmt;

/// Recoverable curve-layer failure. Never panics across the WASM boundary.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum CurveError {
    Degenerate(&'static str),
    InvalidParameter(&'static str),
    UnboundedTessellation,
    NonFinite(&'static str),
}

impl fmt::Display for CurveError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            CurveError::Degenerate(msg) => write!(f, "degenerate geometry: {msg}"),
            CurveError::InvalidParameter(msg) => write!(f, "invalid parameter: {msg}"),
            CurveError::UnboundedTessellation => write!(
                f,
                "tessellating an unbounded curve requires an explicit parameter range"
            ),
            CurveError::NonFinite(msg) => write!(f, "non-finite value: {msg}"),
        }
    }
}

impl std::error::Error for CurveError {}
