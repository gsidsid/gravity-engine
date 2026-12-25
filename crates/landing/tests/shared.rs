use gravity_authority::{Domain, Input, Op, Order, Request, Sealed, Session};
use gravity_fleet::{Action, flight_slot};
use gravity_landing::{
    Landing,
    example::{EPOCH, RADIUS, SPIN, burn, mission},
};
use gravity_spatial::Vec3;

fn launch(w: &Domain<Landing>) -> [Sealed<Landing>; 2] {
    let ship = &w.model.space.fleet.ships[&1];
    let request = |key: &str, op| {
        Input::Command(Request {
            session: Session {
                actor: ship.owner,
                id: "deck".into(),
            },
            issue: "authority".into(),
            rtt_us: 0,
            order: Order {
                id: key.into(),
                slot: flight_slot(1),
                epoch: ship.epoch,
                config: ship.vehicle.config,
                lease: "authority".into(),
                expires_us: w.now + 1_000_000,
                op,
            },
        })
    };
    [
        request("claim", Op::Claim),
        request(
            "go",
            Op::Invoke(Action::Arm {
                frame: ship.vehicle.frame.clone(),
                engine: ship.vehicle.engine.id.clone(),
                plan: burn("launch", w.now + 500_000, 800_000, 1_000_000),
            }),
        ),
    ]
}

#[test]
fn authority_lands_parks_and_launches_across_restarts() {
    let mut w = Domain::new(EPOCH, 60, mission(3).unwrap()).unwrap();
    let mut reference = Domain::new(EPOCH, 60, w.model.space.clone()).unwrap();
    let mut resumed = w.clone();
    let mut events = vec![];
    let mut checkpoints = 0;
    for tick in 0..720 {
        if tick % 30 == 0 {
            resumed = bincode::deserialize(&bincode::serialize(&w).unwrap()).unwrap();
            resumed.validate().unwrap();
            checkpoints += 1;
        }
        let mut input = vec![];
        if tick == 360 {
            assert!(w.model.landed(1));
            let view = w.model.observe(1, 1).unwrap();
            assert!(view.landed && view.supported && !view.lost);
            assert!(w.model.observe(2, 1).is_err());
            let sample = view
                .forecast(None, &[w.now + 720_000_000, w.now + 3_600_000_000])
                .unwrap();
            for point in sample {
                assert!((point.body.r_m.norm() - RADIUS - 3.5).abs() < 0.001);
                assert_eq!(point.body.v_m_s, (Vec3::z() * SPIN).cross(&point.body.r_m));
                assert_eq!(point.fuel_mg, 24_800_000);
            }
            input.extend(launch(&w));
        }
        let (next, effects) = w.propose(&input).unwrap();
        let (other, replayed) = resumed.propose(&input).unwrap();
        if tick == 360 {
            assert_eq!(
                effects
                    .receipts
                    .iter()
                    .map(|r| r.outcome.as_str())
                    .collect::<Vec<_>>(),
                ["CLAIMED", "SCHEDULED"]
            );
        }
        assert_eq!(effects, replayed);
        let bytes = bincode::serialize(&next).unwrap();
        assert!(
            bytes == bincode::serialize(&other).unwrap(),
            "replay divergence at {tick}"
        );
        resumed = if !effects.events.is_empty() {
            checkpoints += 1;
            bincode::deserialize(&bytes).unwrap()
        } else {
            other
        };
        w = next;
        reference = reference.propose(&[]).unwrap().0;
        for id in [2, 3] {
            assert_eq!(
                reference.model.fleet.ships[&id].vehicle,
                w.model.space.fleet.ships[&id].vehicle
            );
        }
        for e in effects.events {
            if e.subject == 1 {
                events.push(e.kind)
            }
        }
        assert!(!w.model.space.is_active(1) || !w.model.on_surface_solver(1));
        let fleet = &w.model.space.fleet;
        assert_eq!(fleet.accounted_mg().unwrap(), fleet.fuel_endowment_mg);
        w.validate().unwrap();
    }
    println!("checked {checkpoints} restarts, events {events:?}");
    for expected in ["TOUCHDOWN", "PARKED", "LIFTOFF"] {
        assert_eq!(events.iter().filter(|s| *s == expected).count(), 1);
    }
    let vehicle = &w.model.space.fleet.ships[&1].vehicle;
    assert!(!w.model.on_surface_solver(1));
    assert!(vehicle.connected() && vehicle.state().unwrap().r_m.norm() > RADIUS + 25.);
    assert_eq!(
        (vehicle.fuel_mg(), vehicle.spent_mg()),
        (5_600_000, 44_400_000)
    );
    assert_eq!(w.model.space.rigs[&1].consumed_mj, 240_000);
}
