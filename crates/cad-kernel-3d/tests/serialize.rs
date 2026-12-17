//! Native serialization round-trip and validator on empty models.

use cad_kernel_3d::{deserialize, serialize, validate, Model, NATIVE_FORMAT};

#[test]
fn empty_model_round_trip_and_validate() {
    let model = Model::new();
    assert!(validate(&model).ok);
    let bytes = serialize(&model).expect("serialize");
    let json = std::str::from_utf8(&bytes).unwrap();
    assert!(json.contains(NATIVE_FORMAT));
    assert!(json.contains("\"version\":0"));
    let back = deserialize(&bytes).expect("deserialize");
    assert_eq!(model, back);
    assert!(validate(&back).ok);
}

#[test]
fn deserialize_rejects_unknown_format() {
    let err = deserialize(br#"{"format":"other","version":0,"model":{}}"#).unwrap_err();
    assert!(err.message.contains("unknown native format"));
}
