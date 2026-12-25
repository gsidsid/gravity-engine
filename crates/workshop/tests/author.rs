use gravity_content::{Build, Scope};
use gravity_fleet::Access::SharedService;
use gravity_flight::{Burn, Plan, Power};
use gravity_spatial::Vec3;
use gravity_workshop::Blueprint;
use serde_json::json;

const DOC: &[u8] = include_bytes!("../../../examples/workshop/shipyard.json");
fn yard() -> Blueprint {
    Blueprint::parse(DOC).unwrap()
}

#[test]
fn dimensions_mass_assemblies_and_deterministic_registration() {
    let mut source = yard();
    let a = source.compile(SharedService).unwrap();
    source.instances.reverse();
    source.parts.reverse();
    source.assemblies[0].members.reverse();
    let b = source.compile(SharedService).unwrap();
    assert_eq!(a.physics, b.physics);
    assert_eq!(a.world.epoch_us, 9007199254740993);
    let abi = &a.inspection[&101];
    assert!((abi.dry_kg - 790.).abs() < 1e-10);
    assert!((abi.max_thrust_n - 7402.5).abs() < 1e-10);
    let hull = &a.world.model.definitions[&101];
    assert_eq!(hull.engine_heat_fraction, [0., 0., 1.]);
    assert!((hull.dry.parts()[&30].pose.translation.y + 2.75).abs() < 1e-10);
    assert_eq!(
        a.world
            .model
            .fleet
            .observe(1, 9007199254741003)
            .unwrap()
            .contacts[0]
            .handle,
        72
    );
    assert!(a.world.model.fleet.observe(1, 9007199254741027).is_err());
}
#[test]
fn revisions_never_publish_a_partially_invalid_design() {
    let source = yard();
    let old = source.compile(SharedService).unwrap();
    let patch =
        gravity_content::parse(include_bytes!("../../../examples/workshop/variant.json")).unwrap();
    let variant = source
        .revise(&patch)
        .unwrap()
        .compile(SharedService)
        .unwrap();
    assert_eq!(variant.inspection[&101].dry_kg, 805.);
    assert_ne!(old.physics, variant.physics);
    assert_eq!(old.display, variant.display);
    for (path, value) in [
        ("/instances/0/actor", json!(2)),
        ("/instances/1/offset_m", json!([0, 0, 0])),
        ("/assemblies/0/systems/core_j_k", json!(-1)),
        ("/parts/1/tank_mg", json!(1)),
        ("/parts/0/shape/half_extents_m/1", json!(2)),
    ] {
        let patch =
            serde_json::from_value(json!([{"op":"replace","path":path,"value":value}])).unwrap();
        assert!(source.revise(&patch).is_err(), "{path}");
    }
    assert_eq!(source.compile(SharedService).unwrap().physics, old.physics);
}
#[test]
fn bad_graph_imports_explain_scope_and_missing_references() {
    for case in 0..10 {
        let mut src = yard();
        match case {
            0 => src.parts[0].connectors[0].interface = "small".into(),
            1 => src.assemblies[0].members[0].mount.as_mut().unwrap().socket = 999,
            2 => {
                src.assemblies[0].members[0]
                    .mount
                    .as_mut()
                    .unwrap()
                    .parent
                    .member = 30
            }
            3 => src.assemblies[0].members[1].revision = 0,
            4 => src.parts[0].connectors[0].up = [0., 1., 0.],
            5 => src.artwork[0].anchors[0].position[1] += 0.0011,
            6 => src.instances[1].actor = 1,
            7 => src.parts[0].battery_mj = 0,
            8 => src.instances[0].orientation_xyzw = [0.; 4],
            _ => src.environment.origin_m = [1.; 3],
        }
        assert!(src.compile(SharedService).is_err(), "case {case}")
    }
    let bad = std::str::from_utf8(DOC).unwrap().replace("SI", "imperial");
    assert!(
        Blueprint::parse(bad.as_bytes())
            .unwrap_err()
            .contains("units")
    );
    let bad = std::str::from_utf8(DOC)
        .unwrap()
        .replace("960000000", r#""invalid""#);
    assert!(
        Blueprint::parse(bad.as_bytes())
            .unwrap_err()
            .contains("instances[0].fuel_mg")
    );
}
#[test]
fn display_swap_powered_restore_and_ledger_are_identical() {
    let mut source = yard();
    let mut a = source.compile(SharedService).unwrap();
    source.artwork.clear();
    let mut b = source.compile(SharedService).unwrap();
    assert_eq!(a.physics, b.physics);
    assert_ne!(a.display, b.display);
    let id = source.instances[0].entity.0;
    let leg = Burn {
        id: "warm".into(),
        start_us: a.world.now + 123_456,
        duration_us: 1_500_000,
        reserve_mg: 10,
        power: Power {
            axis: Vec3::y(),
            throttle_ppm: 800_000,
        },
    };
    let plan = Plan {
        id: "bench".into(),
        legs: [leg].into(),
    };
    for d in [&mut a, &mut b] {
        d.world
            .model
            .fleet
            .ships
            .get_mut(&id)
            .unwrap()
            .vehicle
            .arm(plan.clone(), d.world.now + 1)
            .unwrap();
    }
    for t in 1..=120 {
        a.world = a.world.propose(&[]).unwrap().0;
        b.world = b.world.propose(&[]).unwrap().0;
        if t == 40 {
            b.world = bincode::deserialize(&bincode::serialize(&b.world).unwrap()).unwrap();
        }
        assert_eq!(
            bincode::serialize(&a.world).unwrap(),
            bincode::serialize(&b.world).unwrap()
        );
    }
    let heat = &a.world.model.rigs[&id].cells;
    assert!(heat[2].skin_k > heat[1].skin_k && heat[1].skin_k == heat[0].skin_k);
    assert_eq!(a.world.model.fleet.ships[&id].vehicle.spent_mg(), 2_700_000);
    assert_eq!(a.world.model.rigs[&id].consumed_mj, 48_000);
}
#[test]
fn published_revisions_are_private_replayable_and_selective() {
    let mut source = yard();
    let dir = tempfile::tempdir().unwrap();
    let first = source.publish(dir.path()).unwrap();
    let public = Build::verify(&first.public, Scope::Public).unwrap();
    assert_eq!(public.entries.len(), 1);
    assert!(Blueprint::load(&first.public).is_err());
    for e in public.entries.values() {
        let raw =
            std::fs::read_to_string(first.public.parent().unwrap().join(&e.location)).unwrap();
        for hidden in [
            "service_peers",
            "motor",
            "fuel_mg",
            "90071992547",
            "contacts",
        ] {
            assert!(!raw.contains(hidden));
        }
    }
    source.parts[0].mass_kg += 80.;
    let second = source.publish(dir.path()).unwrap();
    assert_eq!(first.public, second.public);
    assert_ne!(first.restricted, second.restricted);
    let a = Build::verify(&first.restricted, Scope::Restricted).unwrap();
    let b = Build::verify(&second.restricted, Scope::Restricted).unwrap();
    assert_eq!(a.entries["part.tank"], b.entries["part.tank"]);
    assert_ne!(a.entries["part.relay"], b.entries["part.relay"]);
    for rev in [first, second] {
        let loaded = Blueprint::load(&rev.restricted)
            .unwrap()
            .compile(SharedService)
            .unwrap();
        assert_eq!(loaded.physics, rev.physics)
    }
}
#[test]
fn supported_legacy_data_is_upgraded_once_and_unknown_fields_fail_closed() {
    let expected = yard().compile(SharedService).unwrap().physics;
    let legacy = std::str::from_utf8(DOC)
        .unwrap()
        .replace("\"schema\": 1", "\"schema\": 0")
        .replace("primary_radius_m", "radius_m");
    let next = Blueprint::migrate(legacy.as_bytes()).unwrap();
    assert_eq!(next.compile(SharedService).unwrap().physics, expected);
    assert!(Blueprint::migrate(legacy.replace("radius_m", "radius_ft").as_bytes()).is_err());
    assert!(
        Blueprint::migrate(legacy.replace("\"schema\": 0", "\"schema\": 17").as_bytes()).is_err()
    );
}
