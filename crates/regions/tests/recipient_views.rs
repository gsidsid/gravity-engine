//! Two observing groups share one world. The host drives the same history with
//! and without an object that a group cannot detect, then compares the exact
//! bytes and the exact set of admitted actions that every recipient receives.
use gravity_regions::{Detection, Occluder, Receiver, Signal, Track, V, View, sensing::*};
use gravity_runtime::Id;
use serde_json::{Value, json};
use std::{collections::BTreeMap, ops::Range};

// Global keys are long and distinctive so that a leak is searchable in JSON.
const BEACON_7: Id = Id(880_000_000_000_110);
const BEACON_9: Id = Id(880_000_000_000_120);
const FREIGHTER: Id = Id(880_000_000_000_130);
const PROBE: Id = Id(880_000_000_000_140);
const LATE: Id = Id(880_000_000_000_150);
const FRAME: Id = Id(1);
// Recipients. Alpha and Beta own instruments; the others only receive shares.
const ALPHA: Id = Id(7001);
const BETA: Id = Id(7002);
const MATE: Id = Id(7003);
const LIAISON: Id = Id(7004);
const RECIPIENTS: [Id; 4] = [ALPHA, BETA, MATE, LIAISON];
const HIDDEN_HANDLE: Id = Id(6);
const LATE_HANDLE: Id = Id(5);
const STEPS: usize = 9;
const HANDLES: Range<u64> = 0..64;

fn at(step: usize) -> i64 {
    10 + 100 * step as i64
}
fn emitter(id: Id, channel: u16, position_m: V, watts: f64) -> Emitter {
    Emitter {
        signal: Signal {
            entity: id,
            position_m,
            watts,
            channel,
        },
        lobe: Cone {
            axis: V::x(),
            radians: std::f64::consts::PI,
        },
        hz: 410,
        start_us: 0,
        end_us: 1_000_000,
    }
}
fn instrument(id: u64, cadence_us: i64, propagation: Propagation, cap: u16) -> Instrument {
    Instrument {
        id: Id(id),
        frame: FRAME,
        cone: Cone {
            axis: V::x(),
            radians: 1.5,
        },
        min_hz: 400,
        max_hz: 450,
        cadence_us,
        propagation,
        release_fraction: 0.6,
        range_resolution_m: 0.5,
        cap,
    }
}

#[derive(Clone)]
struct Setup {
    alpha: Receiver,
    beta: Receiver,
    blocking: Vec<Occluder>,
    hidden: Option<Emitter>,
    /// Steps during which Alpha may observe LATE.
    late: Range<usize>,
    /// Steps during which Alpha's freighter track is shared across groups.
    cross: Range<usize>,
}
impl Setup {
    /// Alpha: 120 m on channel 7 behind a rock. Beta: 900 m on channel 9 behind a hull.
    fn new() -> Self {
        let receiver = |observer, y, channel, max_m, validity_us, scope: &[(Id, u64)]| Receiver {
            observer,
            position_m: V::new(0., y, 0.),
            channel,
            threshold_w_m2: 1e-3,
            max_m,
            scope: scope.iter().map(|(k, v)| (*k, Id(*v))).collect(),
            validity_us,
        };
        // Both scopes name every ordinary object, so channel, range and
        // occlusion do the filtering rather than an empty assignment.
        Self {
            alpha: receiver(
                ALPHA,
                0.,
                7,
                120.,
                150,
                &[(BEACON_7, 3), (FREIGHTER, 4), (BEACON_9, 8), (PROBE, 9)],
            ),
            beta: receiver(
                BETA,
                -400.,
                9,
                900.,
                250,
                &[(BEACON_9, 11), (PROBE, 12), (BEACON_7, 13), (FREIGHTER, 14)],
            ),
            blocking: vec![
                Occluder {
                    center_m: V::new(40., 30., 0.),
                    radius_m: 6.,
                },
                Occluder {
                    center_m: V::new(100., -500., 0.),
                    radius_m: 20.,
                },
            ],
            hidden: None,
            late: 3..6,
            cross: 2..7,
        }
    }
    fn world(&self, step: usize) -> BTreeMap<Id, Emitter> {
        let s = step as f64;
        let mut all = vec![
            emitter(BEACON_7, 7, V::new(30., 0., 0.), 5e3),
            emitter(BEACON_9, 9, V::new(30., 0., 1.), 5e6),
            emitter(FREIGHTER, 7, V::new(60. + s, -10., 0.), 5e3),
            emitter(PROBE, 9, V::new(500., -400. - s, 0.), 5e6),
            emitter(LATE, 7, V::new(45., -20. - s, 0.), 5e3),
        ];
        if let Some(mut h) = self.hidden.clone() {
            // Moving and flickering hidden state must be as silent as static state.
            h.signal.position_m.z += 0.1 * s;
            h.signal.watts *= 1. + 0.25 * (step % 3) as f64;
            all.push(h);
        }
        all.into_iter().map(|e| (e.signal.entity, e)).collect()
    }
    fn alpha_at(&self, step: usize) -> Receiver {
        let mut r = self.alpha.clone();
        if self.late.contains(&step) {
            r.scope.insert(LATE, LATE_HANDLE);
        }
        r
    }
    /// Exactly the visible count, so one leaked slot would set `truncated`.
    fn alpha_cap(&self, step: usize) -> usize {
        2 + usize::from(self.late.contains(&step))
    }
    fn grants(&self, step: usize) -> Vec<ShareGrant> {
        let grant = |recipient, until_us, handles: &[(Id, u64)]| ShareGrant {
            sender: ALPHA,
            recipient,
            until_us,
            handles: handles
                .iter()
                .map(|(k, v)| (*k, Id(*v)))
                // The host would even permit sharing the hidden object, if seen.
                .chain(self.hidden.iter().map(|h| (h.signal.entity, Id(29))))
                .collect(),
        };
        let mut all = vec![grant(MATE, 760, &[(BEACON_7, 21), (FREIGHTER, 22)])];
        if self.cross.contains(&step) {
            all.push(grant(LIAISON, i64::MAX, &[(FREIGHTER, 41)]));
        }
        all
    }
}

/// Every action a recipient could name, reduced to the ones the view admits.
fn admitted(view: &View, now: i64) -> Vec<(Id, Id, Id)> {
    let mut out = vec![];
    for observer in RECIPIENTS {
        for revision in 0..=STEPS as u64 + 1 {
            for handle in HANDLES {
                let t = Track {
                    observer,
                    revision: Id(revision),
                    handle: Id(handle),
                };
                if view.admit(t, now) {
                    out.push((t.observer, t.revision, t.handle));
                }
            }
        }
    }
    out
}

/// Per step and recipient, the serialized record handed to that recipient.
type Journal = Vec<BTreeMap<Id, String>>;
struct Run {
    journal: Journal,
    /// Authority state after each step. Never sent.
    private: Vec<String>,
}

fn run(setup: &Setup, restore_after: Option<usize>) -> Run {
    let mut alpha =
        Scanner::new(instrument(51, 100, Propagation::DelayUs(10), 3), ALPHA, 10).unwrap();
    let mut beta = Scanner::new(instrument(52, 200, Propagation::Instant, 2), BETA, 10).unwrap();
    let (mut journal, mut private) = (vec![], vec![]);
    for step in 0..STEPS {
        let (now, emitters) = (at(step), setup.world(step));
        let scene = |at_us| Scene {
            at_us,
            frame: FRAME,
            emitters: &emitters,
            blocking: &setup.blocking,
        };
        let sources: Vec<_> = emitters.values().map(|e| e.signal.clone()).collect();
        let mut row = BTreeMap::new();
        let receiver = setup.alpha_at(step);
        for (receiver, scanner, cap, due) in [
            (&receiver, &mut alpha, setup.alpha_cap(step), now - 10),
            (&setup.beta, &mut beta, 2, now),
        ] {
            let report = scanner.poll(now, receiver, scene(due)).unwrap();
            // The revision is the recipient's own count, not a world counter.
            let revision = scanner.last(now).unwrap().revision;
            let view = receiver
                .project(now, revision, &sources, &setup.blocking, cap)
                .unwrap();
            let decision = (0..=3)
                .map(|n| view.decide(n).map(|t| t.handle))
                .collect::<Vec<_>>();
            row.insert(
                receiver.observer,
                json!({"report": report, "view": view, "actions": admitted(&view, now + 40), "decision": decision})
                    .to_string(),
            );
        }
        // Restore between the sample and its shares, while a report is retained.
        private.push(serde_json::to_string(&(&alpha, &beta)).unwrap());
        if restore_after == Some(step) {
            (alpha, beta) = serde_json::from_str(private.last().unwrap()).unwrap();
        }
        // Shares are requested between samples. Probe every handle and every
        // revision so that refusals are compared as well as grants.
        let grants = setup.grants(step);
        for recipient in [MATE, LIAISON] {
            let mut packets: Vec<Value> = vec![];
            for revision in 0..=STEPS as u64 + 1 {
                for handle in HANDLES {
                    let request = Share {
                        observer: ALPHA,
                        recipient,
                        revision: Id(revision),
                        handle: Id(handle),
                    };
                    // Trying other recipients' grants must also fail.
                    for grant in &grants {
                        if let Some(p) = alpha.share(now + 40, request, grant) {
                            packets.push(json!(p));
                        }
                    }
                }
            }
            row.insert(recipient, json!(packets).to_string());
        }
        journal.push(row);
    }
    Run { journal, private }
}

fn parsed(run: &Run, step: usize, who: Id) -> Value {
    serde_json::from_str(&run.journal[step][&who]).unwrap()
}
fn handles(record: &Value) -> Vec<String> {
    let mut out: Vec<String> = record["view"]["hits"]
        .as_array()
        .unwrap()
        .iter()
        .map(|h| h["handle"].as_str().unwrap().into())
        .collect();
    out.sort();
    out
}

type Reveal = fn(&mut Setup);
/// Name, channel, position, whether both groups are assigned a handle, and the
/// one change that would make the object detectable.
fn hidden_cases() -> Vec<(&'static str, u16, V, bool, Reveal)> {
    vec![
        ("alpha occluded", 7, V::new(80., 60., 0.), true, |s| {
            s.blocking.remove(0);
        }),
        ("alpha range", 7, V::new(200., 0., 0.), true, |s| {
            s.alpha.max_m = 300.
        }),
        ("beta occluded", 9, V::new(200., -600., 0.), true, |s| {
            s.blocking.remove(1);
        }),
        ("beta range", 9, V::new(1500., -400., 0.), true, |s| {
            s.beta.max_m = 2000.
        }),
        ("no channel", 8, V::new(10., 0., 0.), true, |s| {
            s.hidden.as_mut().unwrap().signal.channel = 7
        }),
        ("alpha unassigned", 7, V::new(5., 0., 0.), false, |s| {
            assign(s)
        }),
        ("beta unassigned", 9, V::new(5., -400., 0.), false, |s| {
            assign(s)
        }),
    ]
}
fn assign(s: &mut Setup) {
    let id = s.hidden.as_ref().unwrap().signal.entity;
    s.alpha.scope.insert(id, HIDDEN_HANDLE);
    s.beta.scope.insert(id, HIDDEN_HANDLE);
}

#[test]
fn hidden_objects_change_no_recipient_record_or_action() {
    let baseline = run(&Setup::new(), None);
    // Global keys before, between and after the visible ones.
    for id in [1, BEACON_9.0 + 5, LATE.0 + 5, u64::MAX].map(Id) {
        for (name, channel, position, scoped, reveal) in hidden_cases() {
            let mut setup = Setup::new();
            setup.hidden = Some(emitter(id, channel, position, 1e9));
            if scoped {
                assign(&mut setup);
            }
            let got = run(&setup, None);
            assert_eq!(baseline.journal, got.journal, "{name} {id:?}");
            // Equal private sensor state means no later sample can differ either.
            assert_eq!(baseline.private, got.private, "{name} {id:?}");

            // Positive control: the same object does show up once unhidden.
            reveal(&mut setup);
            let mut without = setup.clone();
            without.hidden = None;
            let (seen, unseen) = (run(&setup, None), run(&without, None));
            assert_ne!(unseen.journal, seen.journal, "{name} {id:?} is vacuous");
        }
    }
}

#[test]
fn groups_receive_only_their_own_scoped_records() {
    let run = run(&Setup::new(), None);
    for step in 0..STEPS {
        let late = Setup::new().late.contains(&step);
        let (a, b) = (parsed(&run, step, ALPHA), parsed(&run, step, BETA));
        let expected: &[&str] = if late { &["3", "4", "5"] } else { &["3", "4"] };
        assert_eq!(handles(&a), expected, "step {step}");
        assert_eq!(handles(&b), ["11", "12"], "step {step}");
        for record in [&a, &b] {
            assert_eq!(record["view"]["truncated"], false);
            // Actions name exactly the caller, its current revision and its hits.
            let actions = record["actions"].as_array().unwrap();
            assert_eq!(actions.len(), handles(record).len());
            for action in actions {
                assert_eq!(action[0], record["view"]["observer"]);
                assert_eq!(action[1], record["view"]["revision"]);
                assert!(handles(record).contains(&action[2].as_str().unwrap().into()));
            }
        }
        // Beta samples at half the rate and learns nothing of Alpha's cadence.
        assert_eq!(b["report"].is_null(), step % 2 == 1);
        assert_eq!(b["view"]["revision"], (step / 2 + 1).to_string());
        // No record holds any global key. The same search finds them in the
        // authority state, so the search itself works.
        for record in run.journal[step].values() {
            assert!(!record.contains("880000000000"), "{record}");
        }
        assert!(run.private[step].contains("880000000000"));
        // A share carries neither the sender's handle, revision nor identity.
        for who in [MATE, LIAISON] {
            for packet in parsed(&run, step, who).as_array().unwrap() {
                assert_eq!(packet["recipient"], who.0.to_string());
                let handle = packet["reading"]["handle"].as_str().unwrap();
                assert!(["21", "22", "41"].contains(&handle));
                for key in ["observer", "revision", "sender", "instrument"] {
                    assert!(packet.get(key).is_none(), "{key}");
                }
            }
        }
    }
}

#[test]
fn late_grants_do_not_backfill_and_revocation_leaves_the_past_alone() {
    let mut never = Setup::new();
    (never.late, never.cross) = (0..0, 0..0);
    let (granted, never) = (run(&Setup::new(), None), run(&never, None));
    for step in 0..STEPS {
        let count = |r: &Run, who| parsed(r, step, who).as_array().unwrap().len();
        // LATE was in range throughout. It exists for Alpha only while assigned.
        assert_eq!(
            granted.journal[step][&ALPHA] == never.journal[step][&ALPHA],
            !(3..6).contains(&step),
            "step {step}"
        );
        // One packet, of the current revision only: no history arrives with it.
        assert_eq!(
            count(&granted, LIAISON),
            usize::from((2..7).contains(&step))
        );
        assert_eq!(count(&never, LIAISON), 0);
        // Other recipients cannot tell that either grant came or went.
        for who in [BETA, MATE] {
            assert_eq!(granted.journal[step][&who], never.journal[step][&who]);
        }
        // Mate's grant ends at 760 whatever the host does later.
        assert_eq!(
            count(&granted, MATE),
            if at(step) + 40 < 760 { 2 } else { 0 }
        );
    }
    // A late packet keeps the measurement's age and the shorter expiry.
    let packet = &parsed(&granted, 2, LIAISON)[0];
    assert_eq!(packet["emitted_us"], (at(2) - 10).to_string());
    assert_eq!(packet["expires_us"], (at(2) + 150).to_string());
    assert_eq!(parsed(&granted, 7, MATE)[0]["expires_us"], 760.to_string());
}

#[test]
fn replay_from_every_cut_reproduces_every_record() {
    let mut setup = Setup::new();
    setup.hidden = Some(emitter(Id(1), 7, V::new(80., 60., 0.), 1e9));
    assign(&mut setup);
    let whole = run(&setup, None);
    // Replaying the same inputs from the start is exact.
    let again = run(&setup, None);
    assert_eq!(
        (&whole.journal, &whole.private),
        (&again.journal, &again.private)
    );
    for cut in 0..STEPS {
        // At the cut itself, shares come from the retained, restored report.
        let resumed = run(&setup, Some(cut));
        for step in 0..STEPS {
            for who in RECIPIENTS {
                let (a, b) = (&whole.journal[step][&who], &resumed.journal[step][&who]);
                assert_eq!(a, b, "cut {cut} step {step} {who:?}");
            }
            let (a, b) = (&whole.private[step], &resumed.private[step]);
            assert_eq!(a, b, "cut {cut} step {step}");
        }
    }
}

/// Needs the `float_roundtrip` feature of `serde_json`, set in this crate's
/// manifest. Without it some measurements change in the last digit on restore.
#[test]
fn a_json_restore_keeps_every_measured_bit() {
    let blocking: &[Occluder] = &[];
    let mut receiver = Setup::new().alpha;
    receiver.scope = BTreeMap::from([(BEACON_7, Id(3))]);
    for k in 1..=2000 {
        // Irregular bearings, ranges and powers exercise many decimal lengths.
        let x = f64::from(k);
        let place = V::new(1. + x.sqrt(), x.sin(), (x * 0.7).cos());
        let world = BTreeMap::from([(BEACON_7, emitter(BEACON_7, 7, place, 1e6 / x.sqrt()))]);
        let scene = Scene {
            at_us: 10,
            frame: FRAME,
            emitters: &world,
            blocking,
        };
        let tool = instrument(51, 100, Propagation::Instant, 2);
        let mut scanner = Scanner::new(tool, ALPHA, 10).unwrap();
        let report = scanner.poll(10, &receiver, scene).unwrap().unwrap();
        assert_eq!(report.readings.len(), 1, "sample {k} saw nothing");
        let saved = serde_json::to_string(&scanner).unwrap();
        let restored: Scanner = serde_json::from_str(&saved).unwrap();
        assert_eq!(saved, serde_json::to_string(&restored).unwrap(), "{k}");
    }
}

#[test]
fn a_revoked_or_reused_handle_cannot_name_the_old_object() {
    let setup = Setup::new();
    let world = setup.world(0);
    let scene = |at_us| Scene {
        at_us,
        frame: FRAME,
        emitters: &world,
        blocking: &setup.blocking,
    };
    let mut scanner =
        Scanner::new(instrument(51, 100, Propagation::Instant, 3), ALPHA, 10).unwrap();
    let granted = setup.alpha_at(3);
    let first = scanner.poll(10, &granted, scene(10)).unwrap().unwrap();
    let grant = ShareGrant {
        sender: ALPHA,
        recipient: LIAISON,
        until_us: 1000,
        handles: BTreeMap::from([(LATE, Id(42))]),
    };
    let ask = |revision| Share {
        observer: ALPHA,
        recipient: LIAISON,
        revision,
        handle: LATE_HANDLE,
    };
    assert!(scanner.share(20, ask(first.revision), &grant).is_some());

    // A refused sample changes nothing: wrong frame, wrong cut, skipped cadence.
    let before = serde_json::to_string(&scanner).unwrap();
    let wrong = Scene {
        frame: Id(2),
        ..scene(110)
    };
    assert!(scanner.poll(110, &granted, wrong).is_err());
    assert!(scanner.poll(110, &granted, scene(109)).is_err());
    assert!(scanner.poll(210, &granted, scene(210)).is_err());
    assert_eq!(before, serde_json::to_string(&scanner).unwrap());

    // Unassigning takes effect at the next sample. Until then the delivered
    // report stands, and only withdrawing the share grant stops a new packet.
    let mut reused = setup.alpha.clone();
    assert!(scanner.share(109, ask(first.revision), &grant).is_some());
    let withdrawn = ShareGrant {
        handles: BTreeMap::new(),
        ..grant
    };
    assert!(
        scanner
            .share(109, ask(first.revision), &withdrawn)
            .is_none()
    );

    // Swap the two handles, so each now names the other object. Neither the old
    // grant nor the old revision may follow a handle to its new object.
    reused.scope.insert(FREIGHTER, LATE_HANDLE);
    reused.scope.insert(LATE, Id(4));
    let second = scanner.poll(110, &reused, scene(110)).unwrap().unwrap();
    for (entity, old, new) in [(LATE, LATE_HANDLE, Id(4)), (FREIGHTER, Id(4), LATE_HANDLE)] {
        assert!(second.readings.iter().any(|r| r.handle == old));
        let grant = ShareGrant {
            sender: ALPHA,
            recipient: LIAISON,
            until_us: 1000,
            handles: BTreeMap::from([(entity, Id(42))]),
        };
        let ask = |revision, handle| Share {
            handle,
            ..ask(revision)
        };
        assert!(
            scanner
                .share(120, ask(first.revision, old), &grant)
                .is_none()
        );
        assert!(
            scanner
                .share(120, ask(second.revision, old), &grant)
                .is_none()
        );
        let packet = scanner
            .share(120, ask(second.revision, new), &grant)
            .unwrap();
        assert_eq!(packet.reading.handle, Id(42));
    }

    // Once a handle is dropped, its earlier object cannot be reached through it.
    let mut dropped = setup.alpha.clone();
    dropped.scope.remove(&FREIGHTER);
    dropped.scope.insert(LATE, LATE_HANDLE);
    let third = scanner.poll(210, &dropped, scene(210)).unwrap().unwrap();
    let grant = ShareGrant {
        handles: BTreeMap::from([(FREIGHTER, Id(42))]),
        ..withdrawn
    };
    assert!(third.readings.iter().any(|r| r.handle == LATE_HANDLE));
    assert!(scanner.share(220, ask(third.revision), &grant).is_none());
}

/// Minimal stand-in for host authority: control needs a lease on the entity as
/// well as an admitted track. Every refusal looks the same to the caller.
fn control(
    receiver: &Receiver,
    view: &View,
    leases: &BTreeMap<Id, Id>,
    intent: Track,
    now: i64,
) -> Result<Id, &'static str> {
    let entity = receiver
        .scope
        .iter()
        .find(|(_, h)| **h == intent.handle)
        .map(|(id, _)| *id);
    match entity {
        Some(id) if view.admit(intent, now) && leases.get(&id) == Some(&intent.observer) => Ok(id),
        _ => Err("denied"),
    }
}

#[test]
fn a_public_observation_grants_no_control() {
    let mut setup = Setup::new();
    // An occluded object that Alpha is assigned and even holds a lease on.
    let hidden = Id(880_000_000_000_999);
    setup.hidden = Some(emitter(hidden, 7, V::new(80., 60., 0.), 1e9));
    assign(&mut setup);
    let sources: Vec<_> = setup.world(0).values().map(|e| e.signal.clone()).collect();
    let view = |r: &Receiver| r.project(10, Id(1), &sources, &setup.blocking, 2).unwrap();
    let (alpha, beta) = (view(&setup.alpha), view(&setup.beta));
    let track = |observer, handle| Track {
        observer,
        revision: Id(1),
        handle: Id(handle),
    };
    // Both groups see their public beacon and may track it.
    let (a, b) = (track(ALPHA, 3), track(BETA, 11));
    assert!(alpha.admit(a, 20) && beta.admit(b, 20));
    let leases = BTreeMap::from([(FREIGHTER, ALPHA), (hidden, ALPHA)]);
    let try_alpha = |t, now| control(&setup.alpha, &alpha, &leases, t, now);
    assert_eq!(try_alpha(track(ALPHA, 4), 20), Ok(FREIGHTER));
    let refused = Err("denied");
    assert_eq!(control(&setup.beta, &beta, &leases, b, 20), refused);
    // Seen without a lease, leased but hidden, assigned but inaudible, unknown
    // and expired are indistinguishable.
    assert_eq!(try_alpha(a, 20), refused);
    for handle in [HIDDEN_HANDLE.0, 9, 60] {
        assert_eq!(try_alpha(track(ALPHA, handle), 20), refused);
    }
    assert_eq!(try_alpha(track(ALPHA, 4), alpha.expires), refused);

    // A shared packet names nothing that any view would admit.
    let mut scanner =
        Scanner::new(instrument(51, 100, Propagation::Instant, 2), ALPHA, 10).unwrap();
    let world = setup.world(0);
    let scene = Scene {
        at_us: 10,
        frame: FRAME,
        emitters: &world,
        blocking: &setup.blocking,
    };
    scanner.poll(10, &setup.alpha, scene).unwrap();
    let request = Share {
        observer: ALPHA,
        recipient: LIAISON,
        revision: Id(1),
        handle: Id(4),
    };
    let packet = scanner.share(20, request, &setup.grants(2)[1]).unwrap();
    assert_eq!(packet.reading.handle, Id(41));
    for observer in RECIPIENTS {
        let intent = track(observer, packet.reading.handle.0);
        assert!(!alpha.admit(intent, 20) && !beta.admit(intent, 20));
        assert_eq!(try_alpha(intent, 20), refused);
    }
}

/// The comparison must be able to fail. Each projection here is a plausible
/// mistake, and the differential check has to notice every one.
#[test]
fn the_comparison_catches_identifier_order_and_count_leaks() {
    type Leak = fn(&mut View, &[Signal]);
    let leaks: [(&str, Leak); 4] = [
        ("world revision", |v, all| v.revision = Id(all.len() as u64)),
        ("world count", |v, all| v.truncated = all.len() > 5),
        ("dense global index", |v, all| {
            for h in &mut v.hits {
                h.handle.0 += all.iter().filter(|s| s.entity < BEACON_7).count() as u64;
            }
        }),
        ("hidden sort key", |v, all| {
            if all.len() % 2 == 0 {
                v.hits.reverse();
            }
        }),
    ];
    let clean = Setup::new();
    let mut dirty = clean.clone();
    dirty.hidden = Some(emitter(Id(1), 7, V::new(80., 60., 0.), 1e9));
    assign(&mut dirty);
    let project = |s: &Setup, leak: Leak, reversed: bool| {
        let mut all: Vec<_> = s.world(0).values().map(|e| e.signal.clone()).collect();
        if reversed {
            all.reverse();
        }
        let mut v = s.alpha.project(10, Id(1), &all, &s.blocking, 2).unwrap();
        leak(&mut v, &all);
        serde_json::to_string(&v).unwrap()
    };
    let none: Leak = |_, _| {};
    assert_eq!(project(&clean, none, false), project(&dirty, none, false));
    // Input order is authority detail and must not reach the recipient.
    assert_eq!(project(&clean, none, false), project(&dirty, none, true));
    for (name, leak) in leaks {
        assert_ne!(
            project(&clean, leak, false),
            project(&dirty, leak, false),
            "{name}"
        );
    }
    let restored: Vec<Detection> = serde_json::from_value(
        serde_json::from_str::<Value>(&project(&clean, none, false)).unwrap()["hits"].clone(),
    )
    .unwrap();
    assert_eq!(restored.len(), 2);
}
