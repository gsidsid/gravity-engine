#![cfg(feature = "publish")]
use gravity_content::*;
use serde_json::json;
use std::fs;
fn credit() -> Credit {
    Credit {
        author: "test".into(),
        origin: "generated".into(),
        license: "local fixture".into(),
    }
}
#[test]
fn immutable_manifest_and_transitive_closure() {
    let mut public = Build::new(Scope::Public);
    let tmp = tempfile::tempdir().unwrap();
    let add = |build: &mut Build, id: &str, values: Vec<String>| {
        build.add(id, "part.v1", &credit(), values, &json!({"roll":2,"yaw":1}))
    };
    assert!(add(&mut public, "../../out", vec![]).is_err());
    assert!(add(&mut public, "rig", vec!["joint".into()]).is_err());
    add(&mut public, "joint", vec![]).unwrap();
    let first = public.publish(tmp.path()).unwrap();
    assert_eq!(public.publish(tmp.path()).unwrap(), first);
    add(&mut public, "rig", vec!["joint".into()]).unwrap();
    let v = public.publish(tmp.path()).unwrap();
    assert_ne!(v, first);
    assert_eq!(Build::verify(&v, Scope::Public).unwrap().entries.len(), 2);
    assert_eq!(
        Build::verify(&first, Scope::Public).unwrap().entries.len(),
        1
    );
    assert!(Build::verify(&v, Scope::Restricted).is_err());
    let loc = v
        .parent()
        .unwrap()
        .join(&public.manifest().entries["joint"].location);
    fs::write(loc, b"{}").unwrap();
    assert!(Build::verify(&v, Scope::Public).is_err());
    assert!(public.publish(tmp.path()).is_err());
}
#[test]
fn typed_sorted_json_rejects_invalid_and_trailing_data() {
    assert!(parse::<Credit>(br#"{"author":"X","author":"Y","origin":"a","license":"z"}"#).is_err());
    assert!(parse::<Credit>(br#"{"author":"X","origin":"a","license":"z"} 2"#).is_err());
    assert!(parse::<Credit>(&vec![0u8; MAX_BYTES + 1]).is_err());
    assert_eq!(bytes(&json!({"y":2,"x":1})).unwrap(), br#"{"x":1,"y":2}"#);
}
