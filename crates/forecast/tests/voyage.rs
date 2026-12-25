use gravity_authority::Domain;
use gravity_coupling::fixture;
use gravity_fleet::Access;
use gravity_flight::{Burn, Plan, Power, Vector, Vehicle};
use gravity_forecast::{Cache, Limits, Source, Stage, flight::*};
use gravity_runtime::Id;
use serde_json::json;
const E: i64 = 9_007_199_254_740_993;

fn source(v: &Vehicle) -> Source {
    Source {
        scope: "pilot".into(),
        subject: Id(1),
        generation: Id(2),
        owner_epoch: Id(1),
        config: Id(v.config),
        revision: Id(v.revision),
        rules: "fleet.1".into(),
        content: "test.1".into(),
        at_us: v.now(),
        valid_until_us: v.now() + 500_000,
    }
}
fn plan() -> Plan {
    let burn = |id: &str, start, duration, axis| Burn {
        id: id.into(),
        start_us: E + start,
        duration_us: duration,
        reserve_mg: 1,
        power: Power {
            axis,
            throttle_ppm: 480_003,
        },
    };
    Plan {
        id: "plan".into(),
        legs: [
            burn("a", 1_001_337, 2_125_001, Vector::z()),
            burn("b", 241_381_110, 1_000_020, -Vector::x()),
        ]
        .into(),
    }
}
fn step(dt: i64, edit: Option<Edit>) -> Stage<Edit> {
    Stage {
        at_us: E + dt,
        edit,
    }
}

#[test]
fn ten_minutes_including_non_aligned_starts_and_shared_solver() {
    let mut live = fixture(E, 1, 1, 8, Access::Isolated).unwrap();
    let pilot = &mut live.fleet.ships.get_mut(&1).unwrap().vehicle;
    pilot.arm(plan(), E + 250_000).unwrap();
    let stamp = source(pilot);
    let branch = Flight::from_cut(&bincode::serialize(pilot).unwrap(), None).unwrap();
    let mut cache = Cache::default();
    let path = (1..=60)
        .map(|i| step(i * 10_000_000, None))
        .collect::<Vec<_>>();
    let report = cache
        .run(&stamp, &branch, &path, Limits::default())
        .unwrap();
    let mut table = Domain::new(E, 60, live).unwrap();
    let (mut dr, mut dv) = (0f64, 0f64);
    let mut outcomes = vec![];
    for slot in &report.readings {
        while table.now < slot.at_us {
            let (next, events) = table.propose(&[]).unwrap();
            outcomes.extend(events.events.iter().map(|e| (e.kind.clone(), e.at_us)));
            table = next;
        }
        let actual = &table.model.fleet.ships[&1].vehicle;
        let state = actual.state().unwrap();
        dr = dr.max((slot.position_m - state.r_m).norm());
        dv = dv.max((slot.velocity_m_s - state.v_m_s).norm());
        assert_eq!(slot.fuel_mg, actual.fuel_mg());
    }
    let records = report
        .readings
        .iter()
        .flat_map(|r| r.records.iter().map(|e| (e.state.clone(), e.at_us)))
        .collect::<Vec<_>>();
    assert_eq!(outcomes, records);
    assert_eq!(records.len(), 4);
    println!(
        "{}",
        json!({"case":"ten_minute_free_vs_contact","max_position_m":dr,"max_velocity_m_s":dv,"samples":60,"cuts":36_000,"decisions":records.len(),"work":report.work})
    );
    assert!(dr <= 0.001 && dv <= 0.00001);
    let mut edited = path;
    edited[50].edit = Some(Edit::Feed { enabled: false });
    let alternate = cache
        .run(&stamp, &branch, &edited, Limits::default())
        .unwrap();
    assert_eq!(alternate.reused, 50);
    assert_eq!(alternate.readings[..50], report.readings[..50]);
}

#[test]
fn clipped_manual_deadline_and_pending_cut_identity() {
    let model = fixture(E, 1, 0, 3, Access::Isolated).unwrap();
    let mut pilot = model.fleet.ships[&1].vehicle.clone();
    let path = [step(50_000, None), step(4_000_000, None)];
    let mut c = Cache::default();
    let initial = Flight::new(pilot.clone(), None).unwrap();
    let coast = c
        .run(&source(&pilot), &initial, &path, Limits::default())
        .unwrap();
    assert_eq!(coast.readings[1].spent_mg, 0);
    pilot.arm(plan(), E + 1).unwrap();
    let planned = Flight::new(pilot.clone(), None).unwrap();
    let armed = c
        .run(&source(&pilot), &planned, &path, Limits::default())
        .unwrap();
    assert_eq!(armed.reused, 0);
    assert!(armed.readings[1].spent_mg > 0);
    let mut manual = model.fleet.ships[&1].vehicle.clone();
    assert!(
        manual
            .set_manual(Some(Power {
                axis: Vector::z(),
                throttle_ppm: 1_000_000
            }))
            .unwrap()
    );
    assert!(Flight::new(manual.clone(), None).is_err());
    for dt in [121_332, 220_003] {
        let selected = Flight::new(manual.clone(), Some(E + dt)).unwrap();
        let report = c
            .run(&source(&manual), &selected, &path, Limits::default())
            .unwrap();
        assert_eq!(report.reused, 0);
        assert!(report.readings[0].firing);
        assert!(report.readings[1].deadline_reached && !report.readings[1].firing);
        assert_eq!(report.readings[1].spent_mg, dt as u64);
    }
    assert_eq!(manual.spent_mg(), 0);
    let mut stale = source(&manual);
    stale.at_us += 1;
    assert!(c.run(&stale, &initial, &path, Limits::default()).is_err());
}

#[test]
fn external_change_wins_before_ignition_and_is_conditional() {
    let p = fixture(E, 1, 0, 3, Access::Isolated).unwrap();
    let v = &p.fleet.ships[&1].vehicle;
    let root = Flight::new(v.clone(), None).unwrap();
    let stages = [
        step(0, Some(Edit::Schedule { plan: plan() })),
        step(1_001_337, Some(Edit::Feed { enabled: false })),
        step(250_000_000, None),
    ];
    let mut cache = Cache::default();
    let out = cache
        .run(&source(v), &root, &stages, Limits::default())
        .unwrap();
    assert_eq!(out.readings[1].records[0].state, "SKIPPED");
    assert_eq!(out.readings[2].spent_mg, 0);
    assert!(!v.scheduled());
    assert!(v.connected());
}
