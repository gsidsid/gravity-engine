//! A shared world around a body that is not round.
use gravity_authority::{Domain, Event};
use gravity_coupling::{
    Around, Physical, Reference, Region, Space, breakup::FIRST_WRECK, damage::Wear, fixture,
    rig::beam, traffic::Survey,
};
use gravity_dynamics::{
    Body,
    attractor::{Attractor, Ground},
    coast,
    irregular::{Definition, Irregular, Mesh, Spin},
};
use gravity_fleet::{Access::Isolated, Fleet, formation};
use gravity_flight::{Vector, Vehicle};
use gravity_spatial::{Rotation, canonical};

const E: i64 = 9_007_199_254_740_993;
const MU: f64 = 5000.;

/// Two overlapping balls, turning once in about 26 minutes.
fn rock() -> Irregular {
    let lobes = [
        (Vector::new(1500., 100., 0.), 1700.),
        (Vector::new(-1300., -200., 150.), 1450f64),
    ];
    let mesh = Mesh::star(2, |u| {
        let far = lobes.iter().map(|(c, r)| {
            let d = u.dot(c);
            let inside = d * d - c.norm_squared() + r * r;
            if inside < 0. { 0. } else { d + inside.sqrt() }
        });
        far.fold(0., f64::max)
    });
    Irregular::new(Definition {
        mu_m3_s2: MU,
        mesh: mesh.unwrap(),
        spin: Spin {
            epoch_us: E - 7_000_000_000,
            attitude_xyzw: canonical(&Rotation::from_scaled_axis(Vector::new(0.3, -0.2, 0.9))),
            spin_rad_s: Vector::new(0.1, 0., 1.).normalize() * 4e-3,
            precession_rad_s: Vector::zeros(),
        },
    })
    .unwrap()
}
/// Ground of the waist or of a tip, as far in or out as triangles have their middle.
fn site(body: &Irregular, far: bool) -> Ground {
    let q = body.attitude(E, 0.);
    let shape = body.shape();
    let middles = shape.triangles().iter().map(|t| {
        let sum: Vector = t.iter().map(|&k| shape.vertices_m()[k as usize]).sum();
        sum / 3.
    });
    let order = |a: &Vector, b: &Vector| a.norm().total_cmp(&b.norm());
    let place = if far {
        middles.max_by(order)
    } else {
        middles.min_by(order)
    };
    body.ground(E, q * place.unwrap())
}
/// Ships at these places. The first is the contact origin.
fn ships(places: &[(Vector, Vector)]) -> Physical {
    fleet_of(4, places)
}
fn fleet_of(parts: u32, places: &[(Vector, Vector)]) -> Physical {
    let hull = beam(parts, 960.).unwrap();
    let mut fleet = formation(E, places.len() as u32, Isolated).unwrap();
    for (ship, &(r_m, v_m_s)) in fleet.ships.values_mut().zip(places) {
        let old = &ship.vehicle;
        let body = Body {
            r_m,
            v_m_s,
            mass_kg: old.state().unwrap().mass_kg,
        };
        ship.vehicle =
            Vehicle::new("primary", MU, E, body, old.engine.clone(), old.fuel_mg()).unwrap();
    }
    let reference = Reference {
        epoch: E,
        orbit: fleet.ships[&1].vehicle.state().unwrap(),
        mu: MU,
    };
    let fleet = Fleet::assemble(Isolated, 500., fleet.ships, fleet.scopes).unwrap();
    let rigs = fleet
        .ships
        .keys()
        .map(|&id| (id, hull.install(1, false).unwrap()));
    let rigs = rigs.collect();
    Physical::new(fleet, reference, [(1, hull)].into(), rigs).unwrap()
}
fn at<W: Wear>(world: &Domain<Space<Around<W>>>, id: u64) -> Body {
    world.model.fleet.ships[&id].vehicle.state().unwrap()
}
/// Every step must succeed. A second copy goes through a save on every 20th tick.
fn run<W: Wear>(
    model: Space<Around<W>>,
    ticks: u64,
    mut each: impl FnMut(&Domain<Space<Around<W>>>),
) -> (Domain<Space<Around<W>>>, Vec<Event>) {
    let mut world = Domain::new(E, 60, model).unwrap();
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
        each(&world);
    }
    assert!(bincode::serialize(&world).unwrap() == bincode::serialize(&copy).unwrap());
    (world, events)
}
fn kinds(events: &[Event], id: u64) -> Vec<&str> {
    let own = events.iter().filter(|e| e.subject == id);
    own.map(|e| e.kind.as_str()).collect()
}

#[test]
fn ships_alone_and_in_contact_range_follow_the_real_pull() {
    let body = rock();
    let r = Vector::new(0., 2600., 900.);
    let v = Vector::new(1.1, 0., 0.3);
    let start = [
        (r, v),
        (r + Vector::y() * 6., v),
        (Vector::new(-3900., 100., 0.), Vector::new(0., -0.9, 0.4)),
    ];
    let (end, events) = run(ships(&start).around(body.clone()).unwrap(), 1200, |_| {});
    assert!(events.is_empty());
    assert!(end.model.is_active(1) && end.model.is_active(2) && !end.model.is_active(3));
    let dt = (end.now - E) as f64 / 1e6;
    for (id, (r_m, v_m_s)) in (1..).zip(start) {
        let mass_kg = at(&end, id).mass_kg;
        let from = Body {
            r_m,
            v_m_s,
            mass_kg,
        };
        let direct = body.coast(E, from, dt).unwrap();
        let miss = (at(&end, id).r_m - direct.r_m).norm();
        let (point, _) = coast(MU, r_m.into(), v_m_s.into(), dt).unwrap();
        let shape = (Vector::from(point) - direct.r_m).norm();
        println!("{id}: {miss:.1e} m from one long coast, {shape:.1e} m from a point mass");
        assert!(miss < 1e-6 && shape > 1e-3);
    }
}

#[test]
fn a_craft_is_lost_at_the_real_ground_and_turns_with_it() {
    let body = rock();
    let outer = body.outer_radius_m();
    for far in [false, true] {
        let ground = site(&body, far);
        assert_eq!(ground.point_m.norm() > 0.9 * outer, far);
        // 12 m up, sinking at 4 m/s. The other craft hovers over the same ground.
        let over = |up: f64, sink: f64| {
            let r = ground.point_m + ground.normal * up;
            let turn = body.omega_rad_s(&body.attitude(E, 0.)).cross(&r);
            (r, turn - ground.normal * sink)
        };
        let model = ships(&[over(12., 4.), over(60., -1.)]);
        let mut lost = None;
        let mut mark = None;
        let (end, events) = run(model.around(body.clone()).unwrap(), 900, |world| {
            if !world.model.is_grounded(1) {
                assert!(mark.is_none(), "it left the ground");
                return;
            }
            lost.get_or_insert((world.now - E) as f64 / 1e6);
            let q = body.attitude(world.now, 0.);
            let place = q.inverse_transform_vector(&at(world, 1).r_m);
            let first = *mark.get_or_insert(place);
            assert!((place - first).norm() < 1e-9);
            assert_eq!(world.model.rigs[&1].spin, body.omega_rad_s(&q));
        });
        assert_eq!(kinds(&events, 1), ["SURFACE_IMPACT"]);
        assert!(kinds(&events, 2).is_empty() && !end.model.rigs[&2].failed);
        // The hull reaches about 2 m from its center.
        let lost = lost.unwrap();
        assert!((2.3..2.6).contains(&lost), "{lost}");
        let rest = body.ground(end.now, at(&end, 1).r_m).altitude_m;
        assert!((1.9..2.3).contains(&rest), "{rest}");
        let gone = (at(&end, 1).r_m - ground.point_m).norm();
        println!("lost after {lost:.2} s, {rest:.2} m up, then carried {gone:.1} m");
        assert!(gone > 10.);
    }
}

#[test]
fn a_breakup_goes_on_around_the_body() {
    let body = rock();
    let ground = site(&body, false);
    let r = ground.point_m + ground.normal * 25.;
    let turn = body.omega_rad_s(&body.attitude(E, 0.)).cross(&r);
    // They meet near one end of each, some way above the waist and sinking.
    let place = |side: f64| {
        let v = turn - ground.normal * 2. - Vector::y() * (side * 4.);
        (r + Vector::new(side * 1.5, side * 2.1, 0.), v)
    };
    let mut model = fleet_of(32, &[place(-0.5), place(0.5)]).with_damage();
    for rig in model.rigs.values_mut() {
        rig.spin = Vector::new(0.4, 0.1, -0.3);
    }
    let mut wrecks = 0;
    let (mut end, events) = run(model.around(body.clone()).unwrap(), 1500, |world| {
        let all = world.model.wear().damage().unwrap().wreckage();
        wrecks = wrecks.max(all.wrecks().len());
        for (&id, w) in all.wrecks() {
            assert!(id >= FIRST_WRECK);
            assert!(body.ground(world.now, w.body.r_m).altitude_m > 0.);
        }
    });
    let left = end.model.wear().damage().unwrap().wreckage().wrecks().len();
    println!("{wrecks} wrecks, {left} left, {:?}", kinds(&events, 1));
    assert!(wrecks > 0 && left == 0, "all wrecks fall to the ground");
    assert!(end.model.is_grounded(1) && end.model.is_grounded(2));
    end.model.scrap(1).unwrap();
    assert!(end.propose(&[]).is_ok());
}

#[test]
fn only_a_world_that_fits_the_body_goes_around_it() {
    let body = rock();
    let far = (Vector::x() * 9000., Vector::y() * 0.7);
    let other = Irregular::new(Definition {
        mu_m3_s2: MU * 1.01,
        ..body.definition().clone()
    });
    assert!(ships(&[far]).around(other.unwrap()).is_err());
    let mut surveyed = fixture(E, 2, 0, 4, Isolated).unwrap();
    surveyed.survey = Some(Survey::new(E, 64, 8, surveyed.reference.mu, 7e6).unwrap());
    assert!(surveyed.around(body.clone()).is_err());
    // The round planet of these ships has a radius of 500 m.
    let low = (Vector::x() * 505., -Vector::x() * 4.);
    let mut lost = Domain::new(E, 60, ships(&[low])).unwrap();
    for _ in 0..120 {
        lost = lost.propose(&[]).unwrap().0;
    }
    assert!(lost.model.is_grounded(1));
    assert!(lost.model.around(body.clone()).is_err());
    let world = ships(&[far]).around(body.clone()).unwrap();
    assert!(world.around(body.clone()).is_err());
}

#[test]
fn a_ship_from_a_round_world_joins_in_the_middle_of_its_coast() {
    let body = rock();
    let start = [
        (Vector::x() * 9000., Vector::y() * 0.7),
        (Vector::x() * 9500., Vector::y() * 0.7),
    ];
    let mut round = Domain::new(E, 60, ships(&start)).unwrap();
    let mut world = Domain::new(E, 60, ships(&start[..1]).around(body).unwrap()).unwrap();
    for _ in 0..30 {
        round = round.propose(&[]).unwrap().0;
        world = world.propose(&[]).unwrap().0;
    }
    let (ship, rig) = round.model.withdraw(2).unwrap();
    let before = ship.vehicle.state().unwrap();
    world.model.install(2, ship, rig).unwrap();
    assert_eq!(at(&world, 2).r_m, before.r_m);
    world = world.propose(&[]).unwrap().0;
    assert!((at(&world, 2).r_m - before.r_m).norm() < 0.1);
}

/// Regions carry craft along two-body orbits, so nothing may cross around the body.
#[test]
fn craft_around_the_body_stay_in_one_region() {
    let start = [
        (Vector::x() * 9000., Vector::y() * 0.7),
        (Vector::x() * 9500., Vector::y() * 0.7),
    ];
    let round = Domain::new(E, 60, ships(&start)).unwrap();
    round.may_depart(&[2], false).unwrap();
    let world = Domain::new(E, 60, ships(&start).around(rock()).unwrap()).unwrap();
    let why = "regions need a round planet";
    assert_eq!(world.may_depart(&[2], false).unwrap_err(), why);
    let orbit = world.model.centre(&[2]).unwrap();
    assert_eq!(world.model.along(E, orbit).err().unwrap(), why);
    let region = Region {
        world: &world.model,
        universe_us: E,
        rate: 1.,
        sky: true,
        left: false,
    };
    assert_eq!(region.sees(&region).err().unwrap(), why);
}
