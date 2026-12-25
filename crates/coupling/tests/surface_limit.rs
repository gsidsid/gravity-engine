//! A condition that one craft can reach must never stop the world for the others.
//! Each of these worlds used to refuse its next step, also after a restart.
//! The shipyard world flies the whole descent in gravity-workshop.
use gravity_authority::*;
use gravity_coupling::{Physical, Reference, fixture, rig::beam, traffic::Survey};
use gravity_dynamics::coast;
use gravity_fleet::{
    Access::{Isolated, SharedService},
    Action, Fleet, formation,
};
use gravity_flight::{Burn, Engine, Plan, Power, Vector, Vehicle};

const E: i64 = 9_007_199_254_740_993;
const PLANET_M: f64 = 100_000.;
type World = Domain<Physical>;

fn world(model: Physical) -> World {
    Domain::new(model.reference.epoch, 60, model).unwrap()
}
/// Every step must succeed. A second copy goes through a save on every 20th tick.
fn run(mut world: World, ticks: u64) -> (World, Vec<Event>) {
    let mut copy = world.clone();
    let mut events = vec![];
    for tick in 0..ticks {
        if tick % 20 == 0 {
            copy = bincode::deserialize(&bincode::serialize(&copy).unwrap()).unwrap();
        }
        let (next, effects) = world.propose(&[]).unwrap();
        let (other, same) = copy.propose(&[]).unwrap();
        assert_eq!(effects, same);
        events.extend(effects.events);
        (world, copy) = (next, other);
    }
    assert!(bincode::serialize(&world).unwrap() == bincode::serialize(&copy).unwrap());
    let fleet = &world.model.fleet;
    assert_eq!(fleet.accounted_mg().unwrap(), fleet.fuel_endowment_mg);
    (world, events)
}
fn place(model: &mut Physical, id: u64, r_m: Vector, v_m_s: Vector) {
    let ship = model.fleet.ships.get_mut(&id).unwrap();
    ship.vehicle.set_motion(r_m, v_m_s).unwrap();
}
fn burn(model: &mut Physical, id: u64, axis: Vector, start: i64, us: i64) {
    let leg = Burn {
        id: "leg".into(),
        start_us: E + start,
        duration_us: us,
        reserve_mg: 0,
        power: Power {
            axis,
            throttle_ppm: 1_000_000,
        },
    };
    let plan = Plan {
        id: "burn".into(),
        legs: [leg].into(),
    };
    let ship = model.fleet.ships.get_mut(&id).unwrap();
    ship.vehicle.arm(plan, E + 1).unwrap();
}
/// Mark a craft as destroyed earlier, as an impact would.
fn wreck(model: &mut Physical, id: u64) {
    model.rigs.get_mut(&id).unwrap().failed = true;
    let ship = model.fleet.ships.get_mut(&id).unwrap();
    ship.vehicle.set_feed(false, &mut vec![]).unwrap();
}
fn kinds(events: &[Event], id: u64) -> Vec<&str> {
    let own = events.iter().filter(|e| e.subject == id);
    own.map(|e| e.kind.as_str()).collect()
}

#[test]
fn a_burning_craft_is_lost_beside_an_active_neighbor() {
    let mut p = fixture(E, 2, 0, 4, Isolated).unwrap();
    let height = PLANET_M + 60.;
    let orbit = Vector::y() * (p.reference.mu / height).sqrt();
    place(&mut p, 1, Vector::x() * height, orbit - Vector::x() * 40.);
    place(&mut p, 2, Vector::new(height, 5., 0.), orbit);
    burn(&mut p, 1, -Vector::x(), 100_000, 20_000_000);
    let (near, _) = run(world(p), 12);
    assert_eq!(near.model.active_count(), 2);
    let (end, events) = run(near, 600);

    assert_eq!(
        kinds(&events, 1),
        ["SURFACE_IMPACT", "INTERRUPTED"],
        "the pilot learns of the loss and the ended burn"
    );
    assert!(kinds(&events, 2).is_empty());
    let lost = &end.model.fleet.ships[&1].vehicle;
    assert!(end.model.is_grounded(1) && !end.model.is_active(1));
    assert!(!lost.burning() && !lost.connected() && lost.spent_mg() > 0);
    let rest = lost.state().unwrap();
    assert!((PLANET_M..PLANET_M + 5.).contains(&rest.r_m.norm()));
    let other = end.model.fleet.ships[&2].vehicle.state().unwrap();
    assert!((other.r_m.norm() - height).abs() < 1.);
    assert!(!end.model.rigs[&2].failed);
}

#[test]
fn an_older_wreck_reaches_the_planet_once() {
    let mut p = fixture(E, 2, 0, 4, Isolated).unwrap();
    let height = Vector::x() * (PLANET_M + 200.);
    place(&mut p, 1, height, Vector::new(-60., 400., 0.));
    p.rigs.get_mut(&1).unwrap().spin = Vector::z();
    wreck(&mut p, 1);
    let (end, events) = run(world(p), 900);
    assert_eq!(kinds(&events, 1), ["SURFACE_IMPACT"]);
    assert!(end.model.is_grounded(1));
    assert_eq!(end.model.rigs[&1].spin, Vector::zeros());
}

#[test]
fn a_wreck_can_run_out_of_power() {
    let mut p = fixture(E, 2, 0, 4, Isolated).unwrap();
    let h = p.definitions.get_mut(&1).unwrap();
    h.standby_mw = 17_011;
    h.bus.ports.get_mut(&h.source).unwrap().units = 1_001;
    let rig = h.install(1, false).unwrap();
    p.rigs = [(1, rig.clone()), (2, rig)].into();
    p.rigs.get_mut(&2).unwrap().remainder = 500_000;
    wreck(&mut p, 1);
    let (end, events) = run(world(p), 60);
    assert!(kinds(&events, 1).is_empty());
    assert_eq!(kinds(&events, 2), ["POWER_LOST"]);
    for rig in end.model.rigs.values() {
        assert_eq!((rig.consumed_mj, rig.powered), (1_001, false));
    }
}

/// The electrical share is whole millijoules. Cutting the step at a predicted
/// heat failure changes that share, and the failure can then come earlier.
#[test]
fn overheating_never_falls_inside_a_step() {
    for k in 0..200 {
        let mut p = fixture(E, 1, 0, 1, Isolated).unwrap();
        let h = p.definitions.get_mut(&1).unwrap();
        h.failure_k = 290.5 + (k % 7) as f64 * 0.3;
        h.engine_heat_w_per_n = 0.05;
        h.standby_mw = 90_000 + k * 137;
        h.heat.skin_j_k = 40.;
        h.heat.core_j_k = 1.;
        h.heat.conductance_w_k = 1e7;
        h.heat.radiating_m2 = 0.;
        let rig = h.install(1, false).unwrap();
        p.rigs.insert(1, rig);
        burn(&mut p, 1, Vector::y(), 20_000 + k as i64 * 13, 5_000_000);
        let (_, events) = run(world(p), 90);
        let heat = events.iter().filter(|e| e.kind == "OVERHEAT").count();
        assert_eq!(heat, 1, "case {k}");
    }
}

#[test]
fn a_world_runs_past_one_week() {
    let mut p = fixture(E, 2, 0, 4, Isolated).unwrap();
    let old = 604_800_000_000 - 100_000;
    let orbit = &mut p.reference.orbit;
    let back = -(old as f64) / 1e6;
    let (r, v) = coast(p.reference.mu, orbit.r_m.into(), orbit.v_m_s.into(), back).unwrap();
    (orbit.r_m, orbit.v_m_s) = (r.into(), v.into());
    p.reference.epoch = E - old;
    // Two craft in contact range, so that the solver depends on the origin.
    let lead = p.fleet.ships[&1].vehicle.state().unwrap();
    place(&mut p, 2, lead.r_m + Vector::y() * 6., lead.v_m_s);
    let (end, _) = run(Domain::new(E, 60, p).unwrap(), 600);
    assert_eq!(end.model.active_count(), 2);
    let two = [1, 2].map(|id| end.model.fleet.ships[&id].vehicle.state().unwrap().r_m);
    assert!(((two[0] - two[1]).norm() - 6.).abs() < 0.02);
}

#[test]
fn a_craft_may_climb_into_the_survey_band() {
    let mut p = fixture(E, 2, 1, 4, Isolated).unwrap();
    p.survey = Some(Survey::new(E, 64, 8, p.reference.mu, 7e6).unwrap());
    let below = Vector::x() * (7e6 - 552.);
    place(&mut p, 2, below, Vector::x() * 200.);
    let (end, events) = run(world(p), 600);
    assert_eq!(kinds(&events, 2), ["SURVEY_BAND"]);
    assert!(!end.model.rigs[&2].failed);
    assert_eq!(end.model.survey.unwrap().quiet, 64);
}

/// Positions this large are rounded to about 0.03 mm, more than the solver and
/// the flight model may otherwise disagree. Either the craft or the origin of
/// the contact solver can be the distant one.
#[test]
fn contact_keeps_working_at_astronomical_distances() {
    let near = Vector::new(170_000., -99_000., 31_000.) / 0.9;
    let far = Vector::new(0.6, 0.8, 0.) * 1.5e11 / 0.9;
    let beside = far + Vector::new(3.1, 7.7, 0.);
    for (craft, from) in [(far, beside), (near, far), (near, far / 7.), (far, near)] {
        let mut fleet = formation(E, 2, Isolated).unwrap();
        for (id, ship) in &mut fleet.ships {
            let r = craft + Vector::y() * (*id as f64 * 7.);
            let v = Vector::new(600., 700. - *id as f64, 0.);
            ship.vehicle.set_motion(r, v).unwrap();
        }
        let ship = &fleet.ships[&1].vehicle;
        let mut orbit = ship.state().unwrap();
        orbit.r_m = from;
        orbit.v_m_s += Vector::new(0.371, -0.213, 0.017);
        let origin = Reference {
            epoch: E,
            orbit,
            mu: ship.mu_m3_s2,
        };
        // The solver takes both over once they come close, not at the start.
        let hull = beam(4, 960.).unwrap();
        let rigs = [1, 2].map(|id| (id, hull.install(1, false).unwrap()));
        let p = Physical::new(fleet, origin, [(1, hull)].into(), rigs.into()).unwrap();
        let (end, _) = run(world(p), 300);
        assert_eq!(end.model.active_count(), 2);
    }
}

/// Mass is stored as the full craft less its propellant. For a large hull that
/// can round to just below the mass of the hull itself.
#[test]
fn a_heavy_craft_burns_its_last_propellant() {
    let mut hull = beam(1, 68_719_476_735.7).unwrap();
    hull.engine_heat_w_per_n = 0.;
    let fuel_mg = 500_007;
    let mut fleet = formation(E, 1, Isolated).unwrap();
    let ship = fleet.ships.get_mut(&1).unwrap();
    let mut orbit = ship.vehicle.state().unwrap();
    let dry_kg = hull.dry.mass_properties().unwrap().mass();
    orbit.mass_kg = dry_kg + fuel_mg as f64 / 1e6;
    let engine = Engine {
        flow_mg_s: 1_000_000_000,
        ..ship.vehicle.engine.clone()
    };
    ship.vehicle = Vehicle::new("primary", 1e11, E, orbit, engine, fuel_mg).unwrap();
    assert!(ship.vehicle.dry_kg < dry_kg, "the case must round down");
    let fleet = Fleet::assemble(Isolated, PLANET_M, fleet.ships, fleet.scopes).unwrap();
    let origin = Reference {
        epoch: E,
        orbit,
        mu: 1e11,
    };
    let rig = hull.install(1, true).unwrap();
    let mut p = Physical::new(fleet, origin, [(1, hull)].into(), [(1, rig)].into()).unwrap();
    let ship = p.fleet.ships.get_mut(&1).unwrap();
    let full = Power {
        axis: Vector::y(),
        throttle_ppm: 1_000_000,
    };
    assert!(ship.vehicle.set_manual(Some(full)).unwrap());
    let (end, _) = run(world(p), 60);
    let ship = &end.model.fleet.ships[&1].vehicle;
    assert_eq!((ship.fuel_mg(), ship.spent_mg()), (0, fuel_mg));
}

#[test]
fn a_lost_craft_neither_gives_nor_takes_fuel() {
    let mut p = fixture(E, 2, 0, 4, SharedService).unwrap();
    // The second craft is almost still, 15 m above the first, and falls slowly.
    place(&mut p, 1, Vector::x() * (PLANET_M + 1.), -Vector::x());
    place(&mut p, 2, Vector::x() * (PLANET_M + 18.), Vector::x());
    let (mut world, events) = run(world(p), 2);
    assert_eq!(kinds(&events, 1), ["SURFACE_IMPACT"]);
    for (from, to) in [(1u32, 2u64), (2, 1)] {
        let gift = Action::Donate {
            to,
            recipient_epoch: 1,
            amount_mg: 1_000,
        };
        for (op, outcome) in [(Op::Claim, "CLAIMED"), (Op::Invoke(gift), "UNAVAILABLE")] {
            let entity = u64::from(from);
            let request = Request {
                session: Session {
                    actor: from,
                    id: "helm".into(),
                },
                issue: "lease".into(),
                rtt_us: 0,
                order: Order {
                    id: outcome.into(),
                    slot: Slot { entity, channel: 1 },
                    epoch: 1,
                    config: world.model.fleet.ships[&entity].vehicle.config,
                    lease: "lease".into(),
                    expires_us: world.now + 1_000_000,
                    op,
                },
            };
            let (next, effects) = world.propose(&[Input::Command(request)]).unwrap();
            assert_eq!(effects.receipts[0].outcome, outcome);
            world = next;
        }
    }
    // They were close enough for a transfer all along.
    let [a, b] = [1, 2].map(|id| world.model.fleet.ships[&id].vehicle.state().unwrap());
    assert!((a.r_m - b.r_m).norm() < 20. && (a.v_m_s - b.v_m_s).norm() < 10.);
    assert!(world.model.is_grounded(1) && !world.model.is_grounded(2));
}
