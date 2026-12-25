//! Devices whose lot is too large for their lines in one cut. The rule is in
//! docs/conversion.md. The engine itself settles every answer given here.
use gravity_conversion::*;
use gravity_networks::{Link, Network, Port};
use gravity_runtime::Id;

const FULL: u32 = 1_000_000;
const HOUR: u64 = 3_600_000_000;

fn plant(ports: &[(u64, u64, u64)], links: &[(u64, u64, u64)]) -> Plant {
    let mut circuit = Network::default();
    for &(id, capacity, units) in ports {
        let port = Port {
            dimension: "a".into(),
            capacity,
            units,
        };
        circuit.ports.insert(Id(id), port);
    }
    for (i, &(from, to, per_sec)) in links.iter().enumerate() {
        let link = Link {
            from: Id(from),
            to: Id(to),
            per_sec,
            enabled: true,
            residual: 0,
        };
        circuit.links.insert(Id(100 + i as u64), link);
    }
    Plant {
        at_us: 0,
        revision: Id(1),
        units: [("a".into(), [("mass".into(), 1)].into())].into(),
        circuit,
        devices: [].into(),
    }
}
/// One lot a second from these inlets, stored whole in `output`.
fn add(plant: &mut Plant, id: u64, inputs: &[(u64, u64)], output: u64) {
    let product = Product {
        per_lot: inputs.iter().map(|i| i.1).sum(),
        reject: None,
        carry: 0,
    };
    let device = Device {
        enabled: true,
        priority: 0,
        lots_per_second: 1,
        minimum_ppm: 0,
        carry: 0,
        inputs: inputs.iter().map(|&(p, n)| (Id(p), n)).collect(),
        outputs: [(Id(output), product)].into(),
        yield_curve: [].into(),
    };
    plant.devices.insert(Id(id), device);
}
fn blocked(plant: &Plant, cut_us: u64) -> Vec<(u64, Option<u64>)> {
    let found = plant.blocked_lots(cut_us).unwrap();
    found.iter().map(|b| (b.device.0, b.enough_us)).collect()
}
/// Runs one device alone in equal cuts and returns the lots asked for and granted.
fn run(plant: &Plant, device: u64, cut_us: u64, cuts: u64) -> (u64, u64) {
    let mut plant = plant.clone();
    let on = [Setting {
        device: Id(device),
        duty_ppm: FULL,
    }];
    let (mut asked, mut granted) = (0, 0);
    for _ in 0..cuts {
        let until = plant.at_us + cut_us as i64;
        let receipt = plant.step(plant.revision, until, &on, 16_384).unwrap();
        asked += receipt.deliveries[0].requested;
        granted += receipt.deliveries[0].granted;
    }
    (asked, granted)
}
/// The plant in docs/conversion-chains.md: 10 units/s for one 10-unit lot a second.
fn counterexample() -> Plant {
    let mut p = plant(&[(1, 100, 100), (2, 100, 0), (3, 100, 0)], &[(1, 2, 10)]);
    add(&mut p, 2, &[(2, 10)], 3);
    p
}

#[test]
fn a_lot_larger_than_its_line_is_found_before_it_is_denied() {
    let p = counterexample();
    for cut in [500_000, 100_000] {
        assert_eq!(blocked(&p, cut), [(2, Some(1_000_000))]);
        assert_eq!(run(&p, 2, cut, 10_000_000 / cut), (10, 0));
    }
    assert_eq!(blocked(&p, 1_000_000), []);
    assert_eq!(run(&p, 2, 1_000_000, 10), (10, 10));
    // The advice holds with nothing carried, and one microsecond less does not.
    let mut due = p.clone();
    due.devices.get_mut(&Id(2)).unwrap().lots_per_second = 2;
    assert_eq!(run(&due, 2, 1_000_000, 1), (2, 1));
    assert_eq!(run(&due, 2, 999_999, 1), (1, 0));
}

/// Fractions carry over, so a line can pass one more unit in some cuts than in
/// others. Only a device that no carried fraction can help is listed.
#[test]
fn a_carried_fraction_can_be_enough() {
    let p = counterexample();
    assert_eq!(blocked(&p, 900_000), [(2, Some(1_000_000))]);
    assert_eq!(run(&p, 2, 900_000, 100), (90, 0));
    assert_eq!(blocked(&p, 950_000), []);
    // Units per cut alternate between 9 and 10.
    let (asked, granted) = run(&p, 2, 950_000, 10);
    assert!(0 < granted && granted < asked, "{granted} of {asked}");
}

#[test]
fn inlets_that_share_a_line_are_judged_together() {
    let ports = [(1, 100, 100), (2, 0, 0), (3, 0, 0), (4, 0, 0), (5, 100, 0)];
    let branches = [(2, 3, 50), (2, 4, 50)];
    let mut shared = plant(&ports, &[&[(1, 2, 10)][..], &branches].concat());
    add(&mut shared, 1, &[(3, 6)], 5);
    add(&mut shared, 2, &[(3, 6), (4, 6)], 5);
    // Either inlet fits in the 10 units of a 1 s cut. The two need 12.
    assert_eq!(blocked(&shared, 1_000_000), [(2, Some(1_200_000))]);
    assert_eq!(run(&shared, 1, 1_000_000, 5), (5, 5));
    assert_eq!(run(&shared, 2, 1_000_000, 5), (5, 0));
    assert_eq!(run(&shared, 2, 1_200_000, 5), (6, 5));

    // A second line into the junction adds to the first.
    let lines = [&[(1, 2, 10), (1, 2, 2)][..], &branches].concat();
    let devices = std::mem::take(&mut shared.devices);
    let mut doubled = plant(&ports, &lines);
    doubled.devices = devices;
    assert_eq!(blocked(&doubled, 1_000_000), []);
    assert_eq!(run(&doubled, 2, 1_000_000, 5), (5, 5));
}

#[test]
fn a_disabled_line_passes_nothing_in_any_cut() {
    let mut p = counterexample();
    let line = |enabled| {
        [Switch::Link {
            link: Id(100),
            enabled,
        }]
    };
    p.switch(p.revision, &line(false)).unwrap();
    for cut in [1, 1_000_000, HOUR] {
        assert_eq!(blocked(&p, cut), [(2, None)]);
    }
    assert_eq!(run(&p, 2, 1_000_000, 10), (10, 0));
    p.switch(p.revision, &line(true)).unwrap();
    assert_eq!(blocked(&p, 1_000_000), []);
}

#[test]
fn a_device_that_is_switched_off_is_checked_too() {
    let mut p = counterexample();
    p.devices.get_mut(&Id(2)).unwrap().enabled = false;
    assert_eq!(blocked(&p, 500_000), [(2, Some(1_000_000))]);
}

#[test]
fn stock_at_the_inlet_needs_no_line() {
    // Stock beyond a slow line, then the same store empty, then filled by a device.
    let stores = |units| [(1, 100, 100), (2, 100, units), (3, 200, 0)];
    let mut p = plant(&stores(50), &[(1, 2, 1)]);
    add(&mut p, 2, &[(2, 10)], 3);
    assert_eq!(blocked(&p, 1_000), []);
    p.circuit.ports.get_mut(&Id(2)).unwrap().units = 0;
    assert_eq!(blocked(&p, 1_000), [(2, Some(10_000_000))]);
    add(&mut p, 1, &[(1, 5)], 2);
    assert_eq!(blocked(&p, 1_000), []);
    // Losses fill a store too.
    let maker = p.devices.get_mut(&Id(1)).unwrap();
    let mut product = maker.outputs.remove(&Id(2)).unwrap();
    product.reject = Some(Id(2));
    maker.outputs.insert(Id(3), product);
    assert_eq!(blocked(&p, 1_000), []);

    // An empty supply is an ordinary shortage. A supply too small for a lot is not.
    let mut p = counterexample();
    p.circuit.ports.get_mut(&Id(1)).unwrap().units = 0;
    assert_eq!(blocked(&p, 1_000_000), []);
    p.circuit.ports.get_mut(&Id(1)).unwrap().capacity = 9;
    assert_eq!(blocked(&p, 1_000_000), [(2, None)]);
}

#[test]
fn the_example_plant_has_none_at_its_own_cuts() {
    let file = include_str!("../../../examples/conversion/reclaimer.json");
    let scenario: Scenario = serde_json::from_str(file).unwrap();
    let before = scenario.model.clone();
    for segment in &scenario.segments {
        let cut = segment.duration_us.parse().unwrap();
        assert_eq!(blocked(&scenario.model, cut), []);
    }
    // At 16.667 ms its 40 and 34 unit/s lines pass one unit at most. The first
    // device needs 4 and 3 for each lot. The second takes 1 by line.
    assert_eq!(blocked(&scenario.model, 16_667), [(10, Some(100_000))]);
    assert_eq!(scenario.model, before);
}

#[test]
fn an_invalid_question_is_refused() {
    let mut p = counterexample();
    assert!(p.blocked_lots(0).is_err());
    assert!(p.blocked_lots(HOUR + 1).is_err());
    p.revision = Id(0);
    assert!(p.blocked_lots(1).is_err());
    // A rate and a lot near the integer limit do not overflow.
    let mut p = plant(
        &[(1, u64::MAX, 0), (2, 0, 0), (3, u64::MAX, 0)],
        &[(1, 2, u64::MAX)],
    );
    add(&mut p, 1, &[(2, u64::MAX)], 3);
    assert_eq!(blocked(&p, HOUR), []);
    assert_eq!(blocked(&p, 999_999), [(1, Some(1_000_000))]);
}

struct Dice(u64);
impl Dice {
    fn below(&mut self, n: u64) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0 % n
    }
}

/// Random layouts with branches, loops, shared lines and disabled lines. One
/// engine step per question: a listed device is denied with full stores and the
/// largest carried fractions, and the others are served. The advice is the first
/// cut that serves a device with nothing carried.
#[test]
fn every_answer_matches_the_engine() {
    let mut d = Dice(59);
    let (mut listed, mut clear, mut never, mut advised) = (0, 0, 0, 0);
    for case in 0..500 {
        // Stores 1 and 2, junctions 3 to 6, and a sink that is always large enough.
        let mut ports = vec![(1, 5 + d.below(60), 1), (2, 5 + d.below(60), 1)];
        ports.extend((3..=6).map(|id| (id, 0, 0)));
        ports.push((7, 1_000_000, 0));
        let links: Vec<_> = (0..3 + d.below(6))
            .map(|_| {
                let from = 1 + d.below(6);
                let to = 3 + (from + d.below(3)) % 4;
                (
                    from,
                    if to == from { 3 + (to - 2) % 4 } else { to },
                    1 + d.below(40),
                )
            })
            .collect();
        let mut p = plant(&ports, &links);
        for link in p.circuit.links.values_mut() {
            link.enabled = d.below(8) != 0;
        }
        for id in 1..=2 {
            let mut inputs = vec![(1 + d.below(6), 1 + d.below(12))];
            let other = 1 + d.below(6);
            if other != inputs[0].0 {
                inputs.push((other, 1 + d.below(12)));
            }
            add(&mut p, id, &inputs, 7);
        }
        let served = |id: u64, cut: u64, residual: u32| {
            let mut p = p.clone();
            for port in p.circuit.ports.values_mut() {
                port.units = if port.capacity < 1_000 {
                    port.capacity
                } else {
                    0
                };
            }
            for link in p.circuit.links.values_mut() {
                link.residual = residual;
            }
            // Exactly one lot is due in this cut, whatever its length.
            let device = p.devices.get_mut(&Id(id)).unwrap();
            device.lots_per_second = 1;
            device.carry = 1_000_000_000_000 - 1;
            let duty = (1_000_000 / cut).clamp(1, 1_000_000) as u32;
            let on = [Setting {
                device: Id(id),
                duty_ppm: duty,
            }];
            let receipt = p.step(p.revision, cut as i64, &on, 64).unwrap();
            assert_eq!(receipt.deliveries[0].requested, 1, "case {case}");
            receipt.deliveries[0].granted == 1
        };
        let longest = [1_000, 100_000, 3_000_000][d.below(3) as usize];
        let cut = 1 + d.below(longest);
        let found = blocked(&p, cut);
        for id in 1..=2 {
            let answer = found.iter().find(|b| b.0 == id);
            let fits = served(id, cut, 999_999);
            assert_eq!(answer.is_none(), fits, "case {case} device {id} cut {cut}");
            match answer {
                None => clear += 1,
                Some((_, None)) => {
                    listed += 1;
                    never += 1;
                    assert!(!served(id, HOUR, 0), "case {case} device {id}");
                }
                Some((_, Some(enough))) => {
                    listed += 1;
                    advised += 1;
                    assert!(*enough > cut);
                    assert!(served(id, *enough, 0), "case {case} device {id}");
                    assert!(!served(id, enough - 1, 0), "case {case} device {id}");
                }
            }
        }
    }
    println!("{listed} listed, {clear} not, {never} in no cut, {advised} with a longer cut");
    assert!(clear > 100 && never > 100 && advised > 100);
}
