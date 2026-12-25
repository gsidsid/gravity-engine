//! Pilots receive the damage of their own ship and of the ships they can see.
#![cfg(feature = "physical")]
use gravity_authority::{Actor, Domain};
use gravity_coupling::{Damaged, Physical, damage::Cause};
use gravity_fleet::Access;
use gravity_flight::Vector;
use gravity_transport::{Adapter, Sections};
use gravity_universe::{
    EPOCH,
    orbit::v1::ShipDamage,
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
