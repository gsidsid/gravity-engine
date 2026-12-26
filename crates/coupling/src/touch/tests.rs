use super::*;
use gravity_authority::Domain;
use gravity_fleet::{Access, Ship};
use gravity_flight::{Engine, Power, Vehicle};

const E: i64 = 9_007_199_254_740_993;
const MU: f64 = 1e11;
const PRIMARY: Primary = Primary {
    mu_m3_s2: MU,
    radius_m: 100_000.,
};

/// The same seed always gives the same values.
struct Draw(u64);
impl Draw {
    fn unit(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut x = self.0;
        x = (x ^ (x >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        x = (x ^ (x >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        ((x ^ (x >> 31)) >> 11) as f64 / (1u64 << 53) as f64
    }
    fn below(&mut self, n: usize) -> usize {
        (self.unit() * n as f64) as usize
    }
    fn within(&mut self, size: f64) -> Vec3 {
        Vec3::from_fn(|_, _| (self.unit() * 2. - 1.) * size)
    }
    fn direction(&mut self) -> Vec3 {
        self.within(1.).try_normalize(1e-6).unwrap_or(Vec3::x())
    }
}

/// Craft of 60 kg to 9 t near one point of an orbit. Some fly at each other, and in every
/// other world they stand in a row, so that a hit can throw one at the next.
fn world(draw: &mut Draw, parts: u32) -> Physical {
    let dry = [960., 60., 9_000.];
    let definitions: BTreeMap<u64, Hardware> = (1..)
        .zip(dry.map(|kg| rig::beam(parts, kg).unwrap()))
        .collect();
    let height = [101_000., 200_000.][draw.below(2)];
    let centre = (Vec3::x() * height, Vec3::y() * (MU / height).sqrt());
    let size = [60., 400., 2_500.][draw.below(3)];
    let speed = [2., 40., 400., 4_000.][draw.below(4)];
    let flow = [1_000_000, 10_000][draw.below(2)];
    let n = 3 + draw.below(8);
    let along = (draw.below(2) == 0).then(|| draw.direction());
    let mut at = Vec3::zeros();
    let places: Vec<_> = (0..n)
        .map(|_| match along {
            Some(along) => {
                at += along * (30. + draw.unit() * size / 8.);
                at + draw.within(0.1)
            }
            None => draw.within(size),
        })
        .collect();
    let (mut ships, mut rigs) = (BTreeMap::new(), BTreeMap::new());
    for (i, place) in places.iter().enumerate() {
        let hardware = 1 + draw.below(3) as u64;
        let aim = places[draw.below(n)] - place;
        let way = match (along, draw.below(4)) {
            (Some(along), _) if i == 0 => along * 2.,
            (Some(_), 1..) | (None, 0) => Vec3::zeros(),
            (_, 1) => draw.direction(),
            _ => aim.try_normalize(1e-6).unwrap_or(Vec3::x()),
        };
        let body = Body {
            r_m: centre.0 + place,
            v_m_s: centre.1 + way * speed * draw.unit(),
            mass_kg: dry[hardware as usize - 1] + 40.,
        };
        let engine = Engine {
            id: "main".into(),
            flow_mg_s: flow,
            exhaust_m_s: 3_000.,
            capacity_mg: 80_000_000,
        };
        let id = i as u64 + 1;
        let ship = Ship {
            owner: id as u32,
            epoch: 1,
            vehicle: Vehicle::new("primary", MU, E, body, engine, 40_000_000).unwrap(),
            service: Default::default(),
            beacon_w: 1.,
        };
        ships.insert(id, ship);
        let mut rig = definitions[&hardware].install(hardware, false).unwrap();
        let spin = [0., 0.2, 20.][draw.below(3)];
        rig.spin = draw.within(spin);
        rigs.insert(id, rig);
    }
    let fleet = Fleet::assemble(
        Access::SharedService,
        PRIMARY.radius_m,
        ships,
        BTreeMap::new(),
    );
    let orbit = Body {
        r_m: centre.0,
        v_m_s: centre.1,
        mass_kg: 1.,
    };
    let reference = Reference {
        epoch: E,
        orbit,
        mu: MU,
    };
    Physical::new(fleet.unwrap(), reference, definitions, rigs).unwrap()
}
/// Every pilot thrusts fully toward the nearest craft of another group.
fn steer<W: Wear>(world: &mut Space<W>, group: &BTreeMap<u64, usize>) {
    let place = |s: &Ship| s.vehicle.state().unwrap().r_m;
    let all: Vec<_> = world
        .fleet
        .ships
        .iter()
        .map(|(&i, s)| (i, place(s)))
        .collect();
    for (&id, own) in group {
        let ship = world.fleet.ships.get_mut(&id).unwrap();
        if !ship.vehicle.connected() || ship.vehicle.fuel_mg() == 0 {
            continue;
        }
        let from = place(ship);
        let others = all.iter().filter(|(i, _)| group[i] != *own);
        let near = others.map(|(_, r)| r - from);
        let near = near.min_by(|a, b| a.norm().total_cmp(&b.norm()));
        let axis = near.and_then(|d| d.try_normalize(1e-6));
        let power = axis.map(|axis| Power {
            axis,
            throttle_ppm: 1_000_000,
        });
        ship.vehicle.set_manual(power).unwrap();
    }
}

/// Heat destroys a part somewhere, which cuts a ship in two.
fn burn<W: Wear>(world: &mut Space<W>, draw: &mut Draw) {
    let id = 1 + draw.below(world.rigs.len()) as u64;
    let parts = world.rigs[&id].cells.len();
    if let Some(all) = world.wear.damage_mut() {
        let part = draw.below(parts);
        all.open(id, parts, 3_000.).burn_through(part);
    }
}

#[derive(Debug, Default)]
struct Seen {
    contacts: usize,
    /// Between craft that only a collision with others brought together.
    indirect: usize,
    /// Pairs in different groups, over all ticks.
    apart: usize,
    /// Wrecks that broke off.
    pieces: usize,
    /// The least room that such a pair had left, beyond the promised one.
    room_m: f64,
}
/// Runs random worlds on the real solver and checks every tick of the time ahead.
fn watch<W: Wear>(seeds: std::ops::Range<u64>, parts: u32, make: fn(Physical) -> Space<W>) -> Seen {
    let mut seen = Seen {
        room_m: f64::MAX,
        ..Default::default()
    };
    for seed in seeds {
        let mut draw = Draw(seed);
        let start = make(world(&mut draw, parts));
        let ahead = start.ahead([0.5, 1., 2.][draw.below(3)]);
        let craft = start.craft().unwrap();
        let groups = start.groups(ahead).unwrap();
        let group: BTreeMap<u64, usize> = (0..)
            .zip(&groups)
            .flat_map(|(k, g)| g.ids.iter().map(move |&id| (id, k)))
            .collect();
        assert_eq!(group.len(), craft.len());
        let direct = |[a, b]: [u64; 2]| {
            let pair = [a, b].map(|id| craft[id as usize - 1]);
            touch(&pair, PRIMARY, ahead).unwrap().len() == 1
        };
        let mut d = Domain::new(E, 60, start).unwrap();
        let mut pairs = BTreeSet::new();
        // A piece belongs to the group of its ship.
        let mut family = group.clone();
        for tick in 0..(ahead.seconds * 60.) as u64 {
            if tick % 6 == 0 {
                steer(&mut d.model, &group);
            }
            if tick % 10 == 0 {
                burn(&mut d.model, &mut draw);
            }
            d = d.propose(&[]).unwrap().0;
            for (&id, w) in d
                .model
                .wear
                .damage()
                .iter()
                .flat_map(|d| d.wreckage().wrecks())
            {
                family.insert(id, group[&w.ship.unwrap()]);
            }
            for pair in &d.model.incident {
                let [a, b] = pair.map(|id| family[&id]);
                assert_eq!(a, b, "seed {seed} tick {tick}: missed contact of {pair:?}");
                pairs.insert(*pair);
            }
            let up = craft.iter().filter(|c| !d.model.is_grounded(c.id));
            let up: Vec<_> = up
                .map(|c| (c, d.model.fleet.ships[&c.id].vehicle.state().unwrap().r_m))
                .collect();
            for (i, (a, x)) in up.iter().enumerate() {
                for (b, y) in &up[i + 1..] {
                    if group[&a.id] != group[&b.id] {
                        let room = (x - y).norm() - a.radius_m - b.radius_m - CLOSE_M;
                        assert!(room > 0., "seed {seed} tick {tick}: {} {}", a.id, b.id);
                        seen.room_m = seen.room_m.min(room);
                        seen.apart += 1;
                    }
                }
            }
        }
        seen.contacts += pairs.len();
        let whole = |p: &[u64; 2]| p.iter().all(|id| group.contains_key(id));
        let whole = pairs.into_iter().filter(whole);
        seen.indirect += whole.filter(|p| !direct(*p)).count();
        seen.pieces += family.len() - group.len();
    }
    seen
}
#[test]
fn no_contact_of_the_real_solver_is_missed() {
    let parts = std::thread::scope(|s| {
        let runs = [0, 1, 2, 3].map(|k| s.spawn(move || watch(k * 250..(k + 1) * 250, 2, |w| w)));
        runs.map(|r| r.join().unwrap())
    });
    println!("{parts:#?}");
    let sum = |f: fn(&Seen) -> usize| parts.iter().map(f).sum::<usize>();
    // Without these the test would show nothing.
    assert!(sum(|s| s.contacts) > 300);
    assert!(sum(|s| s.indirect) > 10);
    assert!(sum(|s| s.apart) > 50_000);
}
#[test]
fn no_piece_of_a_broken_ship_reaches_another_group() {
    let parts = std::thread::scope(|s| {
        let runs = [0, 1, 2, 3]
            .map(|k| s.spawn(move || watch(k * 60..(k + 1) * 60, 16, |w| w.with_damage())));
        runs.map(|r| r.join().unwrap())
    });
    println!("{parts:#?}");
    let sum = |f: fn(&Seen) -> usize| parts.iter().map(f).sum::<usize>();
    assert!(sum(|s| s.contacts) > 100);
    assert!(sum(|s| s.pieces) > 100);
}

/// A craft of 1 t and 2 m that no engine moves.
fn stone(id: u64, r_m: Vec3, v_m_s: Vec3) -> Craft {
    Craft {
        id,
        body: Body {
            r_m: Vec3::x() * 200_000. + r_m,
            v_m_s,
            mass_kg: 1_000.,
        },
        dry_kg: 1_000.,
        radius_m: 2.,
        thrust_m_s2: 0.,
        rim_m_s: 0.,
        touches: false,
        held: false,
        grounded: false,
        wreck: false,
        parts: 8,
        shapes: 8,
        thin_m: 0.25,
    }
}
fn sorted(craft: &[Craft], seconds: f64, fragment_m_s: f64) -> Vec<Vec<u64>> {
    let ahead = Ahead {
        seconds,
        fragment_m_s,
    };
    let groups = touch(craft, PRIMARY, ahead).unwrap();
    groups.into_iter().map(|g| g.ids).collect()
}
#[test]
fn speed_thrust_and_pieces_each_bring_craft_together() {
    let zero = Vec3::zeros();
    let far = stone(2, Vec3::y() * 100., zero);
    let mut a = stone(1, zero, zero);
    assert_eq!(sorted(&[a, far], 5., 0.).len(), 2);
    a.body.v_m_s = Vec3::y() * 20.;
    assert_eq!(sorted(&[a, far], 5., 0.).len(), 1);
    assert_eq!(sorted(&[a, far], 2., 0.).len(), 2);
    // Away from each other is no reason, however fast.
    a.body.v_m_s = Vec3::y() * -2_000.;
    assert_eq!(sorted(&[a, far], 5., 0.).len(), 2);
    a.body.v_m_s = zero;
    a.thrust_m_s2 = 10.;
    assert_eq!(sorted(&[a, far], 5., 0.).len(), 1);
    // Only a craft that meets another breaks, and then its pieces reach a third.
    let hit = stone(3, Vec3::z() * 5., zero);
    let a = stone(1, zero, zero);
    assert_eq!(sorted(&[a, far], 5., 50.).len(), 2);
    assert_eq!(sorted(&[a, far, hit], 5., 0.), [vec![1, 3], vec![2]]);
    assert_eq!(sorted(&[a, far, hit], 5., 50.).len(), 1);
}
#[test]
fn a_fast_visitor_does_not_drag_in_everybody_around_a_docked_pair() {
    let zero = Vec3::zeros();
    let docked = [stone(1, zero, zero), stone(2, Vec3::z() * 4., zero)];
    let visitor = stone(3, Vec3::y() * -9_900., Vec3::y() * 2_000.);
    let bystander = stone(4, Vec3::z() * 1_500., zero);
    let all = [docked[0], docked[1], visitor, bystander];
    assert_eq!(sorted(&all, 5., 0.), [vec![1, 2, 3], vec![4]]);
}
/// Two paths are traced back from the point where they cross. Seen from the start they
/// often miss each other by far, and only gravity brings them together.
#[test]
fn paths_that_only_gravity_brings_together_are_found() {
    let mut bent = 0;
    for seed in 0..500 {
        let mut draw = Draw(seed);
        let seconds = 5. + 55. * draw.unit();
        let place = Vec3::x() * (110_000. + 90_000. * draw.unit());
        let speed = (MU / place.norm()).sqrt();
        let craft = [1, 2].map(|id| {
            let v = Vec3::y() * speed + draw.within(500.);
            let (r, v) = coast(MU, place.into(), v.into(), -seconds).unwrap();
            stone(id, Vec3::from(r) - Vec3::x() * 200_000., v.into())
        });
        assert_eq!(sorted(&craft, seconds * 1.001, 0.).len(), 1, "seed {seed}");
        let [a, b] = craft.map(|c| c.body);
        let straight = (a.r_m - b.r_m) + (a.v_m_s - b.v_m_s) * seconds;
        bent += usize::from(straight.norm() > 100.);
    }
    assert!(bent > 100, "{bent}");
}
/// Without friction or loss, and with every blow aimed to speed up one craft, its speed
/// comes close to the bound and never passes it.
#[test]
fn no_chain_of_collisions_is_faster_than_the_bound() {
    let now = Tide::new(1e-3, 1e-6);
    let mut closest = 0f64;
    for seed in 0..500 {
        let mut draw = Draw(seed);
        let craft: Vec<_> = (0..2 + draw.below(8) as u64)
            .map(|id| {
                let mut c = stone(id, Vec3::zeros(), draw.within(100.));
                c.dry_kg = 50. + 5_000. * draw.unit().powi(3);
                c.body.mass_kg = c.dry_kg;
                c
            })
            .collect();
        let all = craft.iter().map(Cluster::new);
        let all = all.reduce(|a, b| a.with(&b)).unwrap();
        let mut v: Vec<_> = craft.iter().map(|c| c.body.v_m_s).collect();
        for blow in 0..200 {
            let other = 1 + blow % (craft.len() - 1);
            let (m, n) = (craft[0].dry_kg, craft[other].dry_kg);
            let gap = v[other] - v[0];
            // Of a few directions the one that leaves the first craft fastest.
            let after = |axis: &Vec3| axis * (2. * n / (m + n) * gap.dot(axis));
            let axes: Vec<_> = (0..8).map(|_| draw.direction().normalize()).collect();
            let faster = |axis: &&Vec3| (v[0] + after(axis) - all.v_m_s).norm();
            let best = axes.iter().max_by(|a, b| faster(a).total_cmp(&faster(b)));
            let push = after(best.unwrap());
            if (v[0] + push - all.v_m_s).norm() > (v[0] - all.v_m_s).norm() {
                v[0] += push;
                v[other] -= push * (m / n);
            }
            for (c, v) in craft.iter().zip(&v) {
                let off = (v - c.body.v_m_s).norm();
                let bound = all.stray(c, &now, 0.);
                assert!(off <= bound * (1. + 1e-9), "seed {seed}: {off} {bound}");
            }
        }
        let limit = (all.energy / craft[0].dry_kg).sqrt();
        closest = closest.max((v[0] - all.v_m_s).norm() / limit);
    }
    assert!(closest > 0.9, "{closest}");
}
/// The order of the input and the direction of the sweep change nothing.
#[test]
fn groups_depend_only_on_the_world() {
    let mut mixed = 0;
    for seed in 0..60 {
        let mut draw = Draw(seed);
        let size = 300. + 10. * seed as f64;
        let craft: Vec<_> = (1..=300)
            .map(|id| {
                let r = draw.within(size).component_mul(&Vec3::new(3., 1., 0.3));
                Craft {
                    thrust_m_s2: 10. * draw.unit(),
                    ..stone(id, r, draw.within(30.))
                }
            })
            .collect();
        let groups = sorted(&craft, 2., 10.);
        mixed += usize::from((20..295).contains(&groups.len()));
        let turned: Vec<_> = craft
            .iter()
            .rev()
            .map(|c| {
                let turn = |v: Vec3| Vec3::new(v.y, v.z, v.x);
                let mut c = *c;
                (c.body.r_m, c.body.v_m_s) = (turn(c.body.r_m), turn(c.body.v_m_s));
                c
            })
            .collect();
        assert_eq!(sorted(&turned, 2., 10.), groups, "seed {seed}");
    }
    println!("{mixed} mixed");
    assert!(mixed > 10, "{mixed}");
}
#[test]
fn a_group_in_contact_leaves_only_as_a_whole_and_joins_nobody() {
    let mut start = fixture(E, 4, 0, 4, Access::SharedService).unwrap();
    let orbit = start.reference.orbit;
    for (id, side) in [(1, -1.), (2, 1.)] {
        let ship = start.fleet.ships.get_mut(&id).unwrap();
        let (at, speed) = (Vec3::y() * (2. * side), Vec3::y() * -side);
        let to = (orbit.r_m + at, orbit.v_m_s + speed);
        ship.vehicle.set_motion(to.0, to.1).unwrap();
    }
    let ahead = Ahead {
        seconds: 2.,
        fragment_m_s: 0.,
    };
    let mut d = Domain::new(E, 60, start).unwrap();
    // The solver computes them some time before they touch. Until then they are free.
    let mut near = 0;
    while d.model.incident.is_empty() {
        assert!(d.tick < 300, "they never touch");
        let groups = d.model.groups(ahead).unwrap();
        assert!(groups.iter().all(|g| !g.in_contact()));
        near += usize::from(d.model.is_active(1));
        d.may_depart(&[1], true).unwrap();
        d = d.propose(&[]).unwrap().0;
    }
    assert!(near > 0);
    let groups = d.model.groups(ahead).unwrap();
    let ids: Vec<_> = groups.iter().map(|g| g.ids.clone()).collect();
    assert_eq!(ids, [vec![1, 2], vec![3], vec![4]]);
    for g in &groups {
        d.may_depart(&g.ids, false).unwrap();
        assert_eq!(g.in_contact(), d.may_depart(&g.ids, true).is_err());
        assert_eq!(g.in_contact(), d.may_depart(&g.ids[..1], false).is_err());
    }
    // A world that was just loaded gives the same answer.
    let saved = bincode::serialize(&d.model).unwrap();
    let loaded: Physical = bincode::deserialize(&saved).unwrap();
    assert_eq!(loaded.groups(ahead).unwrap(), groups);
}
#[test]
fn a_ship_that_only_touches_a_wreck_returns() {
    let start = fixture(E, 3, 0, 16, Access::SharedService).unwrap();
    let mut d = Domain::new(E, 60, start.with_damage()).unwrap();
    let exhaust_m_s = d.model.fleet.ships[&1].vehicle.engine.exhaust_m_s;
    let all = d.model.wear.damage_mut().unwrap();
    all.open(1, 16, exhaust_m_s).burn_through(7);
    d = d.propose(&[]).unwrap().0;
    let wrecks = d.model.wear.wreckage().wrecks();
    let wreck = *wrecks.keys().next().expect("nothing broke off");
    let to = d.model.wear.wreckage().wrecks()[&wreck].body;
    let ship = &mut d.model.fleet.ships.get_mut(&1).unwrap().vehicle;
    let r_m = ship.state().unwrap().r_m;
    let along = (to.r_m - r_m).normalize();
    ship.set_motion(r_m, to.v_m_s + along * 0.2).unwrap();
    while d.model.incident.is_empty() {
        assert!(d.tick < 1_200, "it never reached the wreck");
        d = d.propose(&[]).unwrap().0;
    }
    let ahead = d.model.ahead(1.);
    let groups = d.model.groups(ahead).unwrap();
    let group = groups.iter().find(|g| g.ids.contains(&1)).unwrap();
    assert!(group.wrecks.contains(&wreck) && !group.in_contact());
    // Its cost is that of a contact all the same.
    assert!(group.now_us > 100.);

    // With a wreck between them, two ships are in one contact.
    let mut between = d.model.clone();
    between.incident = [[2, wreck], [3, wreck]].into();
    assert_eq!(between.fights(), [2, 3, wreck].into());
    between.incident = [[2, wreck]].into();
    assert!(between.fights().is_empty());

    let region = d.model.region(d.now, &[1]).unwrap();
    let mut sky = Domain::new(d.now, 60, region).unwrap();
    d.may_depart(&[1], true).unwrap();
    // A wreck that was destroyed since the plan stops nobody.
    let mut ids = group.ids.clone();
    let gone = wreck + 1_000;
    assert!(d.may_depart(&[gone], true).is_err());
    ids.push(gone);
    d.model.region(d.now, &ids).unwrap();
    let (cargo, _) = d.model.depart(&ids, true).unwrap();
    d.model.validate(d.now).unwrap();
    sky.model.admit(&cargo, d.now, sky.now).unwrap();
    let ships = group.ids.len() - group.wrecks.len();
    assert_eq!(sky.model.size(&sky.model.members()), ships);
    assert!(sky.model.members().contains(&wreck));
    for _ in 0..60 {
        sky = sky.propose(&[]).unwrap().0;
    }
    sky.validate().unwrap();
}
#[test]
fn nonsense_is_refused() {
    let a = stone(1, Vec3::zeros(), Vec3::zeros());
    let ahead = Ahead {
        seconds: 1.,
        fragment_m_s: 0.,
    };
    let refused = |craft: &[Craft], ahead| touch(craft, PRIMARY, ahead).is_err();
    assert!(!refused(&[a], ahead) && !refused(&[], ahead));
    assert!(refused(&[a, a], ahead));
    let lost = stone(2, Vec3::repeat(f64::NAN), Vec3::zeros());
    assert!(refused(&[a, lost], ahead));
    for (seconds, fragment_m_s) in [(0., 0.), (f64::NAN, 0.), (1., -1.), (1., f64::INFINITY)] {
        let ahead = Ahead {
            seconds,
            fragment_m_s,
        };
        assert!(refused(&[a], ahead));
    }
}

const RULES: Rules = Rules {
    tick_us: 16_667.,
    wait_us: 3_000_000,
};
fn load(ids: impl IntoIterator<Item = u64>, tick_us: f64) -> Load {
    Load {
        ids: ids.into_iter().collect(),
        tick_us,
    }
}
/// From here on they are wrecks.
const WRECK: u64 = 1_000;
fn pack(ids: &[u64], held: &[u64], now_us: f64, touching_us: f64) -> Group {
    Group {
        wrecks: ids.iter().copied().filter(|&id| id >= WRECK).collect(),
        ids: ids.into(),
        held: held.into(),
        now_us,
        touching_us,
    }
}
fn first(sky: &Load, regions: &[(&str, Load)], groups: &[Group]) -> Vec<Order> {
    let regions = regions.iter().map(|(n, l)| (n.to_string(), l.clone()));
    let memory = Memory::default();
    decide(&memory, 0, sky, &regions.collect(), groups, &RULES)
        .unwrap()
        .1
}
fn split(ids: &[u64], into: Option<&str>) -> Order {
    Order::Split {
        ids: ids.into(),
        into: into.map(Into::into),
    }
}
fn merge(region: &str, ids: &[u64]) -> Order {
    Order::Merge {
        region: region.into(),
        ids: ids.into(),
    }
}
#[test]
fn a_group_leaves_the_sky_only_if_it_would_not_fit() {
    let docking = pack(&[1, 2], &[], 10., 1_000.);
    let fight = pack(&[3, 4, 5], &[], 15., 40_000.);
    let sky = load(1..=6, 3_000.);
    assert_eq!(first(&sky, &[], std::slice::from_ref(&docking)), []);
    let both = [docking.clone(), fight.clone()];
    assert_eq!(first(&sky, &[], &both), [split(&[3, 4, 5], None)]);
    // It also leaves while it touches, as a whole.
    let begun = pack(&[3, 4, 5], &[4, 5], 20_000., 40_000.);
    let slow = load(1..=6, 25_000.);
    // Some touch gently while others come fast, which the measured time doesn't show yet.
    let calm = pack(&[3, 4, 5], &[3, 4, 5], 40_000., 40_000.);
    let early = first(&load(1..=6, 3_000.), &[], &[calm]);
    assert_eq!(early, [split(&[3, 4, 5], None)]);
    let both = [docking, begun];
    assert_eq!(first(&slow, &[], &both), [split(&[3, 4, 5], None)]);
}
#[test]
fn small_groups_share_a_region() {
    let groups: Vec<_> = (0..40)
        .map(|k| pack(&[2 * k + 1, 2 * k + 2], &[], 10., 1_000.))
        .collect();
    let orders = first(&load(1..=80, 2_000.), &[], &groups);
    // 2 ms + 40 * 0.99 ms need 25 ms less. At most 16 groups fit in one region.
    let sizes: Vec<_> = orders
        .iter()
        .map(|o| match o {
            Order::Split { ids, into: None } => ids.len() / 2,
            _ => panic!("{o:?}"),
        })
        .collect();
    assert_eq!(sizes, [16, 9]);
}
#[test]
fn wrecks_go_where_ships_need_them() {
    let sky = load([1, 2, WRECK, WRECK + 1], 20_000.);
    // Too heavy for a tick, but nobody is there.
    let alone = pack(&[WRECK, WRECK + 1], &[], 10., 30_000.);
    let ships = [1, 2].map(|id| pack(&[id], &[], 10., 10.));
    let groups = [alone, ships[0].clone(), ships[1].clone()];
    assert_eq!(first(&sky, &[], &groups), []);
    // Nor do ships have to leave because of them.
    let sky = load([1, 2, 3, 4, WRECK, WRECK + 1], 3_000.);
    let heavy = pack(&[WRECK, WRECK + 1], &[], 10., 90_000.);
    let pairs = [[1, 2], [3, 4]].map(|ids| pack(&ids, &[], 10., 100.));
    let groups = [heavy, pairs[0].clone(), pairs[1].clone()];
    assert_eq!(first(&sky, &[], &groups), []);
    // A ship doesn't enter a slow region because of a wreck.
    let regions = [("a", load([2, WRECK], 10.))];
    let passing = [pack(&[1, WRECK], &[], 10., 100.)];
    let orders = first(&load([1], 10.), &regions, &passing);
    assert_eq!(orders, [merge("a", &[WRECK])]);
    // Unless that wreck is in a fight there.
    let fight = [pack(&[1, 2, WRECK], &[2, WRECK], 10., 100.)];
    let orders = first(&load([1], 10.), &regions, &fight);
    assert_eq!(orders, [split(&[1], Some("a"))]);
    // Ships count for more than wrecks, and a wreck that ships could hit comes to them.
    let regions = [
        ("a", load([1, 2], 10.)),
        ("b", load([3, WRECK, WRECK + 1, WRECK + 2], 10.)),
    ];
    let all = [1, 2, 3, WRECK, WRECK + 1, WRECK + 2];
    let group = pack(&all, &[], 10., 100.);
    let orders = first(&load([], 0.), &regions, &[group]);
    assert_eq!(orders, [merge("b", &[3, WRECK, WRECK + 1, WRECK + 2])]);
}
#[test]
fn craft_that_can_touch_come_together() {
    let sky = load([1, 2], 1_000.);
    let regions = [("a", load([3, 4], 1_000.)), ("b", load([5], 1_000.))];
    let all = |held: &[u64]| [pack(&[1, 3, 4, 5], held, 10., 100.)];
    // They meet where most of them are, or where the contact is.
    let to_a = [split(&[1], Some("a")), merge("b", &[5])];
    assert_eq!(first(&sky, &regions, &all(&[])), to_a);
    assert_eq!(first(&sky, &regions, &all(&[3])), to_a);
    let to_b = [split(&[1], Some("b")), merge("a", &[3, 4])];
    assert_eq!(first(&sky, &regions, &all(&[5])), to_b);
    let to_sky = [merge("a", &[3, 4]), merge("b", &[5])];
    assert_eq!(first(&sky, &regions, &all(&[1])), to_sky);
    assert_eq!(first(&sky, &regions, &all(&[1, 5])), []);
    // Someone is on the way.
    assert_eq!(
        first(&sky, &regions, &[pack(&[1, 3, 9], &[], 10., 100.)]),
        []
    );
}
/// A region in which two craft go in and out of reach at every look.
#[test]
fn a_group_on_the_edge_does_not_go_back_and_forth() {
    let together = [pack(&[1, 2], &[], 10., 40_000.)];
    let apart = [pack(&[1], &[], 5., 5.), pack(&[2], &[], 5., 5.)];
    let (mut inside, mut memory, mut moves) = (false, Memory::default(), vec![]);
    let mut look = |now_us: i64, near: bool| {
        let (sky, regions) = if inside {
            let region = ("a".to_string(), load([1, 2], 1_000.));
            (load([], 1_000.), [region].into())
        } else {
            (load([1, 2], 1_000.), BTreeMap::new())
        };
        let groups: &[Group] = if near { &together } else { &apart };
        let (next, orders) = decide(&memory, now_us, &sky, &regions, groups, &RULES).unwrap();
        memory = next;
        if !orders.is_empty() {
            assert_eq!(orders.len(), 1);
            inside = !inside;
            moves.push(now_us);
        }
    };
    for k in 0..600 {
        look(k * 100_000, k % 2 == 0);
    }
    for k in 600..640 {
        look(k * 100_000, false);
    }
    // In at once, and out after three quiet seconds.
    assert_eq!(moves, [0, 62_900_000]);
}
/// Three craft that fly on side by side after a fight, always within reach.
#[test]
fn a_formation_returns_when_the_sky_has_room() {
    let regions: BTreeMap<_, _> = [("a".into(), load([1, 2, 3], 1_000.))].into();
    let formation = |held: &[u64], cost| [pack(&[1, 2, 3], held, 10., cost)];
    let run = |groups: &dyn Fn(i64) -> [Group; 1], sky_us| {
        let mut memory = Memory::default();
        (0..20).find(|&k| {
            let (sky, now_us) = (load([], sky_us), k * 1_000_000);
            let (next, orders) =
                decide(&memory, now_us, &sky, &regions, &groups(k), &RULES).unwrap();
            memory = next;
            assert!(orders.is_empty() || orders == [merge("a", &[1, 2, 3])]);
            !orders.is_empty()
        })
    };
    // Three quiet seconds, counted from the end of the last contact.
    assert_eq!(run(&|_| formation(&[], 5_000.), 5_000.), Some(3));
    let until_five = |k| formation(if k < 5 { &[2] } else { &[] }, 5_000.);
    assert_eq!(run(&until_five, 5_000.), Some(8));
    // It would fit in what is left, but not in half of it.
    assert_eq!(run(&|_| formation(&[], 7_000.), 5_000.), None);
    assert_eq!(run(&|_| formation(&[], 5_000.), 30_000.), None);
    // A look at which it does not fit starts the wait again.
    let once = |k| formation(&[], if k == 2 { 7_000. } else { 5_000. });
    assert_eq!(run(&once, 5_000.), Some(6));
}
#[test]
fn formations_return_only_as_far_as_the_sky_has_room() {
    let regions: BTreeMap<_, _> = [("a".into(), load(1..=8, 1_000.))].into();
    let groups: Vec<_> = (0..4)
        .map(|k| pack(&[2 * k + 1, 2 * k + 2], &[], 10., 4_000.))
        .collect();
    let memory = Memory {
        ready_us: (1..=8).map(|id| (id, 0)).collect(),
        ..Default::default()
    };
    let sky = load([], 4_667.);
    let look = decide(&memory, 3_000_000, &sky, &regions, &groups, &RULES);
    // Of 12 ms left the first takes 4, and the second half of the rest.
    assert_eq!(look.unwrap().1, [merge("a", &[1, 2, 3, 4])]);
}
#[test]
fn estimates_follow_the_measured_time() {
    let sky = load([1, 2, 3, 4], 1_000.);
    let fight = pack(&[5, 6], &[5, 6], 10_000., 10_000.);
    let next = pack(&[1, 2], &[], 10., 9_000.);
    let groups = [fight, next];
    let regions: BTreeMap<_, _> = [("a".into(), load([5, 6], 30_000.))].into();
    let mut memory = Memory::default();
    let mut orders = vec![];
    for k in 0..60 {
        let before = memory.clone();
        (memory, orders) = decide(&memory, k, &sky, &regions, &groups, &RULES).unwrap();
        assert!(memory.scale > before.scale);
        assert_eq!(orders.is_empty(), 1_000. + 8_990. * memory.scale <= 16_667.);
    }
    assert!((memory.scale - 3.).abs() < 0.01);
    assert_eq!(orders, [split(&[1, 2], None)]);
}
/// Against the times in `docs/crowding.md`. Fast meetings are estimated by their slowest
/// tick, and only hulls of few shapes cost much less than that.
#[test]
fn estimates_are_near_the_measured_crowds() {
    // Craft, shapes, speed of each in m/s, and measured milliseconds.
    for (n, shapes, speed, ms, factor) in [
        (16, 1, 0., 0.6, 2.),
        (64, 1, 0., 3.3, 2.),
        (128, 1, 0., 8.6, 2.),
        (16, 32, 0., 2.5, 2.),
        (64, 32, 0., 12.3, 2.),
        (16, 32, 2., 3., 2.),
        (4, 32, 25., 57., 2.),
        (16, 32, 25., 240., 2.),
        (16, 64, 25., 823., 2.),
        (32, 16, 25., 62., 2.),
        (16, 16, 25., 13., 5.),
    ] {
        let craft: Vec<_> = (0..n)
            .map(|id| Craft {
                parts: shapes,
                shapes,
                thin_m: (2. / shapes as f64).min(0.25),
                ..stone(
                    id,
                    Vec3::zeros(),
                    Vec3::y() * [speed, -speed][id as usize % 2],
                )
            })
            .collect();
        let ahead = Ahead {
            seconds: 1.,
            fragment_m_s: 0.,
        };
        let groups = touch(&craft, PRIMARY, ahead).unwrap();
        let ratio = groups[0].touching_us / 1_000. / ms;
        assert!(
            (1. / factor..factor).contains(&ratio),
            "{n} {shapes} {speed}: {ratio}"
        );
        assert!(groups[0].now_us < groups[0].touching_us);
    }
}
/// Random groups, places and loads.
#[test]
fn orders_never_cut_a_contact_or_name_a_craft_twice() {
    let (mut given, mut touching) = (0, 0);
    for seed in 0..5_000 {
        let mut draw = Draw(seed);
        let mut places = [(); 4].map(|()| load([], draw.unit() * 30_000.));
        let mut groups = vec![];
        let mut id = 0;
        while id < 30 {
            let ids: Vec<_> = (0..1 + draw.below(5) as u64).map(|k| id + k + 1).collect();
            id += ids.len() as u64;
            let home = draw.below(4);
            for &id in &ids {
                let at = if draw.unit() < 0.8 {
                    home
                } else {
                    draw.below(4)
                };
                places[at].ids.insert(id);
            }
            let held: Vec<_> = ids.iter().copied().filter(|_| draw.unit() < 0.1).collect();
            groups.push(pack(&ids, &held, 10., draw.unit() * 20_000.));
        }
        let [sky, a, b, c] = places;
        let regions: BTreeMap<String, Load> =
            [("a".into(), a), ("b".into(), b), ("c".into(), c)].into();
        let memory = Memory {
            ready_us: (1..=40)
                .map(|id| (id, draw.below(5) as i64 * 1_000_000))
                .collect(),
            ..Default::default()
        };
        let look = || decide(&memory, 5_000_000, &sky, &regions, &groups, &RULES).unwrap();
        let orders = look().1;
        assert_eq!(orders, look().1);
        let mut moved = BTreeSet::new();
        for order in &orders {
            let (from, ids, fresh) = match order {
                Order::Split { ids, into } => (&sky, ids, into.is_none()),
                Order::Merge { region, ids } => (&regions[region], ids, false),
            };
            for g in groups.iter().filter(|g| g.in_contact()) {
                let inside = g.ids.iter().filter(|id| ids.contains(id)).count();
                let whole = fresh && inside == g.ids.len();
                if whole {
                    touching += 1;
                }
                let safe = whole || g.held.iter().all(|id| !ids.contains(id));
                assert!(safe, "seed {seed}");
            }
            for id in ids {
                assert!(from.ids.contains(id) && moved.insert(*id), "seed {seed}");
            }
            assert!(!ids.is_empty());
            given += 1;
        }
    }
    assert!(given > 5_000 && touching > 200, "{given} {touching}");
    let twice = [("a".to_string(), load([1], 1.))].into();
    decide(&Memory::default(), 0, &load([1], 1.), &twice, &[], &RULES).unwrap_err();
}
