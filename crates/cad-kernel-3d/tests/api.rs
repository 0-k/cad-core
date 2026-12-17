//! Version / capability API (Phase 0 empty operations list).

use cad_kernel_3d::{capabilities, version, API_VERSION};

#[test]
fn reports_api_version_zero() {
    let v = version();
    assert_eq!(v.api, API_VERSION);
    assert_eq!(v.api, 0);
    assert_eq!(v.crate_version, env!("CARGO_PKG_VERSION"));
}

#[test]
fn reports_no_operations() {
    assert_eq!(capabilities(), Vec::<String>::new());
}
