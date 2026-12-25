use gravity_cosmos::{Address, Change, Definition, Generator, Ledger, Stream, Tile};
const T: i64 = 9_007_199_254_740_993;
#[test]
fn exact_retries_versions_discovery_order_and_independent_streams() {
    let mut g = Generator::new([42; 32], T);
    let keys = [
        Address([-1, 21, 4]),
        Address([55, 0, -3]),
        Address([0, 0, 0]),
    ];
    let first: Vec<_> = keys.iter().map(|&k| g.propose(k).unwrap()).collect();
    for (i, key) in keys.iter().enumerate().rev() {
        let d = g.propose(*key).unwrap();
        assert_eq!(first[i], d);
        let restored: Definition = bincode::deserialize(&bincode::serialize(&d).unwrap()).unwrap();
        assert_eq!(restored, d);
        assert!(d.body(10).unwrap().atmosphere_m > 0.);
        assert_eq!(d.body(11).unwrap().atmosphere_m, 0.);
    }
    let alternate = g
        .propose_with(keys[0], |d| {
            if d.attempt == 0 {
                Err("forbidden".into())
            } else {
                Ok(())
            }
        })
        .unwrap();
    assert_eq!(alternate.attempt, 1);
    assert_ne!(first[0].worlds, alternate.worlds);
    assert_eq!(g.propose(keys[0]).unwrap(), first[0]);
    let failure = g
        .propose_with(keys[0], |_| Err("no reachability".into()))
        .unwrap_err();
    assert!(failure.contains("4 attempts") && failure.contains("no reachability"));
    g.manifest.decoration = 2;
    let art = g.propose(keys[0]).unwrap();
    assert_ne!(art.worlds[0].decoration, first[0].worlds[0].decoration);
    for (w, base) in art.worlds.iter().zip(&first[0].worlds) {
        let mut w = w.clone();
        w.decoration = base.decoration;
        assert_eq!(&w, base);
    }
    g.manifest.deposits = 2;
    let deposits = g.propose(keys[0]).unwrap();
    assert_ne!(
        deposits.worlds[1].reserve_units,
        art.worlds[1].reserve_units
    );
    assert_eq!(deposits.worlds[1].orbit, art.worlds[1].orbit);
    assert_eq!(
        deposits.worlds[1].surface(0, 1),
        art.worlds[1].surface(0, 1)
    );
    g.manifest.generator = 2;
    let revised = g.propose(keys[0]).unwrap();
    assert_ne!(deposits.worlds[1].orbit, revised.worlds[1].orbit);
    g.manifest.generator = 3;
    assert!(g.propose(keys[0]).is_err());
}
#[test]
fn generated_envelopes_are_validated_before_use() {
    let mut g = Generator::new([27; 32], T);
    for revision in 1..=2 {
        g.manifest.generator = revision;
        for x in -128..128 {
            let d = g.propose(Address([x, 0, 0])).unwrap();
            d.validate().unwrap();
            let mut invalid = d.clone();
            invalid.worlds[3].orbit = d.worlds[1].orbit;
            assert!(invalid.validate().is_err());
            let mut bad = d.clone();
            bad.worlds[2].orbit.as_mut().unwrap().parent = 11;
            assert!(bad.validate().is_err());
            let mut missing = d.clone();
            missing.worlds[1].mu_m3_s2 = f64::NAN;
            assert!(missing.validate().is_err());
        }
    }
    g.body_limit = 3;
    assert!(
        g.propose(Address([0, 0, 0]))
            .unwrap_err()
            .contains("body budget")
    );
    assert!(
        Address([1_000_000, 0, 0])
            .offset(Address([1, 0, 0]))
            .is_err()
    );
}
#[test]
fn residency_is_disposable_simulation_is_not() {
    let d = Generator::new([27; 32], T)
        .propose(Address([0, 0, 0]))
        .unwrap();
    let (mut state, _) = Ledger::new(&d)
        .unwrap()
        .apply(&d, T, Change::SetRate(751_357))
        .unwrap();
    let initial = state.reserve;
    let when = state.next_boundary(&d).unwrap();
    let mut stream = Stream::new(2).unwrap();
    let tile = Tile {
        address: d.address,
        world: 10,
        x: -1,
        y: 0,
    };
    assert_eq!(
        stream
            .select(&[(&d, tile), (&d, Tile { x: 0, ..tile })])
            .unwrap(),
        2
    );
    let mesh = stream.get(tile).unwrap().clone();
    assert!(stream.select(&[(&d, tile), (&d, tile)]).is_err());
    assert_eq!(stream.resident(), 2);
    assert_eq!(stream.select(&[(&d, tile)]).unwrap(), 0);
    stream.select(&[]).unwrap();
    assert_eq!(stream.resident(), 0);
    let partial = state.sample(&d, T + 993_000).unwrap();
    assert_eq!(partial.produced, 746_097);
    assert_eq!(partial.remainder, 501_000);
    assert!(state.sample(&d, when + 1).is_err());
    assert!(state.apply(&d, T + 1_000_000, Change::Withdraw(9)).is_err());
    let direct = state.apply(&d, when + 10, Change::Advance).unwrap();
    for dt in [3, 33, 937, 1008, 2_123_456] {
        (state, _) = state.apply(&d, T + dt, Change::Advance).unwrap();
        assert_eq!(state.next_boundary(&d).unwrap(), when);
    }
    let (mut resumed, effects) = state.apply(&d, when + 10, Change::Advance).unwrap();
    assert_eq!(effects.exhausted_us, Some(when));
    resumed.revision = direct.0.revision;
    assert_eq!(direct.0, resumed);
    assert_eq!(resumed.produced, initial);
    let (active, _) = resumed
        .apply(&d, when + 10, Change::SetActive(true))
        .unwrap();
    let (claimed, facts) = active.apply(&d, when + 10, Change::Withdraw(19)).unwrap();
    assert_eq!(facts.withdrawn, 19);
    assert_eq!(claimed.taken + claimed.produced, initial);
    stream.select(&[(&d, tile)]).unwrap();
    assert_eq!(stream.get(tile).unwrap(), &mesh);
    let (retired, _) = claimed.apply(&d, when + 99, Change::Retire).unwrap();
    assert!(
        retired
            .apply(&d, when + 100, Change::SetActive(true))
            .is_err()
    );
}
