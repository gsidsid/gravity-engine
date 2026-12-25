//! No set of commands that pilots can get accepted may make a world step fail: the
//! server ends on such an error, and a saved plan would fail again after a restart.
//! Commands go through the public adapter. Neither a server nor a database is needed.
use gravity_authority::*;
use gravity_fleet::{Access, Action, Fleet, flight_slot};
use gravity_transport::{Adapter, parse_order, payload, wire};
#[cfg(feature = "physical")]
use gravity_universe::physical::Combined;
use gravity_universe::{
    FEATURE, Orbital, build_world,
    flight::v1::{Burn, Vec3},
    orbit::v1::{self as api, action::Operation},
};
use serde_json::{Value, json};
use std::collections::BTreeMap;

const PILOTS: u32 = 128;

fn session(actor: Actor) -> Session {
    Session {
        actor,
        id: format!("session.{actor}"),
    }
}
/// `count` burns, `gap` apart. Each lasts until just before the next.
fn plan(id: &str, start_us: i64, gap: i64, count: i64) -> Operation {
    let burn = |i| Burn {
        burn_id: format!("b{i}"),
        frame_id: "primary".into(),
        engine_group_id: "main".into(),
        start_us: Some(start_us + i * gap),
        duration_us: Some(gap - 1),
        reserve_mg: Some(0),
        throttle_ppm: Some(1),
        thrust_axis: Some(Vec3 {
            x: Some(1.),
            y: Some(0.),
            z: Some(0.),
        }),
    };
    Operation::Arm(api::Schedule {
        plan: id.into(),
        burns: (0..count).map(burn).collect(),
    })
}
/// A running world with every pilot holding their controls.
struct World<A: Adapter> {
    app: A,
    now: Domain<A::Simulation>,
    sent: u64,
}
impl<A: Adapter> World<A>
where
    A::Simulation: Model<Action = Action>,
{
    fn new(app: A, now: Domain<A::Simulation>) -> Self {
        let mut w = Self { app, now, sent: 0 };
        let claims = w.everyone(|_| wire::command::Op::Claim(true));
        assert_eq!(claims, BTreeMap::from([("CLAIMED".into(), PILOTS)]));
        w
    }
    /// Every pilot sends one command in the same tick. Returns the receipt codes.
    fn everyone(&mut self, op: impl Fn(Actor) -> wire::command::Op) -> BTreeMap<String, u32> {
        let batch: Vec<_> = (1..=PILOTS)
            .map(|actor| {
                self.sent += 1;
                let lease = self.now.leases.get(&flight_slot(actor.into()));
                let command = wire::Command {
                    id: format!("c{}", self.sent),
                    slot: Some(flight_slot(actor.into()).into()),
                    owner_epoch: Some(1),
                    config: Some(1),
                    lease: lease.map(|l| l.id.clone()).unwrap_or_default(),
                    expires_us: Some(self.now.now + 1_000_000),
                    op: Some(op(actor)),
                };
                Input::Command(Request {
                    session: session(actor),
                    order: parse_order(&self.app, command).unwrap(),
                    issue: format!("lease.{actor}"),
                    rtt_us: 0,
                })
            })
            .collect();
        let mut codes = BTreeMap::new();
        for r in self.step(&batch).receipts {
            *codes.entry(r.outcome).or_default() += 1;
        }
        codes
    }
    fn act(&mut self, op: impl Fn(Actor) -> Operation) -> BTreeMap<String, u32> {
        self.everyone(|actor| {
            let action = api::Action {
                operation: Some(op(actor)),
            };
            wire::command::Op::Invoke(payload(FEATURE, &action))
        })
    }
    fn step(&mut self, batch: &[Sealed<A::Simulation>]) -> Effects {
        let (next, effects) = self
            .now
            .propose(batch)
            .unwrap_or_else(|e| panic!("the world stopped after tick {}: {e}", self.now.tick));
        self.now = next;
        effects
    }
    /// The most events in one tick from now until `until_us`.
    fn busiest(&mut self, until_us: i64) -> usize {
        let mut most = 0;
        while self.now.now < until_us {
            most = most.max(self.step(&[]).events.len());
        }
        most
    }
}
fn all(code: &str) -> BTreeMap<String, u32> {
    BTreeMap::from([(code.into(), PILOTS)])
}

fn hostile_crowd<A: Adapter>(app: A, world: Domain<A::Simulation>)
where
    A::Simulation: Model<Action = Action>,
{
    let mut w = World::new(app, world);
    // Everything lands inside one tick two seconds ahead. No two pilots share an instant.
    let tick = w.now.boundary(w.now.tick + 120).unwrap() + 1;
    let own = |actor: Actor| tick + i64::from(actor) * 8;
    // The plans which used to stop the world for good.
    for n in 0..4 {
        let dense = |a| plan(&format!("dense{n}"), own(a) + n * 32, 2, 16);
        assert_eq!(w.act(dense), all("TOO_FREQUENT"));
    }
    // The limit holds for a run that is spread over several plans.
    assert_eq!(w.act(|a| plan("a", own(a), 250_000, 3)), all("SCHEDULED"));
    assert_eq!(
        w.act(|a| plan("b", own(a) + 750_000, 2, 1)),
        all("SCHEDULED")
    );
    for late in [750_002, 999_999] {
        assert_eq!(
            w.act(|a| plan("c", own(a) + late, 2, 1)),
            all("TOO_FREQUENT")
        );
    }
    assert_eq!(
        w.act(|a| plan("c", own(a) + 1_000_000, 2, 1)),
        all("SCHEDULED")
    );
    // The end of one burn, and the start and end of the next, each at its own instant.
    let clock = std::time::Instant::now();
    assert_eq!(w.busiest(tick + 1_100_000), 3 * PILOTS as usize);
    eprintln!(
        "the ticks around the busiest one took {:.1?}",
        clock.elapsed()
    );

    // Fill every queue, then have everyone drop it at once.
    let takeover = |_| Operation::Takeover(true);
    assert_eq!(w.act(takeover), all("MANUAL_MODE"));
    for n in 0..4 {
        let at = w.now.now + 1_000_000 + n * 16_000_000;
        let full = |_| plan(&format!("full{n}"), at, 250_000, 16);
        assert_eq!(w.act(full), all("SCHEDULED"));
    }
    let before: u64 = w.now.cursors.values().sum();
    assert_eq!(w.act(takeover), all("MANUAL_MODE"));
    let dropped = w.now.cursors.values().sum::<u64>() - before;
    assert_eq!(dropped, 65 * u64::from(PILOTS));
    w.busiest(w.now.now + 100_000);
}
#[test]
fn a_hostile_crowd_cannot_stop_a_fleet() {
    hostile_crowd(Orbital, build_world(PILOTS, Access::SharedService).unwrap());
}
#[cfg(feature = "physical")]
#[test]
fn a_hostile_crowd_cannot_stop_a_physical_world() {
    let app = Combined::new(false);
    let world = app.model(PILOTS, Access::SharedService).unwrap();
    hostile_crowd(app, world);
}

/// Put 64 burns of every ship into one tick, as a world saved by an older build can hold.
fn overfill(fleet: &mut Fleet, start_us: i64) {
    for (id, ship) in &mut fleet.ships {
        // One microsecond burns, back to back with those of the next ship.
        let start_us = start_us + 128 * (*id as i64 - 1);
        let mut saved = json!(ship.vehicle);
        let legs: Vec<Value> = (0..64)
            .map(|i| {
                json!({"id":format!("b{i}"),"start_us":(start_us + 2 * i).to_string(),"duration_us":"1",
                    "reserve_mg":0,"power":{"axis":[1.,0.,0.],"throttle_ppm":1}})
            })
            .collect();
        saved["plans"] = json!([{"id":"stuck","legs":legs}]);
        ship.vehicle = serde_json::from_value(saved).unwrap();
        ship.vehicle.validate().unwrap();
    }
}
fn recovers<M: Model>(mut world: Domain<M>, overfill: impl Fn(&mut M, i64)) {
    let next = world.boundary(1).unwrap();
    overfill(&mut world.model, next - 16_500);
    world.validate().unwrap();
    // A restart begins with this step.
    let clock = std::time::Instant::now();
    let (world, effects) = world.propose(&[Input::Resume]).unwrap();
    eprintln!("the overfull tick took {:.1?}", clock.elapsed());
    assert_eq!(effects.events.len(), 128 * PILOTS as usize);
    assert!(world.propose(&[]).unwrap().1.events.is_empty());
}
#[test]
fn a_fleet_that_was_saved_overfull_recovers() {
    let world = build_world(PILOTS, Access::SharedService).unwrap();
    recovers(world, overfill);
}
#[cfg(feature = "physical")]
#[test]
fn a_physical_world_that_was_saved_overfull_recovers() {
    let world = Combined::new(false)
        .model(PILOTS, Access::SharedService)
        .unwrap();
    recovers(world, |m, at| overfill(&mut m.fleet, at));
}
/// The rules got a new name, so a saved world has to be upgraded. The model did not
/// change shape. A world that is stuck leaves its overfull tick behind this way.
#[tokio::test]
#[ignore = "private postgres"]
async fn a_stuck_world_upgrades_from_the_old_rules() -> anyhow::Result<()> {
    use gravity_store::{Journal, Key, Plan, audit, connect, upgrade};
    const OLD: &str = "gravity.fleet.1.0.0";
    let pool = connect().await?;
    let key = Key::new("stuck", "main")?;
    let mut old = build_world(PILOTS, Access::SharedService)?;
    let tick = old.boundary(6).unwrap();
    overfill(&mut old.model, tick - 16_500);
    let mut journal = Journal::acquire(pool.clone(), key.clone(), OLD, old).await?;
    for _ in 0..5 {
        journal.commit(&[]).await?;
    }
    drop(journal);
    let fresh = build_world(PILOTS, Access::SharedService)?;
    let plan = Plan {
        from: OLD,
        to: gravity_universe::RULES,
        tick: 5,
        initial: fresh.clone(),
    };
    upgrade(&pool, &key, plan, |saved: &Domain<Fleet>| {
        Ok(saved.model.clone())
    })
    .await?;
    let mut journal =
        Journal::acquire(pool.clone(), key.clone(), gravity_universe::RULES, fresh).await?;
    let effects = journal.commit(&[Input::Resume]).await?;
    assert_eq!(effects.events.len(), 128 * PILOTS as usize);
    journal.commit(&[]).await?;
    assert_eq!(journal.state().tick, 7);
    audit::<Fleet>(&pool, &key, OLD).await?;
    audit::<Fleet>(&pool, &key, gravity_universe::RULES).await?;
    Ok(())
}
