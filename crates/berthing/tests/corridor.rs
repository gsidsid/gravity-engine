use gravity_authority::{Domain, Input, Model};
use gravity_berthing::{
    Action, Harbor, RULES,
    scenario::{Command, Intent, Scenario},
};
use gravity_exchange::{Id, Location};
use gravity_fleet::{Action as Pilot, flight_slot};
use gravity_flight::Vector;
const SHIP: Id = Id(101);
const ORIGIN: Id = Id(10);
const DEST: Id = Id(20);
const EPOCH: i64 = 9_007_199_254_740_993;
fn fixture() -> Scenario {
    serde_json::from_str(include_str!("../../../examples/deadweight/port-run.json")).unwrap()
}
fn short() -> Scenario {
    let mut scene = fixture();
    scene
        .commands
        .retain(|c| matches!(c.id.as_str(), "undock" | "pilot"));
    scene
}
fn op(tick: u64, name: &str, action: Action, ship: Option<Id>) -> Command {
    Command {
        tick,
        actor: 1,
        id: name.to_string(),
        op: Intent::Invoke(action),
        ship,
        epoch: None,
    }
}
fn play(scene: &Scenario, stop: u64) -> Domain<Harbor> {
    let mut d = scene.open().unwrap();
    while d.tick < stop {
        let inputs = scene.inputs(&d).unwrap();
        d = d.propose(&inputs).unwrap().0;
    }
    d
}
#[test]
fn real_two_burn_delivery_restarts_mid_burn_and_reconciles_all_books() {
    let scene = fixture();
    let r = scene.run().unwrap();
    let code = |name: &str| {
        r.decisions
            .iter()
            .find(|c| c.id == name)
            .unwrap()
            .outcome
            .as_str()
    };
    assert_eq!(code("skip-flight"), "FORBIDDEN");
    assert_eq!(code("stranger"), "FORBIDDEN");
    assert_eq!(code("too-far"), "APPROACH_UNSAFE");
    assert_eq!(code("pending"), "DRIVE_ARMED");
    // Market::dock returns Busy for an active voyage, while a docked ship
    // at the wrong station receives Unavailable. Neither can settle freight.
    assert_eq!(code("eta-is-not-delivery"), "BUSY");
    let at_eta = play(&scene, 82);
    let reading = at_eta.model.reading(SHIP).unwrap();
    assert!(matches!(reading.posted.location, Location::EnRoute(_)));
    assert_eq!(reading.physical_cargo_mg, 10_000_000);
    assert_eq!(at_eta.model.audit().unwrap().market.deliveries, 0);
    assert_eq!(code("dock"), "BERTH_SECURED");
    assert_eq!(code("deliver"), "APPLIED");
    assert_eq!(code("pump-running"), "BUSY");
    assert!(r.restored_in_burn);
    assert_eq!(r.replayed_ticks, 98);
    let ship = &r.ships[&SHIP];
    assert_eq!(ship.posted.location, Location::Docked(DEST));
    assert_eq!(
        (ship.physical_fuel_mg, ship.physical_cargo_mg, ship.epoch),
        (9_400_700, 0, 2)
    );
    assert_eq!(
        (
            r.audit.market.burned_mg,
            r.audit.unmetered_mg,
            r.audit.market.deliveries
        ),
        (1_599_300, 0, 1)
    );
    assert_eq!(r.audit.market.burned_lots, 1);
    assert_eq!(r.audit.support[&ORIGIN].transferred_mg, -10_000_000);
    assert_eq!(r.audit.support[&DEST].transferred_mg, 7_000_000);
    assert_eq!(r.balances_micro[&1], 55_783_800);
    assert_eq!(r.audit.captures, 1);
    assert!(
        r.events
            .iter()
            .any(|e| e.kind == "REVOKED" && e.at_us == EPOCH + 9_100_000)
    );
    assert!(
        r.events
            .iter()
            .any(|e| e.kind == "SERVICE_COMPLETE" && e.at_us == EPOCH + 10_300_000)
    );
    assert_eq!(r, scene.run().unwrap());
}

#[test]
fn wrong_hub_and_unflown_quotes_cannot_pay_out() {
    let mut scene = fixture();
    scene.commands.retain(|c| c.tick <= 4 || c.id == "deliver");
    scene.commands.push(op(
        5,
        "retreat",
        Action::Capture { site: ORIGIN },
        Some(SHIP),
    ));
    let r = scene.run().unwrap();
    assert_eq!(
        r.decisions
            .iter()
            .find(|r| r.id == "retreat")
            .unwrap()
            .outcome,
        "BERTH_SECURED"
    );
    assert_eq!(
        r.decisions
            .iter()
            .find(|r| r.id == "deliver")
            .unwrap()
            .outcome,
        "UNAVAILABLE"
    );
    assert_eq!(r.audit.market.deliveries, 0);
    assert_eq!(r.ships[&SHIP].physical_cargo_mg, 10_000_000);
    assert_eq!(r.ships[&SHIP].posted.location, Location::Docked(ORIGIN));
    assert_eq!(r.audit.burned_mg, 0);
}

#[test]
fn moving_socket_charges_the_correct_reaction_heat_and_work() {
    let scene = fixture();
    let before = play(&scene, 90);
    let free = before.propose(&[]).unwrap().0;
    let d = before.propose(&scene.inputs(&before).unwrap()).unwrap().0;
    let source = free.model.space().fleet.ships[&SHIP.0]
        .vehicle
        .state()
        .unwrap();
    let rail = scene.layout.at(DEST, d.now).unwrap();
    assert!(rail.v_m_s.norm() > 700.0);
    let measured = free.model.approach(1, SHIP, DEST).unwrap();
    assert!(measured.within_corridor && measured.offset_m.norm() > 0.01);
    let mut spin_layout = scene.layout.clone();
    let craft = &free.model.space().fleet.ships[&SHIP.0].vehicle;
    assert!(
        !spin_layout
            .approach(DEST, craft, Vector::x())
            .unwrap()
            .within_corridor
    );
    spin_layout.frame = "wrong".into();
    assert!(spin_layout.approach(DEST, craft, Vector::zeros()).is_err());
    let support = d.model.audit().unwrap().support[&DEST];
    let mu = scene.layout.mu_m3_s2;
    let energy = |x: gravity_dynamics::Body| {
        source.mass_kg * (0.5 * x.v_m_s.norm_squared() - mu / x.r_m.norm())
    };
    let momentum = |x: gravity_dynamics::Body| x.v_m_s * source.mass_kg;
    assert!((momentum(rail) + support.reaction_ns - momentum(source)).norm() < 1e-8);
    assert!(
        (rail.r_m.cross(&momentum(rail)) + support.angular_reaction_nms
            - source.r_m.cross(&momentum(source)))
        .norm()
            < 1e-4
    );
    assert!((energy(rail) + support.heat_j - support.work_j - energy(source)).abs() < 1e-5);
    assert!(support.heat_j > 0.0);
    assert!(!d.leases.contains_key(&flight_slot(SHIP.0)));
    assert!(d.model.space().fleet.ships.is_empty());
    assert_eq!(d.model.reading(SHIP).unwrap().epoch, 2);
    assert_eq!(free.model.audit().unwrap().unmetered_mg, 1_599_300);
    assert_eq!(
        free.model.audit().unwrap().burned_mg,
        d.model.audit().unwrap().burned_mg
    );
}
#[test]
fn excessive_closing_speed_cannot_be_fixed_by_claiming_an_arrival() {
    let mut scene = fixture();
    scene
        .layout
        .stations
        .get_mut(&DEST)
        .unwrap()
        .max_closing_m_s = 0.001;
    scene.commands.retain(|c| c.tick <= 92);
    let r = scene.run().unwrap();
    let d = r.decisions.iter().find(|d| d.id == "dock").unwrap();
    let a = d.approach.unwrap();
    assert!(a.offset_m.norm() < 1.0 && a.drift_m_s.norm() > 0.001);
    assert_eq!(d.outcome, "APPROACH_UNSAFE");
    assert_eq!(
        (r.audit.market.deliveries, r.audit.captures, r.audit.docked),
        (0, 0, 0)
    );
    assert_eq!(r.ships[&SHIP].physical_cargo_mg, 10_000_000);
    assert_eq!(r.ships[&SHIP].unmetered_mg, 1_599_300);
}
#[test]
fn capture_at_origin_revokes_the_old_epoch_and_checks_the_lease() {
    let scene = short();
    let d = play(&scene, 3);
    let early = op(4, "nobody", Action::Capture { site: ORIGIN }, Some(SHIP));
    let (_, fx) = d.propose(&[early.seal(&d).unwrap()]).unwrap();
    assert_eq!(fx.receipts[0].outcome, "LEASE_REQUIRED");
    let d = d.propose(&scene.inputs(&d).unwrap()).unwrap().0;
    let grab = op(5, "return", Action::Capture { site: ORIGIN }, Some(SHIP));
    let (d, fx) = d.propose(&[grab.seal(&d).unwrap()]).unwrap();
    assert_eq!(fx.receipts[0].outcome, "BERTH_SECURED");
    assert!(d.leases.is_empty());
    let mut old = scene.commands[0].clone();
    old.id = "stale".into();
    old.tick = 6;
    old.epoch = Some(1);
    let (_, fx) = d.propose(&[old.seal(&d).unwrap()]).unwrap();
    assert_eq!(fx.receipts[0].outcome, "STALE_OWNER");
    old.epoch = Some(2);
    let (d, fx) = d.propose(&[old.seal(&d).unwrap()]).unwrap();
    assert_eq!(fx.receipts[0].outcome, "DEPARTED");
    assert_eq!(d.model.reading(SHIP).unwrap().epoch, 2);
    assert!(d.model.observe(2).unwrap().owned.is_empty());
    assert!(d.model.observe(2).unwrap().flying.is_empty());
    assert!(d.model.approach(2, SHIP, DEST).is_err());
}
#[test]
fn one_physical_exit_cannot_spawn_over_another_assembly() {
    let mut scene = short();
    scene
        .equipment
        .insert(Id(102), scene.equipment[&SHIP].clone());
    let vehicle = scene.profile.vehicles[&SHIP].clone();
    scene.profile.vehicles.insert(Id(102), vehicle);
    let mut second = scene.commands[0].clone();
    second.id = "second".into();
    if let Intent::Invoke(Action::Depart(a)) = &mut second.op {
        a.ship = Id(102)
    }
    scene.commands.insert(1, second);
    let d = play(&scene, 2);
    let (d, fx) = d.propose(&scene.inputs(&d).unwrap()).unwrap();
    assert_eq!(fx.receipts[1].outcome, "EXIT_OCCUPIED");
    assert_eq!(
        d.model.reading(Id(102)).unwrap().posted.location,
        Location::Docked(ORIGIN)
    );
    assert_eq!(d.model.audit().unwrap().market.voyages, 1);
    scene.layout.stations.get_mut(&ORIGIN).unwrap().bays = 1;
    assert!(scene.open().is_err());
}

#[test]
fn held_cargo_can_feed_the_tank_exactly_once_without_wet_mass_gain() {
    let mut scene = short();
    scene
        .profile
        .vehicles
        .get_mut(&SHIP)
        .unwrap()
        .cargo
        .insert(2, 2);
    let d = play(&scene, 4);
    let after = op(
        5,
        "pump",
        Action::Decant {
            lots: 1,
            forfeit: None,
        },
        Some(SHIP),
    );
    let forged = op(
        5,
        "donate",
        Action::Fly(Pilot::Donate {
            to: 100,
            recipient_epoch: 1,
            amount_mg: 5,
        }),
        Some(SHIP),
    );
    let before = d.model.reading(SHIP).unwrap();
    let (d, fx) = d
        .propose(&[after.seal(&d).unwrap(), forged.seal(&d).unwrap()])
        .unwrap();
    assert_eq!(fx.receipts[0].outcome, "DECANTED");
    assert_eq!(fx.receipts[1].outcome, "FORBIDDEN");
    let mut retry = after.clone();
    retry.tick = 6;
    let control = d.propose(&[]).unwrap().0;
    let conflict = op(
        6,
        "pump",
        Action::Decant {
            lots: 2,
            forfeit: None,
        },
        Some(SHIP),
    );
    let (rejected, replies) = d.propose(&[conflict.seal(&d).unwrap()]).unwrap();
    assert_eq!(
        replies.receipts[0].outcome,
        gravity_exchange::Error::Conflict.code()
    );
    assert_eq!(rejected.model.market(), control.model.market());
    let (d, fx) = d.propose(&[retry.seal(&d).unwrap()]).unwrap();
    assert_eq!(d.model.market(), control.model.market());
    assert_eq!(fx.receipts[0].outcome, "DECANTED");
    assert!(!fx.events.iter().any(|e| e.kind == "DECANTED"));
    let flown = d.model.reading(SHIP).unwrap();
    assert_eq!(flown.physical_fuel_mg, before.physical_fuel_mg + 1_000_000);
    assert_eq!(
        flown.physical_cargo_mg,
        before.physical_cargo_mg - 1_000_000
    );
    assert_eq!(flown.physical_mass_kg, before.physical_mass_kg);
    d.model.audit().unwrap();
}

#[test]
fn neither_a_client_meter_nor_a_forged_station_can_be_supplied() {
    let mut value = serde_json::to_value(fixture()).unwrap();
    let command = value["commands"]
        .as_array_mut()
        .unwrap()
        .iter_mut()
        .find(|c| c["id"] == "dock")
        .unwrap();
    assert_eq!(command["op"]["Invoke"]["Capture"]["site"], "20");
    command["op"]["Invoke"]["Capture"]["reading"] = serde_json::json!({"speed":0.0});
    assert!(serde_json::from_value::<Scenario>(value).is_err());
    let mut s = short();
    s.layout.stations.get_mut(&DEST).unwrap().velocity_m_s = Vector::zeros();
    assert!(s.open().is_err());
    let mut s = short();
    s.equipment.get_mut(&SHIP).unwrap().engine.capacity_mg -= 1;
    assert!(s.open().is_err());
    let mut s = short();
    s.layout.stations.get_mut(&DEST).unwrap().position_m *= 0.49;
    assert!(s.open().is_err());
    let mut s = short();
    s.commands.push(s.commands[0].clone());
    assert!(s.open().is_err());
}

#[tokio::test]
#[ignore = "requires apps/host/disposable.sh"]
async fn durable_mid_burn_custody_restart_and_one_freight_payout() {
    use gravity_store::{Journal, Key};
    let scene = fixture();
    let pool = gravity_store::connect().await.unwrap();
    let key = Key::new("berth", "rendezvous").unwrap();
    let mut old = Journal::acquire(pool.clone(), key.clone(), RULES, scene.open().unwrap())
        .await
        .unwrap();
    for _ in 0..12 {
        let commands = scene.inputs(old.state()).unwrap();
        old.commit(&commands).await.unwrap();
    }
    let d = old.state();
    assert!(d.model.space().fleet.ships[&SHIP.0].vehicle.burning());
    assert!(d.leases.is_empty());
    let a = d.model.audit().unwrap();
    assert_eq!((a.unmetered_mg, a.market.burned_mg), (400_000, 0));
    let mut journal = Journal::acquire(pool.clone(), key.clone(), RULES, scene.open().unwrap())
        .await
        .unwrap();
    assert_eq!(old.hash(), journal.hash());
    assert!(old.commit(&[]).await.is_err());
    let mut delivery = None;
    while journal.state().tick < scene.ticks {
        let batch = scene.inputs(journal.state()).unwrap();
        let fx = journal.commit(&batch).await.unwrap();
        if let Some(Input::Command(req)) = batch.first()
            && req.order.id == "deliver"
        {
            delivery = Some((req.order.clone(), fx.receipts[0].clone()))
        }
    }
    let (order, receipt) = delivery.unwrap();
    assert_eq!(receipt.outcome, "APPLIED");
    assert_eq!(journal.lookup(1, &order).await.unwrap(), Some(receipt));
    let delivered = journal.dispatch("berth-test").await.unwrap();
    assert!(delivered > 0);
    assert_eq!(journal.dispatch("berth-test").await.unwrap(), 0);
    let (state, history) = gravity_store::inspect::<Harbor>(&pool, &key, RULES, true)
        .await
        .unwrap();
    assert_eq!(history.replayed, scene.ticks);
    assert_eq!(history.digest, journal.hash());
    assert_eq!(state.model.audit().unwrap(), scene.run().unwrap().audit);
    assert_eq!(state.model.audit().unwrap().market.deliveries, 1);
    state.model.validate(state.now).unwrap();
    let mail = journal.recent(1, 64).await.unwrap();
    assert_eq!(mail.iter().filter(|e| e.kind == "DELIVERED").count(), 1);
    assert!(mail.iter().all(|e| e.actor == 1));
    println!(
        "replayed={} delivered_events={} digest={}",
        history.replayed,
        delivered,
        history
            .digest
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect::<String>()
    );
}
