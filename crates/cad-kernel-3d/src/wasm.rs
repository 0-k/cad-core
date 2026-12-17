//! wasm-bindgen boundary only. Converts serializable API types; no modelling.

use wasm_bindgen::prelude::*;

use crate::api;

#[cfg(feature = "console_error_panic_hook")]
#[wasm_bindgen(start)]
pub fn start() {
    console_error_panic_hook::set_once();
}

/// `{ api: u32, crate: string }`
#[wasm_bindgen]
pub fn kernel3d_version() -> Result<JsValue, JsValue> {
    serde_wasm_bindgen::to_value(&api::version()).map_err(|e| JsValue::from_str(&e.to_string()))
}

/// List of supported operation names. Phase 0: `[]`.
#[wasm_bindgen]
pub fn kernel3d_capabilities() -> Result<JsValue, JsValue> {
    serde_wasm_bindgen::to_value(&api::capabilities())
        .map_err(|e| JsValue::from_str(&e.to_string()))
}
