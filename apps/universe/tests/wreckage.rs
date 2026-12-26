//! Every pilot in sight of a breakup receives its pieces, for few bytes, and nothing
//! that tells more than can be seen.
#![cfg(feature = "physical")]
use gravity_authority::{Domain, Input, Model};
use gravity_coupling::{Damaged, Physical};
use gravity_fleet::Access;
use gravity_flight::Vector;
use gravity_foresight::{DEBRIS, WRECK};
use gravity_transport::{
    Adapter, Sections, Seen,
    foresight::Forward,
    replication::{Publisher, Replica},
    wire,
};
use gravity_universe::{
    EPOCH,
    flight::v1::Vec3,
    orbit::v1 as api,
    physical::{Combined, Worn},
};
use prost::Message;
use std::collections::{BTreeMap, BTreeSet};

const PARTS: u32 = 32;

/// Pilots 1 and 2 collide, or miss each other. Pilot 3 watches from 500 m away, and
/// pilot 4 is too far away.
fn crash(miss_m: f64) -> Domain<Damaged> {
    let base = Combined::new(false).model(4, Access::Isolated).unwrap();
    let base = base.model;
    let origin = base.reference.orbit;
    let (mut fleet, mut rigs) = (base.fleet, base.rigs);
    let places = [
        Vector::new(-0.75 - miss_m, -1.05, 0.),
        Vector::new(0.75, 1.05, 0.),
        Vector::x() * 500.,
        Vector::x() * 300_000.,
    ];
    for (ship, at) in fleet.ships.values_mut().zip(places) {
        let closing = if at.y == 0. { 0. } else { 2. * -at.y.signum() };
        let v = origin.v_m_s + Vector::y() * closing;
        ship.vehicle.set_motion(origin.r_m + at, v).unwrap();
    }
    for rig in rigs.values_mut() {
        rig.spin = Vector::new(0.4, 0.1, -0.3);
    }
    let model = Physical::new(fleet, base.reference, base.definitions, rigs).unwrap();
    Worn::initial(Domain::new(EPOCH, 60, model).unwrap()).unwrap()
}
fn all<M: Message + Default>(view: &Sections, prefix: &str, feature: &str) -> BTreeMap<String, M> {
    view.iter()
        .filter_map(|(key, p)| Some((key.strip_prefix(prefix)?, p)))
        .map(|(key, p)| {
            assert_eq!(p.feature, feature);
            (key.into(), M::decode(&p.data[..]).unwrap())
        })
        .collect()
}
fn wrecks(view: &Sections) -> BTreeMap<String, api::Wreck> {
    all(view, "wreck.", WRECK)
}
fn hulls(view: &Sections) -> BTreeMap<String, api::WreckHull> {
    all(view, "hull.", WRECK)
}
fn debris(view: &Sections) -> BTreeMap<String, api::Debris> {
    all(view, "debris.", DEBRIS)
}
/// Read pairs of how many to skip and how many to take.
fn numbers(runs: &[u32]) -> Vec<u16> {
    let (mut next, mut list) = (0, vec![]);
    for pair in runs.chunks(2) {
        next += pair[0] as u16;
        list.extend(next..next + pair[1] as u16);
        next += pair[1] as u16;
    }
    list
}
fn point(v: &Option<Vec3>) -> Vector {
    let v = v.as_ref().unwrap();
    Vector::new(v.x.unwrap(), v.y.unwrap(), v.z.unwrap())
}
/// The client's wrecks may be wrong by half a pixel, and by no more.
fn check(shown: &Sections, truth: &Sections) {
    assert!(shown.keys().eq(truth.keys()));
    let own = api::OwnShip::decode(&truth["ship"].data[..]).unwrap();
    let eye = point(&own.position_m);
    let (a, b) = (wrecks(shown), wrecks(truth));
    for (key, b) in &b {
        let (d, e) = (a[key].drift.as_ref().unwrap(), b.drift.as_ref().unwrap());
        let at = point(&e.position_m);
        let allowed = (at - eye).norm().max(2.) * 0.00051;
        assert!((point(&d.position_m) - at).norm() <= allowed);
        let same = d.orientation_xyzw.iter().zip(&e.orientation_xyzw);
        let same = same.map(|(a, b)| f64::from(a * b)).sum::<f64>().abs();
        // Single precision can't show a smaller angle than this.
        let turned = 2. * same.min(1.).acos() * f64::from(b.radius_m);
        assert!(turned <= allowed + 2e-3, "{turned} m, {allowed} m");
    }
    assert_eq!(hulls(shown), hulls(truth));
    assert_eq!(debris(shown), debris(truth));
}

#[derive(Default)]
struct Tape {
    stream: Vec<u8>,
    /// How often and with how many bytes each section was sent.
    sent: BTreeMap<String, (usize, usize)>,
    last: Sections,
    world: Option<Domain<Damaged>>,
}
impl Tape {
    fn of(&self, prefix: &str) -> (usize, usize) {
        let mine = self.sent.iter().filter(|(k, _)| k.starts_with(prefix));
        mine.fold((0, 0), |sum, (_, n)| (sum.0 + n.0, sum.1 + n.1))
    }
}
fn watch(app: &Worn, mut world: Domain<Damaged>, actor: u32, ticks: u64) -> Tape {
    let rules = app.foresight();
    let (mut p, mut r) = (Forward::default(), Replica::foreseeing(0, rules));
    let mut tape = Tape::default();
    for tick in 1..=ticks {
        world = world.propose(&[]).unwrap().0;
        if tick % 3 > 0 {
            continue;
        }
        let truth = app.survey(&world, actor).unwrap();
        let frame = wire::Frame {
            tick: world.tick,
            at_us: world.now,
            ..Default::default()
        };
        for f in p.prepare(frame, truth.clone(), rules, 1 << 20).unwrap().0 {
            tape.stream.extend(f.encode_to_vec());
            for s in &f.changed {
                let n = tape.sent.entry(s.key.clone()).or_default();
                *n = (n.0 + 1, n.1 + s.encoded_len());
            }
            r.receive(f).unwrap();
        }
        check(&r.visible, &truth);
        tape.last = r.visible.clone();
    }
    tape.world = Some(world);
    tape
}

#[test]
fn a_witness_gets_every_piece_once() {
    let app = Worn::new(Combined::new(false));
    let tape = watch(&app, crash(0.), 3, 360);
    let world = tape.world.as_ref().unwrap();
    let wreckage = world.model.damage().wreckage();
    let solid = wreckage.wrecks();
    assert!(!solid.is_empty() && wreckage.shed().parts > 0);
    println!("{:?}", tape.sent);
    println!("{} bytes in 6 s", tape.stream.len());

    // Debris is sent once and forgotten a second later.
    let thrown = tape.sent.iter().filter(|(k, _)| k.starts_with("debris."));
    assert!(thrown.clone().count() > 0);
    assert!(thrown.map(|(_, n)| n.0).all(|n| n == 1));
    assert!(debris(&tape.last).is_empty());

    // Each piece as the world has it, without the number the world gave it.
    let (motion, hull) = (wrecks(&tape.last), hulls(&tape.last));
    assert!(motion.len() == solid.len() && motion.keys().eq(hull.keys()));
    for (id, w) in solid {
        let h = &hull[&w.handle.to_string()];
        let piece = h.piece.as_ref().unwrap();
        assert_eq!(numbers(&piece.parts), w.parts);
        assert_eq!(piece.design, w.hardware);
        assert!(h.levels.is_empty() || h.levels.len() == 4 * w.parts.len());
        assert_ne!(*id, w.handle);
        let r = point(
            &motion[&w.handle.to_string()]
                .drift
                .as_ref()
                .unwrap()
                .position_m,
        );
        assert!((r - w.body.r_m).norm() < 0.3);
    }
    // Motion alone needs far less than one message for each of the 120 frames.
    let (count, _) = tape.of("wreck.");
    assert!(count < 20 * solid.len(), "{count}");
}
#[test]
fn a_damaged_ship_shows_what_it_lost() {
    let app = Worn::new(Combined::new(false));
    let tape = watch(&app, crash(0.), 3, 120);
    let world = tape.world.as_ref().unwrap();
    let scope = &world.model.fleet.scopes[&3];
    let mut broken = 0;
    for ship in [1, 2] {
        let Some(record) = world.model.damage().ship(ship) else {
            continue;
        };
        let handle = scope.iter().find(|(id, _)| id.0 == ship).unwrap().1.0;
        let p = &tape.last[&format!("damage.{handle}")];
        let seen = api::ShipDamage::decode(&p.data[..]).unwrap();
        let mut held: BTreeSet<_> = (0..PARTS as u16).collect();
        numbers(&seen.away).iter().for_each(|i| {
            held.remove(i);
        });
        assert!(held.into_iter().eq(record.attached()));
        if record.held() < PARTS as usize {
            broken += 1;
            let center = world.model.center_of_mass(ship).unwrap();
            let told = seen.center_m.iter().zip(center.iter());
            assert!(
                told.map(|(a, b)| (f64::from(*a) - b).abs())
                    .all(|e| e < 0.0051)
            );
        }
    }
    assert!(broken > 0);
}
#[test]
fn nobody_out_of_sight_learns_of_it() {
    let app = Worn::new(Combined::new(false));
    // Pilot 4 is too far away. Its stream is the same as if nothing had happened.
    let seen = watch(&app, crash(0.), 4, 180);
    for prefix in ["wreck.", "hull.", "debris."] {
        assert_eq!(seen.of(prefix), (0, 0));
    }
    let calm = watch(&app, crash(100.), 4, 180);
    assert!(
        calm.world
            .unwrap()
            .model
            .damage()
            .wreckage()
            .wrecks()
            .is_empty()
    );
    assert!(seen.stream == calm.stream);
}
#[test]
fn an_older_client_gets_the_same_pieces() {
    let app = Worn::new(Combined::new(false));
    let mut world = crash(0.);
    let (mut p, mut r) = (Publisher::default(), Replica::default());
    let mut most = 0;
    for tick in 1..=180 {
        world = world.propose(&[]).unwrap().0;
        if tick % 3 > 0 {
            continue;
        }
        let truth = app.project(&world, 3).unwrap();
        let frame = wire::Frame {
            tick: world.tick,
            at_us: world.now,
            ..Default::default()
        };
        for f in p.prepare(frame, truth.clone()).unwrap() {
            if let Some(d) = r.receive(f).unwrap() {
                p.ack(&d.ack);
            }
        }
        assert_eq!(r.visible, truth);
        most = most.max(wrecks(&truth).len());
    }
    assert!(most > 0 && most <= 10);
}
#[test]
fn the_primary_and_distance_hide_a_wreck() {
    let fleet = &crash(0.).model.fleet;
    let eye = Vector::x() * 200_000.;
    let far = |at: Vector| fleet.in_sight(eye, at);
    assert_eq!(far(eye + Vector::y() * 249_000.), Some(249_000.));
    assert_eq!(far(eye + Vector::y() * 251_000.), None);
    // The primary has a radius of 100 km and lies on the way.
    assert_eq!(far(Vector::x() * -40_000.), None);
}

/// Pilot 3 watches from the sky while the fight has its own region at half the speed.
#[test]
fn pieces_in_another_region_are_seen_and_not_told_again() {
    let app = Worn::new(Combined::new(false));
    let rules = app.foresight();
    let mut whole = crash(0.);
    while whole.model.damage().wreckage().wrecks().is_empty() {
        whole = whole.propose(&[]).unwrap().0;
    }
    whole.model.rigs.values_mut().for_each(|r| r.hold = false);
    let ids = [1, 2];
    let model = whole.model.region(whole.now, &ids).unwrap();
    let near = Domain::new(whole.now, 60, model).unwrap();
    let (passage, target) = ("p".to_string(), "t".to_string());
    let leave = Input::Depart {
        passage: passage.clone(),
        target,
        ids: ids.to_vec(),
        guide: false,
    };
    let left = whole.compute(&[leave]).unwrap();
    let cargo = left.cargo[0].clone();
    let enter = Input::Arrive { passage, cargo };
    let (mut sky, mut near) = (left.next, near.compute(&[enter]).unwrap().next);
    let start = sky.now;
    fn seen<'a, T>(
        state: &'a T,
        universe_us: i64,
        rate: f64,
        sky: bool,
        only: Option<&'a [u64]>,
    ) -> Seen<'a, T> {
        Seen {
            state,
            universe_us,
            rate,
            sky,
            ahead_us: 200_000,
            only,
        }
    }
    // As it comes from another machine.
    let outline = |world: &Domain<Damaged>| -> gravity_coupling::Outline {
        let sent = gravity_store::encode(&app.outline(world).unwrap()).unwrap();
        gravity_store::decode(&sent).unwrap()
    };

    let truth = app.survey(&whole.propose(&[]).unwrap().0, 3).unwrap();
    // On their way, and once they are there.
    let (last, there) = (outline(&whole), outline(&near));
    let last = seen(&last, whole.now, 1., true, Some(&[1, 2]));
    let there = seen(&there, start, 1., false, None);
    for other in [last, there] {
        let own = seen(&sky, start, 1., true, None);
        let view = app.look(own, &[other], 3, true).unwrap();
        assert!(!wrecks(&view).is_empty() && wrecks(&view).keys().eq(wrecks(&truth).keys()));
        assert!(debris(&view).keys().eq(debris(&truth).keys()));
        let same = |a: &Option<api::Drift>, b: &Option<api::Drift>| {
            let at = |d: &Option<api::Drift>| point(&d.as_ref().unwrap().position_m);
            assert!((at(a) - at(b)).norm() < 1e-3);
        };
        for (key, w) in wrecks(&view) {
            same(&w.drift, &wrecks(&truth)[&key].drift);
            let (hull, old) = (&hulls(&view)[&key], &hulls(&truth)[&key]);
            assert!(hull.piece == old.piece && hull.levels == old.levels);
            assert!(hull.born_us == 0 && hull.marks.iter().all(|m| m.at_us == 0));
            // Nothing is sent again when they change regions.
            let key = format!("hull.{key}");
            assert_eq!(
                rules.error(&key, Some(&truth[&key]), &view[&key], &view),
                0.
            );
        }
    }

    // The sky goes on twice as fast. The client is told each debris once.
    let mut told = BTreeMap::new();
    for tick in 0..60 {
        sky = sky.propose(&[]).unwrap().0;
        if tick % 2 == 0 {
            near = near.propose(&[]).unwrap().0;
        }
        let own = seen(&sky, sky.now, 1., true, None);
        let other = outline(&near);
        let other = seen(&other, sky.now, 0.5, false, None);
        let view = app.look(own, &[other], 3, true).unwrap();
        for (key, new) in view.iter().filter(|(k, _)| k.starts_with("debris.")) {
            let error = rules.error(key, told.get(key), new, &view);
            assert_eq!(error > 0., !told.contains_key(key));
            told.entry(key.clone()).or_insert(new.clone());
        }
    }
    assert!(!told.is_empty());
}
/// First where everything is, then what it looks like.
#[test]
fn pieces_wait_for_the_places_of_ships() {
    let app = Worn::new(Combined::new(false));
    let rules = app.foresight();
    let mut world = crash(0.);
    while world.model.damage().wreckage().wrecks().is_empty() {
        world = world.propose(&[]).unwrap().0;
    }
    let mut view = app.survey(&world, 3).unwrap();
    let contact = view.keys().find(|k| k.starts_with("contact.")).unwrap();
    let mut m = api::Measurement::decode(&view[contact].data[..]).unwrap();
    let mut far = |x_m: f64| {
        let at = m.position_m.as_mut().unwrap();
        at.x = at.x.map(|x| x + x_m);
        gravity_transport::payload(gravity_universe::FEATURE, &m)
    };
    let (edge, moved) = (far(249_000.), far(130.));
    view.insert("contact.far".into(), edge.clone());
    let ship = rules.error("contact.far", None, &edge, &view);
    let off = rules.error("contact.far", Some(&moved), &edge, &view);
    assert!(off > 1. && off < 1.1);
    let mut count = [0; 3];
    for (key, new) in &view {
        let error = rules.error(key, None, new, &view);
        if key.starts_with("wreck.") {
            count[0] += 1;
            assert!(error < ship && error > off);
        } else if key.starts_with("hull.") || key.starts_with("debris.") {
            count[1 + usize::from(key.starts_with("debris."))] += 1;
            assert!(error > 1. && error < off);
        }
    }
    assert!(count.iter().all(|&n| n > 0), "{count:?}");
}
