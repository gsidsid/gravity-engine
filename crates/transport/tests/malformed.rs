//! Hostile bytes at the wire boundary: packets, replication frames, forged
//! acknowledgements, commands and a server that breaks the client's protocol.
//!
//! Runs are seeded. `PROPTEST_RNG_SEED` and `PROPTEST_CASES` widen the search. A
//! failing seed is written beside this file as `malformed.regressions`: keep it,
//! and add a named test for the cause. Server admission (`server::stream`) needs a
//! database and is covered by the host's online tests, not here.
use gravity_transport::{
    FRAME_LIMIT, Sections,
    foresight::{Forward, Still},
    packet,
    replication::{Publisher, Replica},
    valid_id, wire,
    wire::packet::Body,
};
use proptest::{collection::vec, prelude::*, sample::Index, test_runner::*};
use prost::Message;

/// Peak heap use of one call on this thread.
mod meter {
    use std::{
        alloc::{GlobalAlloc, Layout, System},
        cell::Cell,
    };
    thread_local! {
        static LIVE: Cell<isize> = const { Cell::new(0) };
        static PEAK: Cell<isize> = const { Cell::new(0) };
    }
    struct Meter;
    fn add(n: isize) {
        let _ = LIVE.try_with(|live| {
            live.set(live.get() + n);
            let _ = PEAK.try_with(|peak| peak.set(peak.get().max(live.get())));
        });
    }
    // SAFETY: every call is forwarded unchanged to the system allocator.
    unsafe impl GlobalAlloc for Meter {
        unsafe fn alloc(&self, l: Layout) -> *mut u8 {
            add(l.size() as isize);
            unsafe { System.alloc(l) }
        }
        unsafe fn alloc_zeroed(&self, l: Layout) -> *mut u8 {
            add(l.size() as isize);
            unsafe { System.alloc_zeroed(l) }
        }
        unsafe fn dealloc(&self, p: *mut u8, l: Layout) {
            add(-(l.size() as isize));
            unsafe { System.dealloc(p, l) }
        }
        unsafe fn realloc(&self, p: *mut u8, l: Layout, n: usize) -> *mut u8 {
            add(n as isize - l.size() as isize);
            unsafe { System.realloc(p, l, n) }
        }
    }
    #[global_allocator]
    static METER: Meter = Meter;
    pub fn peak<T>(work: impl FnOnce() -> T) -> (T, usize) {
        let base = LIVE.get();
        PEAK.set(base);
        let out = work();
        (out, (PEAK.get() - base) as usize)
    }
}

fn config(cases: u32) -> Config {
    let base = Config::default();
    Config {
        cases: std::env::var_os("PROPTEST_CASES").map_or(cases, |_| base.cases),
        rng_seed: match base.rng_seed {
            RngSeed::Random => RngSeed::Fixed(84),
            seed => seed,
        },
        failure_persistence: Some(Box::new(FileFailurePersistence::WithSource("regressions"))),
        ..base
    }
}

/// One change to an encoded message.
#[derive(Clone, Debug)]
enum Damage {
    Truncate(Index),
    Flip(Index, u8),
    Set(Index, u8),
    Insert(Index, Vec<u8>),
    Repeat(Index, Index),
}
fn damage() -> impl Strategy<Value = Damage> {
    prop_oneof![
        1 => any::<Index>().prop_map(Damage::Truncate),
        4 => (any::<Index>(), 0u8..8).prop_map(|(i, b)| Damage::Flip(i, b)),
        2 => (any::<Index>(), any::<u8>()).prop_map(|(i, b)| Damage::Set(i, b)),
        1 => (any::<Index>(), vec(any::<u8>(), 1..24)).prop_map(|(i, b)| Damage::Insert(i, b)),
        1 => (any::<Index>(), any::<Index>()).prop_map(|(a, b)| Damage::Repeat(a, b)),
    ]
}
fn harm(bytes: &mut Vec<u8>, all: &[Damage]) {
    for d in all {
        if bytes.is_empty() {
            return;
        }
        let n = bytes.len();
        match d {
            Damage::Truncate(i) => bytes.truncate(i.index(n)),
            Damage::Flip(i, b) => bytes[i.index(n)] ^= 1 << b,
            Damage::Set(i, b) => bytes[i.index(n)] = *b,
            Damage::Insert(i, b) => {
                let at = i.index(n);
                bytes.splice(at..at, b.iter().copied());
            }
            Damage::Repeat(a, b) => {
                let (a, b) = (a.index(n), b.index(n));
                let part = bytes[a.min(b)..=a.max(b)].to_vec();
                bytes.extend(part);
            }
        }
    }
}

fn row(feature: &str, data: Vec<u8>) -> wire::Payload {
    wire::Payload {
        feature: feature.into(),
        data,
    }
}
fn event(seq: u64) -> wire::Event {
    wire::Event {
        seq,
        at_us: 5,
        subject: 3,
        kind: "FIRED".into(),
        cause: "order.1".into(),
        detail: vec![7; 9],
    }
}
fn slot() -> Option<wire::Slot> {
    Some(wire::Slot {
        entity: 7,
        channel: 1,
    })
}
fn bodies() -> Vec<Body> {
    vec![
        Body::Join(wire::Join {
            grant: "g".repeat(32),
            min_major: 1,
            max_major: 1,
            features: vec!["fleet.v1".into(), "map.v1".into()],
            rules: "rules".into(),
            content: "content".into(),
            last_event: 9,
        }),
        Body::Welcome(wire::Welcome {
            hz: 60,
            tick: 4,
            committed_us: -5,
            ..Default::default()
        }),
        Body::Command(command()),
        Body::Sample(wire::Sample {
            slot: slot(),
            lease: "lease".into(),
            window: "window".into(),
            input_seq: 3,
            value: Some(row("fleet.v1", vec![1; 40])),
        }),
        Body::Frame(wire::Frame {
            id: 8,
            tick: 3,
            count: 1,
            changed: vec![wire::Section {
                key: "ship.1".into(),
                value: Some(row("fleet.v1", vec![2; 64])),
            }],
            removed: vec!["ship.2".into()],
            events: vec![event(1)],
            last_event: 1,
            ..Default::default()
        }),
        Body::Ack(wire::Ack {
            frame: 8,
            ..Default::default()
        }),
        Body::Sync(Default::default()),
        Body::Error("INCOMPATIBLE".into()),
        Body::Query(wire::Query {
            nonce: 3,
            input: Some(row("map.v1", vec![3; 20])),
        }),
        Body::Lookup(wire::ReceiptQuery { id: "a".into() }),
    ]
}
fn command() -> wire::Command {
    wire::Command {
        id: "order.1".into(),
        slot: slot(),
        owner_epoch: Some(1),
        config: Some(2),
        lease: String::new(),
        expires_us: Some(-3),
        op: Some(wire::command::Op::Claim(true)),
    }
}

/// Decoded messages may be larger than their bytes: an empty section costs two
/// bytes on the wire. The allowance is per input byte, with doubling vectors.
fn budget(len: usize) -> usize {
    192 * len + 65_536
}
fn decode(bytes: &[u8]) -> Result<Option<wire::Packet>, TestCaseError> {
    let (got, peak) = meter::peak(|| wire::Packet::decode(bytes));
    prop_assert!(
        peak <= budget(bytes.len()),
        "{peak} B for {} B",
        bytes.len()
    );
    Ok(got.ok())
}

proptest! {
    #![proptest_config(config(6000))]
    #[test]
    fn damaged_packets_decode_or_fail_cleanly(
        which in any::<Index>(),
        marks in vec(damage(), 0..5),
    ) {
        let body = which.get(&bodies()).clone();
        let clean = packet("lab", "one", "session", 3, body);
        let mut bytes = clean.encode_to_vec();
        prop_assert_eq!(decode(&bytes)?, Some(clean));
        harm(&mut bytes, &marks);
        if let Some(p) = decode(&bytes)? {
            prop_assert_eq!(decode(&p.encode_to_vec())?, Some(p));
        }
    }
    #[test]
    fn noise_never_panics(bytes in vec(any::<u8>(), 0..2048)) {
        decode(&bytes)?;
        let _ = wire::Frame::decode(bytes.as_slice());
    }
    #[test]
    fn identifiers_accept_only_the_documented_alphabet(s in "\\PC{0,70}|[A-Za-z0-9_.-]{0,70}") {
        let good = !s.is_empty() && s.len() <= 64
            && s.chars().all(|c| matches!(c, 'a'..='z' | 'A'..='Z' | '0'..='9' | '_' | '.' | '-'));
        prop_assert_eq!(valid_id(&s), good);
    }
}

#[test]
fn nested_groups_and_false_lengths_are_refused_without_allocating() {
    // Unknown field 99 as a group that never closes, up to a full frame.
    let deep = [0x9b, 0x06].repeat(FRAME_LIMIT / 2);
    let (got, peak) = meter::peak(|| wire::Packet::decode(deep.as_slice()));
    assert!(got.is_err() && peak < 65_536, "{peak}");
    // A string and a frame which claim almost 2^63 bytes.
    for tag in [vec![0x1a], vec![0x7a]] {
        let claim = [tag, vec![0xff; 8], vec![0x7f, 1, 2]].concat();
        let (got, peak) = meter::peak(|| wire::Packet::decode(claim.as_slice()));
        assert!(got.is_err() && peak < 65_536, "{peak}");
    }
}
#[test]
fn a_frame_full_of_empty_sections_stays_in_budget() {
    let mut bytes = wire::Frame {
        id: 1,
        count: 1,
        ..Default::default()
    }
    .encode_to_vec();
    while bytes.len() + 2 <= FRAME_LIMIT {
        bytes.extend([0x2a, 0]);
    }
    let mut r = Replica::default();
    let (got, peak) = meter::peak(|| r.receive(wire::Frame::decode(bytes.as_slice()).unwrap()));
    assert!(got.is_err() && peak <= budget(FRAME_LIMIT), "{peak}");
    assert_eq!(view(&r), view(&Replica::default()));
}

/// Each of these names a section wrongly. A refusal leaves the view alone, and
/// the same base still accepts the genuine frame.
#[test]
fn contradictory_section_lists_are_refused_whole() {
    let section = |key: &str, value| wire::Section {
        key: key.into(),
        value,
    };
    let some = || Some(row("gauge", vec![1]));
    let frame = |id, base, changed, removed: &[&str]| wire::Frame {
        id,
        base,
        count: 1,
        changed,
        removed: removed.iter().map(|s| s.to_string()).collect(),
        ..Default::default()
    };
    let mut r = Replica::default();
    let first = vec![section("a", some()), section("b", some())];
    r.receive(frame(1, 0, first, &[])).unwrap().unwrap();
    let before = r.visible.clone();
    for (name, changed, removed) in [
        ("remove unknown", vec![], vec!["ghost"]),
        ("remove twice", vec![], vec!["a", "a"]),
        ("change and remove", vec![section("a", some())], vec!["a"]),
        (
            "change twice",
            vec![section("a", some()), section("a", some())],
            vec![],
        ),
        ("no value", vec![section("c", None)], vec!["a"]),
    ] {
        assert!(r.receive(frame(2, 1, changed, &removed)).is_err(), "{name}");
        assert_eq!(r.visible, before, "{name}");
    }
    r.receive(frame(3, 1, vec![], &["a"])).unwrap().unwrap();
    assert_eq!(r.visible.keys().collect::<Vec<_>>(), ["b"]);
}

type View = (Sections, u64, u64, i64, u64, Vec<wire::Window>);
fn view(r: &Replica) -> View {
    (
        r.visible.clone(),
        r.latest,
        r.last_event,
        r.at_us,
        r.tick,
        r.windows.clone(),
    )
}
/// Deliver one frame and check that anything short of an install changes nothing.
fn deliver(r: &mut Replica, f: wire::Frame) -> Result<Option<wire::Ack>, TestCaseError> {
    let before = view(r);
    let (id, last, tick) = (f.id, f.last_event, f.tick);
    match r.receive(f) {
        Ok(Some(d)) if !d.ack.missing_base => {
            // Nothing old replaces something newer, and no event is lost unsaid.
            prop_assert!(id > before.1 && tick >= before.4);
            if !d.gap {
                prop_assert_eq!(before.2.checked_add(d.events.len() as u64), Some(last));
                prop_assert!(d.events.first().is_none_or(|e| e.seq == before.2 + 1));
            }
            prop_assert_eq!((r.latest, d.ack.frame), (id, id));
            prop_assert_eq!((r.last_event, d.ack.last_event), (last, last));
            for pair in d.events.windows(2) {
                prop_assert_eq!(pair[0].seq + 1, pair[1].seq);
            }
            Ok(Some(d.ack))
        }
        Ok(other) => {
            prop_assert_eq!(view(r), before);
            Ok(other.map(|d| d.ack))
        }
        Err(e) => {
            prop_assert!(!e.to_string().is_empty());
            prop_assert_eq!(view(r), before);
            Ok(None)
        }
    }
}
fn sections() -> impl Strategy<Value = Sections> {
    proptest::collection::btree_map(
        "[a-d]{1}",
        (any::<u8>(), prop_oneof![Just(4usize), Just(30_000)]),
        0..4,
    )
    .prop_map(|m| {
        m.into_iter()
            .map(|(k, (b, n))| (k, row("gauge", vec![b; n])))
            .collect()
    })
}
/// Field changes that keep a frame decodable, so they reach the replica's rules.
#[derive(Clone, Debug)]
enum Twist {
    Id(u64),
    Base(u64),
    Tick(u64),
    Chunk(u32, u32),
    Remove(String),
    Change(String, bool),
    Event(u64),
    Last(u64),
    Gap,
    Bytes(Vec<Damage>),
}
fn near() -> impl Strategy<Value = u64> {
    prop_oneof![0u64..6, Just(u64::MAX - 1), Just(u64::MAX)]
}
fn twist() -> impl Strategy<Value = Twist> {
    prop_oneof![
        near().prop_map(Twist::Id),
        near().prop_map(Twist::Base),
        near().prop_map(Twist::Tick),
        (0u32..20, prop_oneof![0u32..20, Just(u32::MAX)]).prop_map(|(a, b)| Twist::Chunk(a, b)),
        "[a-e]{1}".prop_map(Twist::Remove),
        ("[a-e]{1}", any::<bool>()).prop_map(|(k, v)| Twist::Change(k, v)),
        near().prop_map(Twist::Event),
        near().prop_map(Twist::Last),
        Just(Twist::Gap),
        vec(damage(), 1..3).prop_map(Twist::Bytes),
    ]
}
fn bend(mut f: wire::Frame, all: &[Twist]) -> Option<wire::Frame> {
    for t in all {
        match t.clone() {
            Twist::Id(v) => f.id = v,
            Twist::Base(v) => f.base = v,
            Twist::Tick(v) => f.tick = v,
            Twist::Chunk(a, b) => (f.chunk, f.count) = (a, b),
            Twist::Remove(k) => f.removed.push(k),
            Twist::Change(key, full) => f.changed.push(wire::Section {
                key,
                value: full.then(|| row("gauge", vec![9])),
            }),
            Twist::Event(v) => f.events.push(event(v)),
            Twist::Last(v) => f.last_event = v,
            Twist::Gap => f.history_gap = !f.history_gap,
            Twist::Bytes(marks) => {
                let mut bytes = f.encode_to_vec();
                harm(&mut bytes, &marks);
                f = wire::Frame::decode(bytes.as_slice()).ok()?;
            }
        }
    }
    Some(f)
}

proptest! {
    #![proptest_config(config(1500))]
    /// Bent frames arrive between genuine ones. None may leave a half-applied
    /// view, and the next complete keyframe must always install.
    #[test]
    fn bent_frames_never_half_apply(
        steps in vec((sections(), vec(twist(), 1..4), any::<bool>()), 1..8),
        last in sections(),
    ) {
        let (mut p, mut r) = (Publisher::default(), Replica::default());
        let mut most = 0;
        for (now, twists, first) in steps {
            for f in p.prepare(Default::default(), now).unwrap() {
                let bad = bend(f.clone(), &twists);
                let order = if first { [bad, Some(f)] } else { [Some(f), bad] };
                for f in order.into_iter().flatten() {
                    let (got, peak) = meter::peak(|| deliver(&mut r, f));
                    most = most.max(peak);
                    if let Some(ack) = got? {
                        p.ack(&ack);
                    }
                }
            }
        }
        // Copies made by this test are included, so the bound is generous.
        prop_assert!(most < 64 * FRAME_LIMIT, "{} B", most);
        if r.latest < u64::MAX {
            let mut fresh = Publisher::default();
            let head = wire::Frame {
                tick: r.tick,
                last_event: r.last_event,
                ..Default::default()
            };
            for mut f in fresh.prepare(head, last.clone()).unwrap() {
                f.id = r.latest + 1;
                // The replica has not moved until the final chunk.
                let done = f.chunk + 1 == f.count;
                prop_assert_eq!(deliver(&mut r, f)?.is_some(), done);
            }
            prop_assert_eq!(&r.visible, &last);
        }
    }
    /// A client can acknowledge anything. The worst outcome is a keyframe.
    #[test]
    fn forged_acknowledgements_only_cost_a_keyframe(
        steps in vec((sections(), near(), any::<bool>(), any::<bool>()), 1..30),
        last in sections(),
    ) {
        let (mut p, mut r) = (Publisher::default(), Replica::default());
        for (now, frame, missing_base, lost) in steps {
            let list = p.prepare(Default::default(), now).unwrap();
            p.ack(&wire::Ack { frame, missing_base, ..Default::default() });
            for f in list {
                if !lost && let Some(ack) = deliver(&mut r, f)? {
                    p.ack(&ack);
                }
            }
        }
        for _ in 0..2 {
            for f in p.prepare(Default::default(), last.clone()).unwrap() {
                if let Some(ack) = deliver(&mut r, f)? {
                    p.ack(&ack);
                }
            }
        }
        prop_assert_eq!(&r.visible, &last);
    }
    #[test]
    fn refused_projections_do_not_break_the_stream(
        good in sections(),
        key in "[ -~]{0,70}",
        size in prop_oneof![Just(0usize), Just(FRAME_LIMIT)],
        rows in prop_oneof![Just(1usize), Just(2049), Just(40)],
    ) {
        let (mut p, mut r) = (Publisher::default(), Replica::default());
        let bad: Sections = (0..rows)
            .map(|i| (if i == 0 { key.clone() } else { format!("k{i}") }, row("gauge", vec![0; size])))
            .collect();
        let refused = !valid_id(&key) || size == FRAME_LIMIT || rows > 2048;
        prop_assert_eq!(p.prepare(Default::default(), bad).is_err(), refused);
        for f in p.prepare(Default::default(), good.clone()).unwrap() {
            deliver(&mut r, f)?;
        }
        prop_assert_eq!(&r.visible, &good);
    }
}

#[cfg(feature = "server")]
mod commands {
    use super::*;
    use anyhow::{Result, ensure};
    use gravity_authority::*;
    use gravity_transport::{Adapter, parse_order};
    use serde::{Deserialize, Serialize};

    #[derive(Clone, Serialize, Deserialize)]
    struct Toy;
    impl Model for Toy {
        type Action = u64;
        type Control = u64;
        fn validate(&self, _: i64) -> Result<(), String> {
            Ok(())
        }
        fn permit(&self, _: Actor, _: Slot, _: &Op<u64>) -> Option<Permit> {
            None
        }
        fn arrive(&mut self, _: i64, _: &mut Emit) -> Result<(), String> {
            Ok(())
        }
        fn apply(&mut self, _: Call<u64>, _: &u64, _: &mut Emit) -> Result<&'static str, String> {
            Ok("OK")
        }
        fn neutral(_: &u64) -> bool {
            true
        }
        fn control(&mut self, _: Slot, _: Option<&u64>, _: &mut Emit) -> Result<bool, String> {
            Ok(true)
        }
    }
    #[derive(Clone)]
    struct App;
    impl Adapter for App {
        type Simulation = Toy;
        type Outline = ();
        fn features(&self) -> &[&str] {
            &["fleet.v1"]
        }
        fn rules(&self) -> &str {
            "r"
        }
        fn content(&self) -> &str {
            "c"
        }
        fn action(&self, p: &wire::Payload) -> Result<u64> {
            ensure!(p.data.len() == 8, "eight bytes");
            Ok(u64::from_le_bytes(p.data[..].try_into()?))
        }
        fn control(&self, p: &wire::Payload) -> Result<u64> {
            self.action(p)
        }
        fn project(&self, _: &Domain<Toy>, _: Actor) -> Result<Sections> {
            Ok(Default::default())
        }
    }
    fn any_command() -> impl Strategy<Value = wire::Command> {
        use wire::command::Op;
        let op = prop_oneof![
            any::<bool>().prop_map(Op::Claim),
            any::<bool>().prop_map(Op::Release),
            (
                prop_oneof![Just("fleet.v1"), Just("other")],
                vec(any::<u8>(), 7..10)
            )
                .prop_map(|(f, d)| Op::Invoke(row(f, d))),
        ];
        (
            "[a-z./]{0,3}|[a-z]{63,66}",
            proptest::option::weighted(0.9, (0u64..3, 0u32..3)),
            proptest::option::weighted(0.9, any::<u64>()),
            proptest::option::weighted(0.9, any::<u64>()),
            "[a-z]{0,2}|[a-z]{63,66}",
            proptest::option::weighted(0.9, any::<i64>()),
            proptest::option::weighted(0.9, op),
        )
            .prop_map(|(id, slot, owner_epoch, config, lease, expires_us, op)| {
                wire::Command {
                    id,
                    slot: slot.map(|(entity, channel)| wire::Slot { entity, channel }),
                    owner_epoch,
                    config,
                    lease,
                    expires_us,
                    op,
                }
            })
    }
    proptest! {
        #![proptest_config(config(6000))]
        #[test]
        fn only_complete_commands_become_orders(c in any_command()) {
            use wire::command::Op;
            let good = valid_id(&c.id)
                && c.lease.len() <= 64
                && c.slot.as_ref().is_some_and(|s| s.entity > 0 && s.channel > 0)
                && c.owner_epoch.is_some() && c.config.is_some() && c.expires_us.is_some()
                && match &c.op {
                    Some(Op::Claim(yes)) => *yes && c.lease.is_empty(),
                    Some(Op::Release(yes)) => *yes,
                    Some(Op::Invoke(p)) => p.feature == "fleet.v1" && p.data.len() == 8,
                    None => false,
                };
            match parse_order(&App, c.clone()) {
                Ok(o) => {
                    prop_assert!(good);
                    prop_assert_eq!(
                        (o.id, o.lease, Some(o.epoch), Some(o.config), Some(o.expires_us)),
                        (c.id, c.lease, c.owner_epoch, c.config, c.expires_us)
                    );
                }
                Err(e) => prop_assert!(!good, "{}", e),
            }
        }
    }
}

#[cfg(feature = "client")]
mod client {
    use super::*;
    use futures_util::SinkExt;
    use gravity_transport::client::Client;
    use tokio::net::TcpListener;
    use tokio_tungstenite::{accept_async, tungstenite::Message as Ws};

    fn frame(id: u64, byte: u8) -> Body {
        Body::Frame(wire::Frame {
            id,
            count: 1,
            tick: id,
            changed: vec![wire::Section {
                key: "a".into(),
                value: Some(row("gauge", vec![byte; 40])),
            }],
            ..Default::default()
        })
    }
    fn good(seq: u64, body: Body) -> wire::Packet {
        packet("lab", "one", "session", seq, body)
    }
    fn binary(p: &wire::Packet) -> Ws {
        Ws::Binary(p.encode_to_vec().into())
    }
    /// Serve a valid opening, then `last`. Returns the client's view before and
    /// after it, and whether the client accepted the message.
    async fn serve(opening: Vec<Ws>, last: Option<Ws>) -> anyhow::Result<(View, View, bool)> {
        let listener = TcpListener::bind("127.0.0.1:0").await?;
        let port = listener.local_addr()?.port();
        let server = async move {
            let mut ws = accept_async(listener.accept().await?.0).await?;
            for m in opening.into_iter().chain(last) {
                ws.send(m).await?;
            }
            let _ = ws.close(None).await;
            anyhow::Ok(ws)
        };
        let client = async {
            let mut c = Client::connect(port, "lab", "one", Default::default()).await?;
            let before = view(&c.replica);
            let ok = c.update().await.is_ok();
            anyhow::Ok((before, view(&c.replica), ok))
        };
        let (kept, seen) = tokio::join!(server, client);
        drop(kept);
        seen
    }
    fn opening() -> Vec<Ws> {
        vec![
            binary(&good(1, Body::Welcome(Default::default()))),
            binary(&good(2, frame(1, 1))),
        ]
    }
    fn runtime() -> tokio::runtime::Runtime {
        tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap()
    }

    #[test]
    fn a_broken_envelope_is_refused_and_the_view_is_kept() {
        let base = good(3, frame(2, 2));
        let edit = |f: fn(&mut wire::Packet)| {
            let mut p = base.clone();
            f(&mut p);
            binary(&p)
        };
        let mut long = base.clone();
        if let Some(Body::Frame(f)) = &mut long.body {
            f.changed[0].value.as_mut().unwrap().data = vec![0; 2 * FRAME_LIMIT];
        }
        let whole = base.encode_to_vec();
        let cases = [
            ("major", edit(|p| p.major = 2)),
            ("minor", edit(|p| p.minor = 1)),
            ("universe", edit(|p| p.universe.push('x'))),
            ("domain", edit(|p| p.domain.clear())),
            ("session", edit(|p| p.session.push('x'))),
            ("replayed", edit(|p| p.sequence = 2)),
            ("skipped", edit(|p| p.sequence = 4)),
            ("empty", edit(|p| p.body = None)),
            ("error", edit(|p| p.body = Some(Body::Error("NO".into())))),
            ("text", Ws::Text("hello".into())),
            ("oversized", binary(&long)),
            (
                "truncated",
                Ws::Binary(whole[..whole.len() - 1].to_vec().into()),
            ),
        ];
        let rt = runtime();
        let (_, after, ok) = rt.block_on(serve(opening(), Some(binary(&base)))).unwrap();
        assert!(ok && after.1 == 2, "the unbroken message must install");
        for (name, message) in cases {
            let (before, after, ok) = rt.block_on(serve(opening(), Some(message))).unwrap();
            assert!(!ok, "{name}");
            assert_eq!(before, after, "{name}");
        }
        // The handshake itself is checked before a client exists.
        let mut wrong = good(1, Body::Welcome(Default::default()));
        wrong.major = 9;
        assert!(rt.block_on(serve(vec![binary(&wrong)], None)).is_err());
        assert!(
            rt.block_on(serve(vec![binary(&good(1, frame(1, 1)))], None))
                .is_err()
        );
    }

    proptest! {
        #![proptest_config(config(300))]
        #[test]
        fn a_damaged_message_never_half_updates_the_client(marks in vec(damage(), 1..4)) {
            let mut bytes = good(3, frame(2, 2)).encode_to_vec();
            harm(&mut bytes, &marks);
            let (before, after, ok) = runtime()
                .block_on(serve(opening(), Some(Ws::Binary(bytes.into()))))
                .map_err(|e| TestCaseError::fail(e.to_string()))?;
            prop_assert!(ok || before == after);
        }
    }
}

proptest! {
    #![proptest_config(config(1500))]
    /// A client that predicts lies about what it received, on a connection of any width.
    /// It can only cost itself more bytes: the next frame that has room is right again.
    #[test]
    fn forged_answers_cannot_break_a_predicted_stream(
        steps in vec((sections(), near(), any::<bool>(), 0usize..40_000), 1..12),
        last in sections(),
    ) {
        let mut p = Forward::default();
        let mut r = Replica::foreseeing(0, &Still);
        let mut send = |p: &mut Forward, now: &Sections, room| -> Result<bool, TestCaseError> {
            let (list, full) = p.prepare(Default::default(), now.clone(), &Still, room).unwrap();
            for f in list {
                let ack = deliver(&mut r, f)?;
                prop_assert!(ack.is_none_or(|a| !a.missing_base));
            }
            prop_assert!(r.visible.keys().eq(now.keys()));
            prop_assert!(full || &r.visible == now);
            Ok(full)
        };
        for (now, frame, missing_base, room) in steps {
            send(&mut p, &now, room)?;
            p.ack(&wire::Ack { frame, missing_base, ..Default::default() });
        }
        prop_assert!(!send(&mut p, &last, usize::MAX)?);
    }
    /// Bent frames never leave a half-applied view, and a new start always installs.
    #[test]
    fn bent_frames_never_half_apply_to_a_prediction(
        steps in vec((sections(), vec(twist(), 1..4), any::<bool>()), 1..8),
        last in sections(),
    ) {
        let (mut p, mut r) = (Forward::default(), Replica::foreseeing(0, &Still));
        for (now, twists, first) in steps {
            for f in p.prepare(Default::default(), now, &Still, usize::MAX).unwrap().0 {
                let bad = bend(f.clone(), &twists);
                let order = if first { [bad, Some(f)] } else { [Some(f), bad] };
                for f in order.into_iter().flatten() {
                    if let Some(ack) = deliver(&mut r, f)? {
                        p.ack(&ack);
                    }
                }
            }
        }
        if r.latest < u64::MAX {
            let head = wire::Frame { tick: r.tick, last_event: r.last_event, ..Default::default() };
            let list = Forward::default().prepare(head, last.clone(), &Still, 0).unwrap().0;
            for mut f in list {
                f.id = r.latest + 1;
                deliver(&mut r, f)?;
            }
            prop_assert_eq!(&r.visible, &last);
        }
    }
}
