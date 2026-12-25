use gravity_regions::{Occluder, Receiver, SIDE, Signal, V, generate, sensing::*, vertex_owner};
use gravity_runtime::Id;
use std::collections::BTreeMap;

fn scene(at_us: i64, emitters: &BTreeMap<Id, Emitter>) -> Scene<'_> {
    Scene {
        at_us,
        frame: Id(1),
        emitters,
        blocking: &[],
    }
}
fn emitter(id: u64, d: f64, w: f64) -> Emitter {
    Emitter {
        signal: Signal {
            entity: Id(id),
            position_m: V::x() * d,
            watts: w,
            channel: 7,
        },
        lobe: Cone {
            axis: -V::x(),
            radians: 0.5,
        },
        hz: 410,
        start_us: 0,
        end_us: 1000,
    }
}
fn pair() -> (Instrument, Receiver) {
    (
        Instrument {
            id: Id(22),
            frame: Id(1),
            cone: Cone {
                axis: V::x(),
                radians: 0.5,
            },
            min_hz: 400,
            max_hz: 450,
            cadence_us: 100,
            propagation: Propagation::DelayUs(10),
            release_fraction: 0.6,
            range_resolution_m: 5.,
            cap: 1,
        },
        Receiver {
            observer: Id(7),
            position_m: V::zeros(),
            channel: 7,
            threshold_w_m2: 1.,
            max_m: 50.,
            scope: BTreeMap::from([(Id(101), Id(3)), (Id(102), Id(4))]),
            validity_us: 150,
        },
    )
}
#[test]
fn cadence_history_hysteresis_sharing_and_restore() {
    let (config, r) = pair();
    let mut scanner = Scanner::new(config, Id(7), 10).unwrap();
    let mut emissions = BTreeMap::from([
        (Id(101), emitter(101, 11., 1600.)),
        (Id(102), emitter(102, 15., 5000.)),
    ]);
    assert!(scanner.poll(10, &r, scene(10, &emissions)).is_err());
    assert_eq!(scanner.poll(9, &r, scene(0, &emissions)).unwrap(), None);
    let a = scanner.poll(10, &r, scene(0, &emissions)).unwrap().unwrap();
    assert_eq!(a.readings[0].distance_m, 10.);
    assert!(a.truncated);
    assert_eq!(a.readings[0].uncertainty_m.round(), 3.);
    assert!(scanner.poll(111, &r, scene(101, &emissions)).is_err());
    emissions.get_mut(&Id(101)).unwrap().signal.watts = 1100.;
    let mut restored: Scanner =
        serde_json::from_slice(&serde_json::to_vec(&scanner).unwrap()).unwrap();
    let held = restored
        .poll(110, &r, scene(100, &emissions))
        .unwrap()
        .unwrap();
    assert_eq!(
        Some(held.clone()),
        scanner.poll(110, &r, scene(100, &emissions)).unwrap()
    );
    assert_eq!(held.readings[0].handle, Id(3));
    let request = Share {
        observer: r.observer,
        recipient: Id(9),
        revision: held.revision,
        handle: Id(3),
    };
    let grant = ShareGrant {
        sender: r.observer,
        recipient: Id(9),
        until_us: 180,
        handles: BTreeMap::from([(Id(101), Id(57))]),
    };
    let packet = restored.share(120, request, &grant).unwrap();
    assert_eq!((packet.reading.handle, packet.expires_us), (Id(57), 180));
    assert!(
        restored
            .share(
                120,
                Share {
                    revision: a.revision,
                    ..request
                },
                &grant
            )
            .is_none()
    );
    assert!(restored.share(180, request, &grant).is_none());
    assert!(
        restored
            .share(
                120,
                Share {
                    recipient: Id(8),
                    ..request
                },
                &grant
            )
            .is_none()
    );
    emissions.get_mut(&Id(101)).unwrap().signal.watts = 700.;
    let released = restored
        .poll(210, &r, scene(200, &emissions))
        .unwrap()
        .unwrap();
    assert_eq!(released.readings[0].handle, Id(4));
    emissions.get_mut(&Id(101)).unwrap().signal.watts = 1100.;
    let again = restored
        .poll(310, &r, scene(300, &emissions))
        .unwrap()
        .unwrap();
    assert_eq!(again.readings[0].handle, Id(4));
    assert!(restored.last(460).is_none());
}
#[test]
fn hidden_off_axis_out_of_band_occluded_and_expired_never_take_slots() {
    let (config, r) = pair();
    let scan = |sources, blocking| {
        let mut scanner = Scanner::new(config.clone(), Id(7), 10).unwrap();
        scanner
            .poll(
                10,
                &r,
                Scene {
                    blocking,
                    ..scene(0, &sources)
                },
            )
            .unwrap()
            .unwrap()
    };
    let empty = scan(BTreeMap::new(), &[]);
    let beacon = emitter(101, 1., 1e8);
    let hidden = emitter(1001, 0.1, 1e12);
    let mut off_axis = beacon.clone();
    off_axis.signal.position_m = V::y();
    off_axis.lobe.axis = -V::y();
    let mut misdirected = beacon.clone();
    misdirected.lobe.axis = V::y();
    for muted in [
        misdirected,
        off_axis,
        Emitter {
            hz: 451,
            ..beacon.clone()
        },
        Emitter {
            start_us: 1,
            ..beacon.clone()
        },
        Emitter {
            start_us: -1,
            end_us: 0,
            ..beacon.clone()
        },
    ] {
        let got = scan(
            BTreeMap::from([(Id(101), muted), (Id(1001), hidden.clone())]),
            &[],
        );
        assert_eq!(empty, got);
    }
    assert_eq!(
        empty,
        scan(
            BTreeMap::from([(Id(101), beacon)]),
            &[Occluder {
                center_m: V::x() * 0.5,
                radius_m: 0.01
            }]
        )
    );
}
#[test]
fn seams_own_negative_and_positive_vertices_once() {
    for x in -8..=8 {
        for y in -5..=5 {
            let a = generate(7, x, y).unwrap();
            let b = generate(7, x + 1, y).unwrap();
            let c = generate(7, x, y + 1).unwrap();
            for i in 0..SIDE {
                assert_eq!(a.heights_mm[i * SIDE + SIDE - 1], b.heights_mm[i * SIDE]);
                assert_eq!(a.heights_mm[(SIDE - 1) * SIDE + i], c.heights_mm[i]);
                assert_eq!(
                    vertex_owner((x, y), (SIDE - 1, i)),
                    vertex_owner((x + 1, y), (0, i))
                );
                assert_eq!(
                    vertex_owner((x, y), (i, SIDE - 1)),
                    vertex_owner((x, y + 1), (i, 0))
                );
            }
            assert_eq!(vertex_owner((x + 1, y + 1), (0, 0)).unwrap(), (x, y));
        }
    }
    assert_eq!(
        vertex_owner((-1_000_000, 0), (0, 0)).unwrap(),
        (-1_000_000, -1)
    );
    assert!(vertex_owner((0, 1), (0, SIDE)).is_err());
}
