//! A saved fleet can decode with a vehicle that lacks a part of its feed line.
//! It must be refused with an error, whatever else is wrong with it.
use gravity_authority::{Domain, Model};
use gravity_fleet::*;
use serde_json::{Value, json};

const E: i64 = 9_007_199_254_740_993;

fn saved() -> Value {
    serde_json::to_value(formation(E, 2, Access::Isolated).unwrap()).unwrap()
}
fn refused(save: &Value, label: &str) -> String {
    let fleet: Fleet = serde_json::from_value(save.clone()).unwrap();
    let error = fleet.validate(E).expect_err(label);
    assert_eq!(
        Domain::new(E, 60, fleet.clone()).expect_err(label),
        error,
        "{label}"
    );
    let Fleet {
        access,
        primary_radius_m,
        ships,
        scopes,
        ..
    } = fleet;
    // Assembling computes the ledger itself, so a wrong total is not its concern.
    if save["fuel_endowment_mg"] == saved()["fuel_endowment_mg"] {
        assert!(
            Fleet::assemble(access, primary_radius_m, ships, scopes).is_err(),
            "{label}"
        );
    }
    error
}

#[test]
fn a_vehicle_missing_a_feed_part_is_refused() {
    let good = saved();
    let fleet: Fleet = serde_json::from_value(good.clone()).unwrap();
    fleet.validate(E).unwrap();
    assert_eq!(serde_json::to_value(&fleet).unwrap(), good);
    for ship in ["1", "2"] {
        let circuit = &good["ships"][ship]["vehicle"]["circuit"];
        for part in ["ports", "links"] {
            for key in circuit[part].as_object().unwrap().keys() {
                let label = format!("ship {ship}, {part} {key}");
                let edit = |change: &dyn Fn(&mut serde_json::Map<String, Value>)| {
                    let mut save = good.clone();
                    let held = &mut save["ships"][ship]["vehicle"]["circuit"][part];
                    change(held.as_object_mut().unwrap());
                    refused(&save, &label)
                };
                let text = "invalid vehicle configuration, feed, mass or ephemeris";
                // Gone, and present under another number.
                assert_eq!(edit(&|m| drop(m.remove(key))), text);
                assert_eq!(
                    edit(&|m| {
                        let held = m.remove(key).unwrap();
                        m.insert("99".into(), held);
                    }),
                    text
                );
            }
        }
    }
}

#[test]
fn a_wrong_fuel_total_keeps_its_own_error() {
    let mut save = saved();
    let total = save["fuel_endowment_mg"].as_u64().unwrap();
    for wrong in [total - 1, total + 1, 0] {
        save["fuel_endowment_mg"] = json!(wrong);
        assert_eq!(refused(&save, "total"), "invalid fleet inventory");
    }
}
