//! Hostile bytes at the private record boundary: checkpoints, sealed inputs,
//! receipts and events as `gravity_store::decode` reads them. Decoded worlds are
//! then validated and stepped, since a record can be well formed but absurd.
//!
//! Runs are seeded. `PROPTEST_RNG_SEED` and `PROPTEST_CASES` widen the search. A
//! failing seed is written beside this file as `malformed.regressions`: keep it,
//! and add a named test for the cause. Digest checks and corrupted database rows
//! need the private database and are covered by `store.rs`.
use gravity_authority::*;
use gravity_fleet::*;
use gravity_store::{Key, decode, encode};
use proptest::{collection::vec, prelude::*, sample::Index, test_runner::*};
use serde::{Serialize, de::DeserializeOwned};
use std::sync::LazyLock;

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

const E: i64 = 9_007_199_254_740_993;
type World = Domain<Fleet>;
type Inputs = Vec<Sealed<Fleet>>;

fn session(actor: Actor) -> Session {
    Session {
        actor,
        id: format!("actor-{actor}"),
    }
}
fn request(actor: Actor, id: &str, op: Op<Action>) -> Sealed<Fleet> {
    Input::Command(Request {
        session: session(actor),
        issue: format!("lease-{actor}"),
        rtt_us: 200_000,
        order: Order {
            id: id.into(),
            slot: flight_slot(actor.into()),
            epoch: 1,
            config: 1,
            expires_us: E + 1_000_000,
            lease: String::new(),
            op,
        },
    })
}
/// A world in use: two ships, one held lease, and the batch that comes next.
struct Fixture {
    world: World,
    inputs: Inputs,
    effects: Effects,
}
static FIXTURE: LazyLock<Fixture> = LazyLock::new(|| {
    let start = Domain::new(E, 60, formation(E, 2, Access::SharedService).unwrap()).unwrap();
    let (world, effects) = start.propose(&[request(1, "claim", Op::Claim)]).unwrap();
    assert_eq!((world.leases.len(), effects.receipts.len()), (1, 1));
    let inputs = vec![
        request(2, "claim.2", Op::Claim),
        request(1, "valve", Op::Invoke(Action::Valve { open: false })),
        request(
            1,
            "gift",
            Op::Invoke(Action::Donate {
                to: 2,
                recipient_epoch: 1,
                amount_mg: 5,
            }),
        ),
        Input::Leave(session(1)),
    ];
    world.propose(&inputs).unwrap();
    Fixture {
        world,
        inputs,
        effects,
    }
});

/// serde reserves at most 1 MiB for a claimed length. Records nest two deep.
fn budget(len: usize) -> usize {
    64 * len + 4 * 1024 * 1024
}
fn read<T: Serialize + DeserializeOwned>(bytes: &[u8]) -> Result<Option<T>, TestCaseError> {
    let (got, peak) = meter::peak(|| decode::<T>(bytes));
    prop_assert!(
        peak <= budget(bytes.len()),
        "{} B for {} B",
        peak,
        bytes.len()
    );
    let Ok(value) = got else { return Ok(None) };
    // Whatever was accepted has one stable encoding.
    let once = encode(&value).unwrap();
    prop_assert_eq!(encode(&decode::<T>(&once).unwrap()).unwrap(), once);
    Ok(Some(value))
}
/// A failed or refused step must leave the current world as it was.
fn step(world: &World, inputs: &[Sealed<Fleet>]) -> Result<(), TestCaseError> {
    let before = encode(world).unwrap();
    if let Ok((next, _)) = world.propose(inputs) {
        prop_assert!(next.validate().is_ok());
        prop_assert_eq!(next.tick, world.tick + 1);
    }
    prop_assert_eq!(encode(world).unwrap(), before);
    Ok(())
}

proptest! {
    #![proptest_config(config(3000))]
    #[test]
    fn damaged_worlds_are_refused_or_still_step(marks in vec(damage(), 1..4)) {
        let mut bytes = encode(&FIXTURE.world).unwrap();
        harm(&mut bytes, &marks);
        if let Some(world) = read::<World>(&bytes)?
            && world.validate().is_ok()
        {
            step(&world, &[])?;
            step(&world, &FIXTURE.inputs)?;
        }
    }
    #[test]
    fn damaged_inputs_never_change_the_world_in_place(marks in vec(damage(), 1..4)) {
        let mut bytes = encode(&FIXTURE.inputs).unwrap();
        harm(&mut bytes, &marks);
        if let Some(inputs) = read::<Inputs>(&bytes)? {
            step(&FIXTURE.world, &inputs)?;
        }
    }
    #[test]
    fn damaged_receipts_and_events_decode_or_fail(marks in vec(damage(), 1..4)) {
        let mut bytes = encode(&FIXTURE.effects).unwrap();
        harm(&mut bytes, &marks);
        read::<Effects>(&bytes)?;
        read::<Receipt>(&bytes)?;
        read::<Event>(&bytes)?;
    }
    #[test]
    fn noise_never_panics(bytes in vec(any::<u8>(), 0..512)) {
        read::<World>(&bytes)?;
        read::<Inputs>(&bytes)?;
        read::<Effects>(&bytes)?;
    }
    #[test]
    fn keys_accept_only_the_documented_alphabet(
        a in "\\PC{0,8}|[A-Za-z0-9_.-]{0,100}",
        b in "[a-z]{0,2}|[a-z]{95,98}",
    ) {
        let good = |s: &str| (1..=96).contains(&s.len())
            && s.chars().all(|c| c.is_ascii_alphanumeric() || "_.-".contains(c));
        prop_assert_eq!(Key::new(&a, &b).is_ok(), good(&a) && good(&b));
    }
}

/// Every prefix and any trailing byte, not a sample of them.
#[test]
fn every_truncation_and_extra_byte_is_refused() {
    fn check<T: Serialize + DeserializeOwned>(value: &T) {
        let mut bytes = encode(value).unwrap();
        assert!(decode::<T>(&bytes).is_ok());
        for n in 0..bytes.len() {
            assert!(decode::<T>(&bytes[..n]).is_err(), "prefix {n}");
        }
        bytes.push(0);
        assert!(decode::<T>(&bytes).is_err());
    }
    check(&FIXTURE.world);
    check(&FIXTURE.inputs);
    check(&FIXTURE.effects);
}
/// Once a panic (T104): the fuel ledger was summed before each tank was checked.
#[test]
fn a_fleet_without_a_tank_is_refused() {
    let mut bytes = encode(&FIXTURE.world).unwrap();
    // Port "1", dimension "mg": rename the first ship's tank to port "4".
    let tank = b"\x01\0\0\0\0\0\0\x001\x02\0\0\0\0\0\0\0mg";
    let at = bytes.windows(tank.len()).position(|w| w == tank).unwrap();
    assert!(decode::<World>(&bytes).unwrap().validate().is_ok());
    bytes[at + 8] = b'4';
    let refused = decode::<World>(&bytes).unwrap().validate();
    assert!(refused.is_err(), "{at}");
}
/// Every single-bit change to a world and to a sealed batch.
#[test]
fn every_flipped_bit_is_refused_or_still_steps() {
    let world = encode(&FIXTURE.world).unwrap();
    for bit in 0..world.len() * 8 {
        let mut bytes = world.clone();
        bytes[bit / 8] ^= 1 << (bit % 8);
        if let Ok(w) = decode::<World>(&bytes)
            && w.validate().is_ok()
        {
            let _ = w.propose(&FIXTURE.inputs);
        }
    }
    let inputs = encode(&FIXTURE.inputs).unwrap();
    for bit in 0..inputs.len() * 8 {
        let mut bytes = inputs.clone();
        bytes[bit / 8] ^= 1 << (bit % 8);
        if let Ok(i) = decode::<Inputs>(&bytes) {
            step(&FIXTURE.world, &i).unwrap();
        }
    }
}
/// Overwrite each aligned or unaligned eight bytes with a huge length.
#[test]
fn false_lengths_are_refused_without_allocating() {
    let clean = encode(&FIXTURE.world).unwrap();
    for at in 0..clean.len() - 8 {
        for claim in [u64::MAX, 1 << 40, 64 << 20] {
            let mut bytes = clean.clone();
            bytes[at..at + 8].copy_from_slice(&claim.to_le_bytes());
            let (_, peak) = meter::peak(|| decode::<World>(&bytes).is_ok());
            assert!(peak <= budget(bytes.len()), "{peak} B at {at}");
        }
    }
}
#[test]
fn an_oversized_record_is_refused_before_it_is_read() {
    let big = vec![0u8; 64 * 1024 * 1024 + 1];
    let (got, peak) = meter::peak(|| decode::<Vec<u8>>(&big).is_err());
    assert!(got && peak < 65_536, "{peak}");
    assert!(encode(&big).is_err());
}
