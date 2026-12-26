//! Pilots receive the damage of their own ship and of the ships they can see.
#![cfg(feature = "physical")]
use gravity_authority::{Actor, Domain, Input, Model};
use gravity_coupling::{Damaged, Physical, damage::Cause};
use gravity_fleet::Access;
use gravity_flight::Vector;
use gravity_transport::{Adapter, Sections, Seen};
use gravity_universe::{
    EPOCH, FEATURE,
    orbit::v1::{Measurement, ShipDamage},
    physical::{Combined, DAMAGE, DAMAGE_RULES, PHYSICAL_RULES, Worn},
};
use prost::Message;

/// Pilot 1 rams ship 2. Pilot 3 watches, and pilot 4 is too far away to see them.
fn collision(app: &Worn, closing_m_s: f64) -> Domain<Damaged> {
    let start = Combined::new(false).model(4, Access::Isolated).unwrap();
    let base = start.model;
    let origin = base.reference.orbit;
    let mut fleet = base.fleet;
    let places = [
        (Vector::zeros(), closing_m_s),
        (Vector::y() * (0.5 + closing_m_s * 0.1), 0.),
        (Vector::x() * 500., 0.),
        (Vector::x() * 300_000., 0.),
    ];
    for (ship, (at, speed)) in fleet.ships.values_mut().zip(places) {
        let v = origin.v_m_s + Vector::y() * speed;
        ship.vehicle.set_motion(origin.r_m + at, v).unwrap();
    }
    let model = Physical::new(fleet, base.reference, base.definitions, base.rigs).unwrap();
    let mut world = Worn::initial(Domain::new(EPOCH, 60, model).unwrap()).unwrap();
    for _ in 0..30 {
        // Unharmed ships have no section.
        if world.model.contacts == 0 {
            for actor in 1..=4 {
                assert!(damages(&app.project(&world, actor as Actor).unwrap()).is_empty());
            }
        }
        world = world.propose(&[]).unwrap().0;
    }
    assert!(world.model.contacts > 0);
    world
}
fn damages(view: &Sections) -> Vec<(String, ShipDamage)> {
    view.iter()
        .filter(|(key, _)| key.starts_with("damage"))
        .map(|(key, p)| {
            assert_eq!(p.feature, DAMAGE);
            (key.clone(), ShipDamage::decode(p.data.as_slice()).unwrap())
        })
        .collect()
}

#[test]
fn everyone_who_sees_a_ship_sees_its_damage() {
    let app = Worn::new(Combined::new(false));
    assert_eq!(app.rules(), DAMAGE_RULES);
    assert_ne!(DAMAGE_RULES, PHYSICAL_RULES);
    assert!(app.features().contains(&DAMAGE));
    assert_eq!(app.hello(String::new(), 0).rules, DAMAGE_RULES);

    let world = collision(&app, 3.);
    let seen = [1, 2, 3, 4].map(|a| damages(&app.project(&world, a).unwrap()));
    assert_eq!(seen[0].len(), 2, "own and rammed ship");
    assert_eq!(seen[1].len(), 2);
    assert_eq!(seen[2].len(), 2, "a witness sees both");
    assert!(seen[3].is_empty(), "too far away");
    for view in &seen[..2] {
        assert_eq!(view[0].0, "damage");
    }
    // The witness gets exactly what the owners get, under its own handles.
    let mut told: Vec<_> = seen[2].iter().map(|(_, d)| d.clone()).collect();
    let mut own: Vec<_> = seen[..2].iter().map(|v| v[0].1.clone()).collect();
    for list in [&mut told, &mut own] {
        list.sort_by_key(|d| d.encode_to_vec());
    }
    assert_eq!(told, own);
    for (key, d) in &seen[2] {
        let handle: u64 = key.strip_prefix("damage.").unwrap().parse().unwrap();
        let view = app.project(&world, 3).unwrap();
        assert!(view.contains_key(&format!("contact.{handle}")), "{key}");
        assert_eq!(d.parts, 32);
        assert_eq!(d.levels.len(), 4 * 32);
        let mark = &d.marks[0];
        assert_eq!(mark.cause, Cause::Impact as u32);
        let hit = &d.levels[4 * mark.part as usize..][..4];
        assert!(u16::from_le_bytes([hit[0], hit[1]]) > 0);
        assert_eq!(u32::from(hit[2]), Cause::Impact as u32);
    }
}

#[test]
fn an_authored_world_keeps_its_identity() {
    let genesis = "0".repeat(64);
    let app = Worn::new(Combined::authored(&genesis).unwrap());
    assert_eq!(app.rules(), format!("{DAMAGE_RULES}.workshop.1.{genesis}"));
    assert_eq!(app.content(), genesis);
}

/// A big fight changes the damage of many ships at once. It must not push out where they are.
#[test]
fn damage_of_others_waits_for_room() {
    let app = Worn::new(Combined::new(false));
    let world = collision(&app, 3.);
    let mut view = app.survey(&world, 3).unwrap();
    let rules = app.foresight();
    let (key, now) = view.iter().find(|(k, _)| k.starts_with("damage.")).unwrap();
    let (key, now) = (key.clone(), now.clone());
    let near = key.replace("damage", "contact");

    // A ship at the edge of sight, one that is off by a little more than can be noticed,
    // and none of the damage of the near one goes before them.
    let mut m = Measurement::decode(view[&near].data.as_slice()).unwrap();
    let at = m.position_m.as_mut().unwrap();
    at.x = at.x.map(|x| x + 249_000.);
    let far = gravity_transport::payload(FEATURE, &m);
    let at = m.position_m.as_mut().unwrap();
    at.x = at.x.map(|x| x + 130.);
    let moved = gravity_transport::payload(FEATURE, &m);
    view.insert("contact.far".into(), far.clone());
    let new = rules.error("contact.far", None, &far, &view);
    let off = rules.error("contact.far", Some(&moved), &far, &view);
    assert!(new > off && off > 1. && off < 1.1, "{off}");
    let last = |shown: Option<&_>, new: &_| {
        let error = rules.error(&key, shown, new, &view);
        assert!(error < off, "{error} before {off}");
        error
    };

    let first = last(None, &now);
    assert!(first > 1.);
    let old = ShipDamage::decode(now.data.as_slice()).unwrap();
    let hit = 4 * old.marks[0].part as usize;
    let level = u16::from_le_bytes([old.levels[hit], old.levels[hit + 1]]);
    let change = |edit: &dyn Fn(&mut ShipDamage)| {
        let mut d = old.clone();
        edit(&mut d);
        last(Some(&gravity_transport::payload(DAMAGE, &d)), &now)
    };
    let wear =
        |by: u16| change(&|d| d.levels[hit..hit + 2].copy_from_slice(&(level - by).to_le_bytes()));
    assert_eq!(wear(0), 0.);
    assert!(wear(300) < 1., "nobody sees this");
    assert!(wear(3000) > 1. && wear(6000) > wear(3000));
    assert!(change(&|d| d.levels[hit + 3] ^= 128) > 1., "scorched");
    assert!(change(&|d| d.marks.clear()) > wear(6000));
    assert_eq!(change(&|d| d.marks[0].at_us = 0), 0., "the same mark");
    assert!(change(&|d| d.lost = true) > first);

    let own = app.survey(&world, 1).unwrap();
    assert_eq!(
        rules.error("damage", None, &own["damage"], &own),
        f64::INFINITY
    );
}

/// The fight has its own region with a slower clock, and pilot 3 watches from outside.
#[test]
fn old_damage_in_a_slow_region_is_not_new_again() {
    let app = Worn::new(Combined::new(false));
    let mut sky = collision(&app, 3.);
    sky.model.rigs.values_mut().for_each(|r| r.hold = false);
    let ids = vec![1, 2];
    let model = sky.model.region(sky.now, &ids).unwrap();
    let slow = Domain::new(sky.now, 60, model).unwrap();
    let leave = Input::Depart {
        passage: "p".into(),
        target: "t".into(),
        ids,
        guide: false,
    };
    let left = sky.compute(&[leave]).unwrap();
    let enter = Input::Arrive {
        passage: "p".into(),
        cargo: left.cargo[0].clone(),
    };
    let (mut sky, mut slow) = (left.next, slow.compute(&[enter]).unwrap().next);
    let mut before = None;
    for tick in 0..40 {
        sky = sky.propose(&[]).unwrap().0;
        if tick % 2 == 0 {
            slow = slow.propose(&[]).unwrap().0;
        }
        // As it comes from another machine.
        let sent = gravity_store::encode(&app.outline(&slow).unwrap()).unwrap();
        let outline = gravity_store::decode(&sent).unwrap();
        let own = Seen {
            state: &sky,
            universe_us: sky.now,
            rate: 1.,
            sky: true,
            ahead_us: 200_000,
            only: None,
        };
        let other = Seen {
            state: &outline,
            universe_us: sky.now,
            rate: 0.5,
            sky: false,
            ahead_us: 200_000,
            only: None,
        };
        let shown = damages(&app.look(own, &[other], 3, true).unwrap());
        assert_eq!(shown.len(), 2);
        for (key, d) in &shown {
            assert!(
                !d.marks.is_empty() && d.marks.iter().all(|m| m.at_us == 0),
                "{key}"
            );
        }
        // Their contact may go on for a moment and harm them more.
        if tick >= 20 {
            assert_eq!(*before.get_or_insert(shown.clone()), shown, "tick {tick}");
        }
    }
}
