//! A source an observer cannot sense, or a body that cannot block one it can,
//! must not change what it receives, however far away it is. Malformed sources
//! and bodies still fail the whole sample.
use gravity_regions::{Occluder, Receiver, Signal, V, sensing::*};
use gravity_runtime::Id;
use std::{collections::BTreeMap, f64::consts::PI};

const NEAR: Id = Id(101);
const FAR: Id = Id(102);
/// Above and below the old 1e16 m limit, up to the largest finite position.
const DISTANT: [f64; 7] = [51., 9.9e15, 1e16, 2e16, 1e154, 1e200, f64::MAX];

fn receiver(threshold_w_m2: f64) -> Receiver {
    Receiver {
        observer: Id(7),
        position_m: V::zeros(),
        channel: 7,
        threshold_w_m2,
        max_m: 50.,
        scope: BTreeMap::from([(NEAR, Id(3)), (FAR, Id(4))]),
        validity_us: 150,
    }
}
fn signal(entity: Id, position_m: V, watts: f64) -> Signal {
    Signal {
        entity,
        position_m,
        watts,
        channel: 7,
    }
}
fn near() -> Signal {
    signal(NEAR, V::x() * 5., 1600.)
}
fn directions() -> [V; 5] {
    let diagonal = V::new(1., -1., 1.);
    [V::x(), -V::x(), V::y(), -V::z(), diagonal]
}
fn view(r: &Receiver, sources: &[Signal]) -> Result<String, String> {
    view_past(r, sources, &[])
}
fn view_past(r: &Receiver, sources: &[Signal], blocking: &[Occluder]) -> Result<String, String> {
    let view = r.project(0, Id(1), sources, blocking, 4)?;
    Ok(serde_json::to_string(&view).unwrap())
}
fn scanner() -> Scanner {
    let everywhere = Cone {
        axis: V::x(),
        radians: PI,
    };
    let sensor = Instrument {
        id: Id(22),
        frame: Id(1),
        cone: everywhere,
        min_hz: 400,
        max_hz: 450,
        cadence_us: 100,
        propagation: Propagation::Instant,
        release_fraction: 0.6,
        range_resolution_m: 0.5,
        cap: 4,
    };
    Scanner::new(sensor, Id(7), 0).unwrap()
}
fn scan(s: &mut Scanner, at: i64, r: &Receiver, sources: &[Signal]) -> Result<String, String> {
    scan_past(s, at, r, sources, &[])
}
fn scan_past(
    s: &mut Scanner,
    at: i64,
    r: &Receiver,
    sources: &[Signal],
    blocking: &[Occluder],
) -> Result<String, String> {
    let emitters = sources
        .iter()
        .map(|signal| {
            let e = Emitter {
                signal: signal.clone(),
                lobe: Cone {
                    axis: V::x(),
                    radians: PI,
                },
                hz: 410,
                start_us: 0,
                end_us: 1000,
            };
            (signal.entity, e)
        })
        .collect();
    let scene = Scene {
        at_us: at,
        frame: Id(1),
        emitters: &emitters,
        blocking,
    };
    let report = s.poll(at, r, scene)?.unwrap();
    // Compare retained state too. It decides later samples and shares.
    Ok(serde_json::to_string(&(report, s)).unwrap())
}

#[test]
fn view_is_identical_with_and_without_a_distant_source() {
    // Zero threshold leaves range as the only reason to ignore a source.
    for r in [receiver(1.), receiver(0.)] {
        let expected = view(&r, &[near()]).unwrap();
        assert!(expected.contains("\"distance_m\":5.0"));
        for d in DISTANT {
            for axis in directions() {
                for watts in [0., 1., f64::MAX] {
                    let far = signal(FAR, axis * d, watts);
                    let got = view(&r, &[near(), far.clone()]);
                    assert_eq!(got.as_ref(), Ok(&expected), "{far:?}");
                    assert_eq!(view(&r, &[far, near()]).as_ref(), Ok(&expected));
                }
            }
        }
    }
}

#[test]
fn scanner_is_identical_with_and_without_a_distant_source() {
    for r in [receiver(1.), receiver(0.)] {
        for d in DISTANT {
            for axis in directions() {
                for watts in [0., 1., f64::MAX] {
                    let far = signal(FAR, axis * d, watts);
                    let (mut with, mut without) = (scanner(), scanner());
                    // The second sample uses retained tracks.
                    for at in [0, 100] {
                        assert_eq!(
                            scan(&mut with, at, &r, &[near(), far.clone()]),
                            Ok(scan(&mut without, at, &r, &[near()]).unwrap()),
                            "{far:?}"
                        );
                    }
                }
            }
        }
    }
}

#[test]
fn a_tracked_source_that_jumps_away_is_simply_lost() {
    let r = receiver(1.);
    let (mut jumped, mut gone) = (scanner(), scanner());
    let close = signal(FAR, V::y() * 9., 1600.);
    for s in [&mut jumped, &mut gone] {
        let first = scan(s, 0, &r, &[near(), close.clone()]).unwrap();
        assert!(first.contains("\"distance_m\":9.0"));
    }
    let far = signal(FAR, V::y() * 2e16, f64::MAX);
    assert_eq!(
        scan(&mut jumped, 100, &r, &[near(), far]).unwrap(),
        scan(&mut gone, 100, &r, &[near()]).unwrap()
    );
}

#[test]
fn a_source_past_the_old_limit_but_in_range_is_seen() {
    let mut r = receiver(0.);
    r.position_m = V::x() * 9e15;
    r.max_m = 1e16;
    let seen = r
        .project(0, Id(1), &[signal(FAR, V::x() * 1.5e16, 1.)], &[], 4)
        .unwrap();
    assert_eq!(seen.hits.len(), 1);
    assert_eq!(seen.hits[0].distance_m, 6e15);
}

#[test]
fn malformed_sources_fail_near_or_far_without_partial_output() {
    let r = receiver(1.);
    let mut bad = vec![];
    for n in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
        for axis in 0..3 {
            let mut p = V::x() * 5.;
            p[axis] = n;
            bad.push(signal(FAR, p, 1600.));
        }
    }
    for d in [5., 60., 2e16, f64::MAX] {
        for watts in [-1., -f64::MIN_POSITIVE, f64::NAN, f64::INFINITY] {
            bad.push(signal(FAR, V::x() * d, watts));
        }
    }
    for source in bad {
        assert_eq!(
            view(&r, &[near(), source.clone()]),
            Err("invalid source".into()),
            "{source:?}"
        );
        let mut s = scanner();
        scan(&mut s, 0, &r, &[near()]).unwrap();
        let before = s.clone();
        let error = scan(&mut s, 100, &r, &[near(), source.clone()]);
        assert_eq!(error, Err("invalid emission".into()), "{source:?}");
        assert_eq!(s, before);
        // The same cadence can be sampled again once the data is repaired.
        scan(&mut s, 100, &r, &[near()]).unwrap();
        // Unassigned sources are never examined, so they cannot fail a view.
        let mut narrow = r.clone();
        narrow.scope.remove(&FAR);
        assert_eq!(view(&narrow, &[near(), source]), view(&narrow, &[near()]));
    }
}

#[test]
fn a_distant_body_that_cannot_block_changes_nothing() {
    // A body cannot block once its near side is past the 50 m range.
    let bodies = [
        (60., 1.),
        (9.9e15, 1.),
        (1e16, 0.),
        (2e16, 1.),
        (2.1e16, 1e16),
        (1e154, 1e16),
        (1e200, 1.),
        (f64::MAX, 1e16),
    ];
    // Receivers near the edge of their own limit see the same relative scene.
    for origin in [V::zeros(), V::x() * 9e15, V::new(-9e15, 9e15, -9e15)] {
        let mut r = receiver(1.);
        r.position_m = origin;
        let sources = [V::x(), -V::y(), V::new(1., 1., 1.)].map(|ray| {
            let mut s = near();
            s.position_m = origin + ray * 4.;
            s
        });
        for source in sources {
            let expected = view(&r, std::slice::from_ref(&source)).unwrap();
            assert!(expected.contains("distance_m"));
            for (d, radius_m) in bodies {
                for axis in directions() {
                    let body = Occluder {
                        center_m: origin + axis * d,
                        radius_m,
                    };
                    let one = std::slice::from_ref(&source);
                    let got = view_past(&r, one, &[body]);
                    assert_eq!(got.as_ref(), Ok(&expected), "{body:?}");
                    let (mut with, mut without) = (scanner(), scanner());
                    for at in [0, 100] {
                        assert_eq!(
                            scan_past(&mut with, at, &r, one, &[body]),
                            Ok(scan(&mut without, at, &r, one).unwrap()),
                            "{body:?}"
                        );
                    }
                }
            }
        }
    }
}

#[test]
fn a_distant_centre_still_blocks_when_its_radius_reaches() {
    let mut r = receiver(0.);
    r.max_m = 1e16;
    // The near side of this body is 5e15 m away.
    let body = Occluder {
        center_m: V::x() * 1.5e16,
        radius_m: 1e16,
    };
    for (d, hidden) in [(4e15, false), (6e15, true), (1e16, true)] {
        let source = [signal(NEAR, V::x() * d, 1.)];
        let alone = view(&r, &source).unwrap();
        let past = view_past(&r, &source, &[body]).unwrap();
        assert_eq!(past != alone, hidden, "{d}");
        assert_eq!(past.contains("\"hits\":[]"), hidden, "{d}");
        let report = scan_past(&mut scanner(), 0, &r, &source, &[body]).unwrap();
        assert_eq!(report.contains("\"readings\":[]"), hidden, "{d}");
    }
}

#[test]
fn malformed_bodies_fail_near_or_far_without_partial_output() {
    let r = receiver(1.);
    let body = |center_m, radius_m| Occluder { center_m, radius_m };
    let mut bad = vec![];
    for n in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
        for axis in 0..3 {
            let mut p = V::x() * 60.;
            p[axis] = n;
            bad.push(body(p, 1.));
        }
    }
    for d in [60., 2e16, f64::MAX] {
        // The radius limit is documented on Occluder and does not depend on range.
        for radius in [-1., -f64::MIN_POSITIVE, f64::NAN, f64::INFINITY, 1.1e16] {
            bad.push(body(V::x() * d, radius));
        }
    }
    let error = Err("invalid observation bounds".to_string());
    for b in bad {
        for sources in [&[near()][..], &[]] {
            assert_eq!(view_past(&r, sources, &[b]), error, "{b:?}");
        }
        let mut s = scanner();
        scan(&mut s, 0, &r, &[near()]).unwrap();
        let before = s.clone();
        assert_eq!(scan_past(&mut s, 100, &r, &[near()], &[b]), error, "{b:?}");
        assert_eq!(s, before);
        scan(&mut s, 100, &r, &[near()]).unwrap();
    }
}
