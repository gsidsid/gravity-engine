//! Seeing is not controlling, checked against real control leases. An observer
//! with an admitted track sends every order and control sample it can build, and
//! the world must end up exactly as if it had sent nothing.
use gravity_authority::*;
use gravity_fleet::*;
use gravity_flight::{Burn, Plan, Power, Vector};
use gravity_regions::{Occluder, Receiver, Signal, Track, V, View, sensing::*};
use gravity_runtime::Id;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

const E: i64 = 9_007_199_254_740_993;
const HOLDER: Actor = 1;
const OBSERVER: Actor = 2;

fn session(actor: Actor, id: &str) -> Session {
    Session {
        actor,
        id: id.into(),
    }
}
/// The host issues lease `lease-N` to actor N, so a refusal cannot come from a
/// lease name that merely fails to match.
fn order<A, S>(who: &Session, id: &str, slot: Slot, lease: &str, op: Op<A>) -> Input<A, S> {
    Input::Command(Request {
        session: who.clone(),
        issue: format!("lease-{}", who.actor),
        rtt_us: 0,
        order: Order {
            id: id.into(),
            slot,
            epoch: 1,
            config: 1,
            lease: lease.into(),
            expires_us: E + 60_000_000,
            op,
        },
    })
}
fn steer<A, S>(
    who: &Session,
    slot: Slot,
    lease: &str,
    sequence: u64,
    issued_us: i64,
    value: S,
) -> Input<A, S> {
    Input::Sample(Sample {
        session: who.clone(),
        slot,
        lease: lease.into(),
        generation: 1,
        sequence,
        issued_us,
        value,
    })
}
/// Every operation and control value under every name and lease the observer
/// could know or guess, also from a session with the holder's session name.
fn attempts<A: Clone, S: Clone>(
    names: &[u64],
    channel: u32,
    now: i64,
    ops: &[Op<A>],
    values: &[S],
) -> Vec<Input<A, S>> {
    let mut all = vec![];
    for own in ["watch", "helm"] {
        let who = session(OBSERVER, own);
        for &entity in names {
            let slot = Slot { entity, channel };
            for lease in ["", "lease-1", "lease-2"] {
                for op in ops {
                    let id = format!("try-{}", all.len());
                    all.push(order(&who, &id, slot, lease, op.clone()));
                }
                // The first sample would arm a lease and the next would steer.
                for (k, value) in values.iter().enumerate() {
                    let sequence = 1_000 + k as u64;
                    all.push(steer(&who, slot, lease, sequence, now, value.clone()));
                }
            }
        }
    }
    all
}
fn outcomes(fx: &Effects, actor: Actor) -> BTreeSet<&str> {
    let own = fx.receipts.iter().filter(|r| r.actor == actor);
    own.map(|r| r.outcome.as_str()).collect()
}
/// Everything except the refusals themselves.
fn assert_same<M: Model + PartialEq + std::fmt::Debug>(a: &Domain<M>, b: &Domain<M>) {
    assert_eq!((a.tick, a.now), (b.tick, b.now));
    assert_eq!(a.leases, b.leases);
    assert_eq!(a.cursors, b.cursors);
    assert_eq!(a.model, b.model);
}

// A small yard of valves. The rule decides who may ask for control.
const BEACON: u64 = 880_000_000_000_110;
const TUG: u64 = 880_000_000_000_120;
const HIDDEN: u64 = 880_000_000_000_999;
const BEACON_HANDLE: u64 = 3;
const HIDDEN_HANDLE: u64 = 4;
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
enum Rule {
    /// Only the owner may claim.
    Owner,
    /// The owner, and any actor whose view admits a track on the object.
    Tracked,
    /// A mistake: anyone may claim whatever exists.
    Exists,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
struct Yard {
    rule: Rule,
    level: BTreeMap<u64, u32>,
    tracked: BTreeSet<(Actor, u64)>,
    fired: Vec<Actor>,
}
impl Model for Yard {
    type Action = u8;
    type Control = u32;
    fn validate(&self, _: i64) -> Result<(), String> {
        Ok(())
    }
    fn permit(&self, actor: Actor, slot: Slot, _: &Op<u8>) -> Option<Permit> {
        let allowed = match self.rule {
            Rule::Owner => actor == HOLDER,
            Rule::Tracked => actor == HOLDER || self.tracked.contains(&(actor, slot.entity)),
            Rule::Exists => true,
        };
        (allowed && self.level.contains_key(&slot.entity)).then_some(Permit {
            epoch: 1,
            config: 1,
            lease_required: true,
        })
    }
    fn arrive(&mut self, _: i64, _: &mut Emit) -> Result<(), String> {
        Ok(())
    }
    fn apply(&mut self, call: Call<u8>, _: &u8, _: &mut Emit) -> Result<&'static str, String> {
        self.fired.push(call.actor);
        Ok("FIRED")
    }
    fn neutral(value: &u32) -> bool {
        *value == 0
    }
    fn control(&mut self, slot: Slot, v: Option<&u32>, _: &mut Emit) -> Result<bool, String> {
        self.level.insert(slot.entity, v.copied().unwrap_or(0));
        Ok(true)
    }
}
/// What the observer receives. The hidden object is behind a rock.
fn view(hidden: bool) -> View {
    let signal = |id, x| Signal {
        entity: Id(id),
        position_m: V::new(x, 0., 0.),
        watts: 1e6,
        channel: 7,
    };
    let mut sources = vec![signal(BEACON, 30.)];
    if hidden {
        sources.push(signal(HIDDEN, -50.));
    }
    let rock = Occluder {
        center_m: V::new(-20., 0., 0.),
        radius_m: 5.,
    };
    receiver().project(E, Id(1), &sources, &[rock], 8).unwrap()
}
fn receiver() -> Receiver {
    Receiver {
        observer: Id(OBSERVER.into()),
        position_m: V::zeros(),
        channel: 7,
        threshold_w_m2: 1e-3,
        max_m: 100.,
        scope: BTreeMap::from([
            (Id(BEACON), Id(BEACON_HANDLE)),
            (Id(HIDDEN), Id(HIDDEN_HANDLE)),
        ]),
        validity_us: 1_000_000,
    }
}
fn yard(rule: Rule, hidden: bool) -> Domain<Yard> {
    let view = view(hidden);
    let admits = |handle: &Id| {
        let observer = Id(OBSERVER.into());
        let track = Track {
            observer,
            revision: Id(1),
            handle: *handle,
        };
        view.admit(track, E + 20_000)
    };
    let tracked: BTreeSet<_> = receiver()
        .scope
        .iter()
        .filter(|(_, handle)| admits(handle))
        .map(|(id, _)| (OBSERVER, id.0))
        .collect();
    assert_eq!(tracked, BTreeSet::from([(OBSERVER, BEACON)]));
    let mut level = BTreeMap::from([(BEACON, 0), (TUG, 0)]);
    if hidden {
        level.insert(HIDDEN, 0);
    }
    let yard = Yard {
        rule,
        level,
        tracked,
        fired: vec![],
    };
    Domain::new(E, 60, yard).unwrap()
}
fn valve(entity: u64) -> Slot {
    Slot { entity, channel: 0 }
}
const OPS: [Op<u8>; 3] = [Op::Claim, Op::Release, Op::Invoke(1)];

#[test]
fn a_track_gives_no_use_of_another_actors_lease() {
    let helm = session(HOLDER, "helm");
    for rule in [Rule::Owner, Rule::Tracked] {
        let free = yard(rule, true);
        let (held, fx) = free
            .propose(&[order(&helm, "claim", valve(BEACON), "", Op::Claim)])
            .unwrap();
        assert_eq!(outcomes(&fx, HOLDER), BTreeSet::from(["CLAIMED"]));
        // The holder arms, steers and acts while the observer tries everything
        // in the same ticks, before and after the holder's own inputs.
        for observer_first in [true, false] {
            let (mut busy, mut quiet) = (held.clone(), held.clone());
            for (k, level) in [0, 5, 6].into_iter().enumerate() {
                let own = vec![
                    steer(
                        &helm,
                        valve(BEACON),
                        "lease-1",
                        1 + k as u64,
                        quiet.now,
                        level,
                    ),
                    order(&helm, "fire", valve(BEACON), "lease-1", Op::Invoke(1)),
                ];
                let rival = attempts(&[BEACON, BEACON_HANDLE], 0, quiet.now, &OPS, &[0, 9]);
                let both = if observer_first {
                    [rival, own.clone()].concat()
                } else {
                    [own.clone(), rival].concat()
                };
                let (a, a_fx) = busy.propose(&both).unwrap();
                let (b, b_fx) = quiet.propose(&own).unwrap();
                assert_same(&a, &b);
                assert_eq!(a_fx.events, b_fx.events);
                assert_eq!(outcomes(&a_fx, HOLDER), BTreeSet::from(["FIRED"]));
                let refused = match rule {
                    Rule::Owner => BTreeSet::from(["FORBIDDEN"]),
                    // The bare handle is still not a name the host accepts.
                    _ => BTreeSet::from(["FORBIDDEN", "LEASE_REQUIRED", "OCCUPIED"]),
                };
                assert_eq!(outcomes(&a_fx, OBSERVER), refused);
                assert_eq!(b.model.level[&BEACON], level);
                assert_eq!(b.leases[&valve(BEACON)].applied, 1 + k as u64);
                (busy, quiet) = (a, b);
            }
            assert_eq!(busy.model.fired, [HOLDER; 3]);
        }
        // Without any lease on the object, the track alone cannot act or steer.
        let uses = [Op::Release, Op::Invoke(1)];
        let rival = attempts(&[BEACON, BEACON_HANDLE], 0, free.now, &uses, &[0, 9]);
        let (after, fx) = free.propose(&rival).unwrap();
        assert_same(&after, &free.propose(&[]).unwrap().0);
        assert!(!outcomes(&fx, OBSERVER).contains("FIRED"));
    }
}

#[test]
fn a_lease_on_one_object_does_not_reach_another() {
    let (helm, watch) = (session(HOLDER, "helm"), session(OBSERVER, "watch"));
    let mut d = yard(Rule::Tracked, false);
    d.model.tracked.insert((OBSERVER, TUG));
    let claims = [
        order(&helm, "a", valve(BEACON), "", Op::Claim),
        order(&watch, "b", valve(TUG), "", Op::Claim),
    ];
    let (d, fx) = d.propose(&claims).unwrap();
    assert_eq!(outcomes(&fx, OBSERVER), BTreeSet::from(["CLAIMED"]));
    // The observer now holds a real `lease-2`, which works on the tug only.
    let rival = attempts(&[BEACON], 0, d.now, &OPS, &[0, 9]);
    let (after, fx) = d.propose(&rival).unwrap();
    assert_same(&after, &d.propose(&[]).unwrap().0);
    assert_eq!(
        outcomes(&fx, OBSERVER),
        BTreeSet::from(["LEASE_REQUIRED", "OCCUPIED"])
    );
    let fire = order(&watch, "c", valve(TUG), "lease-2", Op::Invoke(1));
    let (after, _) = d.propose(&[fire]).unwrap();
    assert_eq!(after.model.fired, [OBSERVER]);
}

#[test]
fn control_changes_hands_only_when_the_holder_or_host_ends_the_lease() {
    let (helm, watch) = (session(HOLDER, "helm"), session(OBSERVER, "watch"));
    let claim = |who| order(who, "claim", valve(BEACON), "", Op::Claim);
    let fire = |who, lease| order(who, "fire", valve(BEACON), lease, Op::Invoke(1));
    let (held, _) = yard(Rule::Tracked, false).propose(&[claim(&helm)]).unwrap();
    let release = order(&helm, "done", valve(BEACON), "lease-1", Op::Release);
    let (free, fx) = held.propose(&[release]).unwrap();
    assert_eq!(outcomes(&fx, HOLDER), BTreeSet::from(["RELEASED"]));
    let (taken, fx) = free.propose(&[claim(&watch)]).unwrap();
    assert_eq!(outcomes(&fx, OBSERVER), BTreeSet::from(["CLAIMED"]));
    // Now the old holder is the one without a lease.
    let (after, fx) = taken
        .propose(&[fire(&helm, "lease-1"), fire(&watch, "lease-2")])
        .unwrap();
    assert_eq!(outcomes(&fx, HOLDER), BTreeSet::from(["LEASE_REQUIRED"]));
    assert_eq!(after.model.fired, [OBSERVER]);
    // Under this rule the host takes the lease back when the track is lost.
    let mut lost = taken;
    lost.model.tracked.clear();
    let (after, fx) = lost.propose(&[]).unwrap();
    assert!(after.leases.is_empty());
    assert_eq!(fx.events[0].kind, "REVOKED");
}

#[test]
fn a_hidden_object_answers_like_a_missing_one() {
    assert_eq!(view(true), view(false));
    let helm = session(HOLDER, "helm");
    let ask = |rule, hidden: bool, held: bool| {
        let mut d = yard(rule, hidden);
        if hidden && held {
            let claim = order(&helm, "claim", valve(HIDDEN), "", Op::Claim);
            d = d.propose(&[claim]).unwrap().0;
            assert_eq!(d.leases.len(), 1);
        } else {
            d = d.propose(&[]).unwrap().0;
        }
        let rival = attempts(&[HIDDEN, HIDDEN_HANDLE], 0, d.now, &OPS, &[0, 9]);
        let (after, fx) = d.propose(&rival).unwrap();
        assert_same(&after, &d.propose(&[]).unwrap().0);
        assert_eq!(outcomes(&fx, OBSERVER), BTreeSet::from(["FORBIDDEN"]));
        fx
    };
    for rule in [Rule::Owner, Rule::Tracked] {
        let missing = ask(rule, false, false);
        assert_eq!(ask(rule, true, false), missing);
        assert_eq!(ask(rule, true, true), missing);
    }
    // The comparison can fail. A rule that ignores what the actor can see tells
    // it which objects exist, although the view itself leaks nothing.
    let probe = |hidden| {
        let who = session(OBSERVER, "watch");
        let claim = order(&who, "probe", valve(HIDDEN), "", Op::Claim);
        yard(Rule::Exists, hidden).propose(&[claim]).unwrap().1
    };
    assert_ne!(probe(true), probe(false));
}

#[test]
fn a_share_reveals_where_the_sender_was_and_gives_no_lease() {
    let sender = Id(7001);
    let origin = V::new(10., -4., 2.);
    let everywhere = Cone {
        axis: V::x(),
        radians: std::f64::consts::PI,
    };
    let sensor = Instrument {
        id: Id(51),
        frame: Id(1),
        cone: everywhere,
        min_hz: 400,
        max_hz: 450,
        cadence_us: 1_000,
        propagation: Propagation::Instant,
        release_fraction: 1.,
        range_resolution_m: 0.5,
        cap: 4,
    };
    let beacon = Emitter {
        signal: Signal {
            entity: Id(BEACON),
            position_m: V::new(30., 0., 0.),
            watts: 1e6,
            channel: 7,
        },
        lobe: everywhere,
        hz: 410,
        start_us: E,
        end_us: E + 1_000_000,
    };
    let own = Receiver {
        observer: sender,
        position_m: origin,
        ..receiver()
    };
    let emitters = BTreeMap::from([(Id(BEACON), beacon)]);
    let scene = Scene {
        at_us: E,
        frame: Id(1),
        emitters: &emitters,
        blocking: &[],
    };
    let mut scanner = Scanner::new(sensor, sender, E).unwrap();
    scanner.poll(E, &own, scene).unwrap().unwrap();
    let recipient = Id(OBSERVER.into());
    let request = Share {
        observer: sender,
        recipient,
        revision: Id(1),
        handle: Id(BEACON_HANDLE),
    };
    let grant = ShareGrant {
        sender,
        recipient,
        until_us: E + 1_000_000,
        handles: BTreeMap::from([(Id(BEACON), Id(41))]),
    };
    let share = scanner.share(E + 1, request, &grant).unwrap();
    // Exactly where the sender's instrument was, not rounded.
    assert_eq!(share.origin_m, origin);
    // The guide lists these fields. A new one needs a decision and a new line.
    let packet = serde_json::to_value(&share).unwrap();
    let keys = |v: &serde_json::Value| -> BTreeSet<String> {
        v.as_object().unwrap().keys().cloned().collect()
    };
    let expected = |names: &[&str]| names.iter().map(|n| n.to_string()).collect();
    let outer: BTreeSet<_> = expected(&[
        "recipient",
        "frame",
        "origin_m",
        "emitted_us",
        "expires_us",
        "reading",
    ]);
    let inner: BTreeSet<_> = expected(&[
        "handle",
        "direction",
        "distance_m",
        "uncertainty_m",
        "flux_w_m2",
        "hz",
    ]);
    assert_eq!(keys(&packet), outer);
    assert_eq!(keys(&packet["reading"]), inner);

    // The recipient has the position of the beacon, and still cannot touch it.
    let mut d = yard(Rule::Tracked, false);
    d.model.tracked.clear();
    let names = [share.reading.handle.0, BEACON_HANDLE, BEACON];
    let rival = attempts(&names, 0, d.now, &OPS, &[0, 9]);
    let (after, fx) = d.propose(&rival).unwrap();
    assert_same(&after, &d.propose(&[]).unwrap().0);
    assert_eq!(outcomes(&fx, OBSERVER), BTreeSet::from(["FORBIDDEN"]));
}

// The same questions for ships, with the engine's own flight rules.
fn burn(id: &str) -> Plan {
    let leg = Burn {
        id: "push".into(),
        start_us: E + 500_001,
        duration_us: 400_000,
        reserve_mg: 0,
        power: Power {
            axis: Vector::y(),
            throttle_ppm: 1_000_000,
        },
    };
    Plan {
        id: id.into(),
        legs: [leg].into(),
    }
}
fn arm(plan: &str) -> Op<Action> {
    Op::Invoke(Action::Arm {
        frame: "primary".into(),
        engine: "main".into(),
        plan: burn(plan),
    })
}
fn ship_attempts(target: u64, handle: u64, now: i64) -> Vec<Sealed<Fleet>> {
    let invoke = Op::Invoke;
    let ops = [
        Op::Claim,
        Op::Release,
        arm("theirs"),
        invoke(Action::Cancel {
            plan: "private".into(),
        }),
        invoke(Action::Takeover),
        invoke(Action::Valve { open: false }),
        invoke(Action::Donate {
            to: OBSERVER.into(),
            recipient_epoch: 1,
            amount_mg: 1,
        }),
    ];
    let thrust = Manual(Some(Power {
        axis: Vector::x(),
        throttle_ppm: 1_000_000,
    }));
    let values = [Manual(None), thrust];
    attempts(
        &[target, handle],
        flight_slot(target).channel,
        now,
        &ops,
        &values,
    )
}
/// The observer flies ship 2. Ship 1 belongs to the holder. Neither names the
/// other as a service peer, so sight is all the observer has.
fn fleet(access: Access) -> Fleet {
    let mut f = formation(E, 2, access).unwrap();
    for ship in f.ships.values_mut() {
        ship.service.clear();
    }
    f
}

#[test]
fn a_ship_in_sight_cannot_be_flown_by_its_observer() {
    let helm = session(HOLDER, "helm");
    let slot = flight_slot(1);
    for access in [Access::SharedService, Access::Isolated] {
        let start = Domain::new(E, 60, fleet(access)).unwrap();
        let claim = [order(&helm, "claim", slot, "", Op::Claim)];
        let (held, _) = start.propose(&claim).unwrap();
        // Once with a planned burn and once with manual thrust.
        for planned in [true, false] {
            let (mut busy, mut quiet) = (held.clone(), held.clone());
            for tick in 0..60 {
                let seen = busy.model.observe(OBSERVER, OBSERVER.into()).unwrap();
                assert_eq!(seen.contacts.len(), 1);
                let own = if planned && tick == 0 {
                    vec![order(&helm, "plan", slot, "lease-1", arm("private"))]
                } else if planned {
                    vec![]
                } else {
                    let power = (tick > 0).then_some(Power {
                        axis: Vector::y(),
                        throttle_ppm: 500_000,
                    });
                    let value = Manual(power);
                    vec![steer(&helm, slot, "lease-1", tick + 1, quiet.now, value)]
                };
                let rival = ship_attempts(1, seen.contacts[0].handle, quiet.now);
                let (a, a_fx) = busy.propose(&[rival, own.clone()].concat()).unwrap();
                let (b, b_fx) = quiet.propose(&own).unwrap();
                assert_same(&a, &b);
                assert_eq!(a_fx.events, b_fx.events);
                assert_eq!(outcomes(&a_fx, OBSERVER), BTreeSet::from(["FORBIDDEN"]));
                (busy, quiet) = (a, b);
            }
            // The holder really was flying: 0.4 s at 1 kg/s, or half thrust.
            let spent = busy.model.ships[&1].vehicle.spent_mg();
            if planned {
                assert_eq!(spent, 400_000);
            } else {
                assert!(spent > 400_000, "{spent}");
            }
        }
    }
}

#[test]
fn a_ship_out_of_sight_answers_like_no_ship() {
    // Ship 100 starts on the far side of the primary. Ship 3 is in range but
    // its beacon is off.
    for id in [3, 100] {
        let world = |exists: bool| {
            let mut f = formation(E, 100, Access::SharedService).unwrap();
            f.ships
                .retain(|k, _| [1, 2].contains(k) || (exists && *k == id));
            for ship in f.ships.values_mut() {
                ship.service.clear();
                if ship.owner == 3 {
                    ship.beacon_w = 0.;
                }
            }
            let f = Fleet::assemble(f.access, f.primary_radius_m, f.ships, f.scopes);
            Domain::new(E, 60, f.unwrap()).unwrap()
        };
        let ask = |exists: bool| {
            let d = world(exists);
            assert_eq!(d.model.ships.contains_key(&id), exists);
            let seen = d.model.observe(OBSERVER, OBSERVER.into()).unwrap();
            let handle = d.model.scopes[&OBSERVER][&Id(id)].0;
            let own = session(OBSERVER, "watch");
            let mut inputs = ship_attempts(id, handle, d.now);
            // Fuel offered from the observer's own ship must not find it either.
            let offer = Op::Invoke(Action::Donate {
                to: id,
                recipient_epoch: 1,
                amount_mg: 1,
            });
            inputs.push(order(&own, "own", flight_slot(2), "", Op::Claim));
            inputs.push(order(&own, "offer", flight_slot(2), "lease-2", offer));
            let (after, fx) = d.propose(&inputs).unwrap();
            let last: Vec<_> = fx.receipts.iter().rev().take(2).collect();
            assert_eq!(last[0].outcome, "UNAVAILABLE");
            assert_eq!(last[1].outcome, "CLAIMED");
            (seen, after.model.observe(OBSERVER, OBSERVER.into()), fx)
        };
        assert_eq!(ask(true), ask(false));
    }
}
