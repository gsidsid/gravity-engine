//! Conservation across converters that feed one another. See
//! docs/conversion-chains.md for the plant and the measured results.
//!
//! ore ─► extractor ─► water ─► electrolyser ─► gas ─┬► liquefier ─► propellant
//!                                                   └► burner ─► exhaust
//! Three stages share one battery line and two share the gas line. Every yield
//! loss and all waste heat has its own account.
use gravity_conversion::*;
use gravity_networks::{Link, Network, Port};
use gravity_runtime::Id;
use std::collections::{BTreeMap, BTreeSet};

const ORE: u64 = 1;
const BATTERY: u64 = 2;
const ORE_LINE: u64 = 3;
const POWER_LINE: u64 = 4;
const WATER: u64 = 5;
const TAILINGS: u64 = 6;
const HEAT: u64 = 7;
const GAS: u64 = 8;
const GAS_LINE: u64 = 9;
const VENTED: u64 = 10;
const PROPELLANT: u64 = 11;
const BOILOFF: u64 = 12;
const EXHAUST: u64 = 13;

const EXTRACTOR: u64 = 10;
const ELECTROLYSER: u64 = 20;
const LIQUEFIER: u64 = 30;
const BURNER: u64 = 40;

const ORE_LINK: u64 = 100;
const POWER_LINK: u64 = 200;
const GAS_LINK: u64 = 300;

/// (port, unit, mass mg, energy mJ) for one quantum. The tests total stocks
/// with this table and never with the crate's own `conserved` field.
const PORTS: [(u64, &str, u64, u64); 13] = [
    (ORE, "ore_mg", 1, 0),
    (BATTERY, "electric_mj", 0, 1),
    (ORE_LINE, "ore_mg", 1, 0),
    (POWER_LINE, "electric_mj", 0, 1),
    (WATER, "water_mg", 1, 0),
    (TAILINGS, "tailings_mg", 1, 0),
    (HEAT, "heat_mj", 0, 1),
    (GAS, "gas_mg", 1, 2),
    (GAS_LINE, "gas_mg", 1, 2),
    (VENTED, "vented_mg", 1, 2),
    (PROPELLANT, "propellant_mg", 1, 2),
    (BOILOFF, "boiloff_mg", 1, 2),
    (EXHAUST, "exhaust_mg", 1, 0),
];
/// How each metered inlet is supplied: its store, and the line if there is one.
const FEEDS: [(u64, u64, Option<u64>); 4] = [
    (ORE_LINE, ORE, Some(ORE_LINK)),
    (POWER_LINE, BATTERY, Some(POWER_LINK)),
    (GAS_LINE, GAS, Some(GAS_LINK)),
    (WATER, WATER, None),
];

fn device(
    priority: u16,
    lots_per_second: u64,
    inputs: &[(u64, u64)],
    outputs: &[(u64, u64, Option<u64>)],
    curve: &[(u32, u32)],
) -> Device {
    Device {
        enabled: true,
        priority,
        lots_per_second,
        minimum_ppm: 0,
        carry: 0,
        inputs: inputs.iter().map(|&(p, n)| (Id(p), n)).collect(),
        outputs: outputs
            .iter()
            .map(|&(p, per_lot, reject)| {
                let product = Product {
                    per_lot,
                    reject: reject.map(Id),
                    carry: 0,
                };
                (Id(p), product)
            })
            .collect(),
        yield_curve: curve.iter().copied().collect(),
    }
}
fn link(from: u64, to: u64, per_sec: u64) -> Link {
    Link {
        from: Id(from),
        to: Id(to),
        per_sec,
        enabled: true,
        residual: 0,
    }
}
fn chain(stocks: &[(u64, u64)], buffers: (u64, u64), lines: [u64; 3]) -> Plant {
    let stocks: BTreeMap<_, _> = stocks.iter().copied().collect();
    let mut plant = Plant {
        // Above 2^53, so a restore through a floating-point clock would show.
        at_us: 9_007_199_254_740_993,
        revision: Id(1),
        units: BTreeMap::new(),
        circuit: Network::default(),
        devices: [
            (
                Id(EXTRACTOR),
                device(
                    3,
                    7,
                    &[(ORE_LINE, 5), (POWER_LINE, 2)],
                    &[(WATER, 5, Some(TAILINGS)), (HEAT, 2, None)],
                    &[(0, 600_000), (500_000, 850_000), (1_000_000, 780_000)],
                ),
            ),
            (
                Id(ELECTROLYSER),
                device(
                    2,
                    5,
                    &[(WATER, 3), (POWER_LINE, 8)],
                    &[(GAS, 3, Some(VENTED)), (HEAT, 2, None)],
                    &[(0, 400_000), (1_000_000, 930_000)],
                ),
            ),
            (
                Id(LIQUEFIER),
                device(
                    2,
                    4,
                    &[(GAS_LINE, 2), (POWER_LINE, 1)],
                    &[(PROPELLANT, 2, Some(BOILOFF)), (HEAT, 1, None)],
                    &[(0, 700_000), (1_000_000, 990_000)],
                ),
            ),
            (
                Id(BURNER),
                device(
                    1,
                    3,
                    &[(GAS_LINE, 1)],
                    &[(EXHAUST, 1, None), (HEAT, 2, None)],
                    &[],
                ),
            ),
        ]
        .into(),
    };
    for (id, unit, mass, energy) in PORTS {
        let basis = [("mass_mg", mass), ("energy_mj", energy)];
        plant.units.insert(
            unit.into(),
            basis
                .into_iter()
                .filter(|(_, n)| *n != 0)
                .map(|(name, n)| (name.into(), n))
                .collect(),
        );
        let capacity = match id {
            ORE_LINE | POWER_LINE | GAS_LINE => 0,
            WATER => buffers.0,
            GAS => buffers.1,
            _ => 1_000_000,
        };
        plant.circuit.ports.insert(
            Id(id),
            Port {
                dimension: unit.into(),
                capacity,
                units: stocks.get(&id).copied().unwrap_or(0),
            },
        );
    }
    for (id, per_sec) in [ORE_LINK, POWER_LINK, GAS_LINK].into_iter().zip(lines) {
        let &(to, from, _) = FEEDS.iter().find(|f| f.2 == Some(id)).unwrap();
        plant.circuit.links.insert(Id(id), link(from, to, per_sec));
    }
    plant.validate().unwrap();
    plant
}
/// Buffers and lines never bind, so stages do not affect one another.
fn stocked() -> Plant {
    chain(
        &[(ORE, 5000), (BATTERY, 9000), (WATER, 2000), (GAS, 2000)],
        (100_000, 100_000),
        [100_000_000; 3],
    )
}
/// Short of power, line rate and buffer space at various times.
fn tight() -> Plant {
    chain(
        &[(ORE, 2000), (BATTERY, 1800), (WATER, 12)],
        (70, 40),
        [30, 47, 9],
    )
}
const DUTIES: [(u64, u32); 4] = [
    (EXTRACTOR, 613_421),
    (ELECTROLYSER, 871_003),
    (LIQUEFIER, 777_777),
    (BURNER, 333_331),
];
fn duties() -> Vec<Setting> {
    DUTIES.map(|(d, duty)| set(d, duty)).to_vec()
}
fn set(device: u64, duty_ppm: u32) -> Setting {
    Setting {
        device: Id(device),
        duty_ppm,
    }
}
fn advance(plant: &mut Plant, dt: u64, settings: &[Setting]) -> Receipt {
    plant
        .step(plant.revision, plant.at_us + dt as i64, settings, 1024)
        .unwrap()
}
fn stock(plant: &Plant, port: u64) -> u64 {
    plant.circuit.ports[&Id(port)].units
}
/// Mass and energy in every store, buffer and loss account.
fn accounted(plant: &Plant) -> (u64, u64) {
    PORTS.iter().fold((0, 0), |(m, e), &(p, _, mass, energy)| {
        (m + stock(plant, p) * mass, e + stock(plant, p) * energy)
    })
}
fn restored(plant: &Plant, binary: bool) -> Plant {
    let copy: Plant = if binary {
        bincode::deserialize(&bincode::serialize(plant).unwrap()).unwrap()
    } else {
        serde_json::from_slice(&serde_json::to_vec(plant).unwrap()).unwrap()
    };
    copy.validate().unwrap();
    copy
}
struct Random(u64);
impl Random {
    fn below(&mut self, n: u64) -> u64 {
        // SplitMix64
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        (z ^ (z >> 31)) % n
    }
}
fn even(total: u64, cut: u64) -> Vec<u64> {
    let mut cuts = vec![cut; (total / cut) as usize];
    cuts.extend((!total.is_multiple_of(cut)).then_some(total % cut));
    cuts
}
fn irregular(total: u64, longest: u64, seed: u64) -> Vec<u64> {
    let mut random = Random(seed);
    let mut left = total;
    let mut cuts = vec![];
    while left != 0 {
        let dt = (125 + random.below(longest)).min(left);
        cuts.push(dt);
        left -= dt;
    }
    cuts
}

/// A second implementation of the documented rules. It has no graph solver and
/// no bisection: it reads recipes and switches from the plant, keeps its own
/// stocks and remainders, and lowers each request one lot at a time.
#[derive(Clone, Debug, PartialEq, Eq, Default)]
struct Reference {
    stock: BTreeMap<u64, u64>,
    line: BTreeMap<u64, u64>,
    rate: BTreeMap<u64, u128>,
    split: BTreeMap<(u64, u64), u128>,
}
type Outcome = (u64, u64, u64, Option<Shortfall>);
impl Reference {
    fn of(plant: &Plant) -> Self {
        let mut r = Self::default();
        for (id, p) in &plant.circuit.ports {
            r.stock.insert(id.0, p.units);
        }
        for (id, l) in &plant.circuit.links {
            r.line.insert(id.0, l.residual.into());
        }
        for (id, d) in &plant.devices {
            r.rate.insert(id.0, d.carry.into());
            for (port, o) in &d.outputs {
                r.split.insert((id.0, port.0), o.carry.into());
            }
        }
        r
    }
    fn cut(&mut self, plant: &Plant, dt: u64, settings: &[Setting]) -> Vec<Outcome> {
        let mut whole = BTreeMap::new();
        for (id, l) in &plant.circuit.links {
            let rest = self.line.get_mut(&id.0).unwrap();
            if l.enabled {
                let quanta = l.per_sec * dt + *rest;
                *rest = quanta % 1_000_000;
                whole.insert(id.0, quanta / 1_000_000);
            }
        }
        let mut order: Vec<_> = settings
            .iter()
            .map(|s| (plant.devices[&s.device].priority, s.device.0, s.duty_ppm))
            .collect();
        order.sort();
        let mut drawn = BTreeMap::<u64, u64>::new();
        let mut made = BTreeMap::<u64, u64>::new();
        let mut outcomes = vec![];
        for (_, id, duty) in order {
            let d = &plant.devices[&Id(id)];
            let mut due = 0;
            if d.enabled && duty != 0 {
                let rest = self.rate.get_mut(&id).unwrap();
                let n = u128::from(d.lots_per_second) * u128::from(duty) * u128::from(dt) + *rest;
                *rest = n % 1_000_000_000_000;
                due = (n / 1_000_000_000_000) as u64;
            }
            let useful = interpolate(&d.yield_curve, duty);
            let products = |lots: u64, split: &BTreeMap<(u64, u64), u128>| {
                let mut made = BTreeMap::<u64, u64>::new();
                let mut rests = vec![];
                for (port, o) in &d.outputs {
                    let total = o.per_lot * lots;
                    let mut good = total;
                    if let Some(reject) = o.reject {
                        let n = u128::from(total) * useful + split[&(id, port.0)];
                        good = (n / 1_000_000) as u64;
                        rests.push(((id, port.0), n % 1_000_000));
                        *made.entry(reject.0).or_default() += total - good;
                    }
                    *made.entry(port.0).or_default() += good;
                }
                (made, rests)
            };
            let refusal = |lots: u64| {
                let (new, _) = products(lots, &self.split);
                if new.iter().any(|(port, n)| {
                    let used = self.stock[port] + made.get(port).unwrap_or(&0);
                    used + n > plant.circuit.ports[&Id(*port)].capacity
                }) {
                    return Some(Shortfall::OutputSpace);
                }
                d.inputs
                    .iter()
                    .any(|(port, per_lot)| {
                        let need = drawn.get(&port.0).unwrap_or(&0) + per_lot * lots;
                        let &(_, store, line) = FEEDS.iter().find(|f| f.0 == port.0).unwrap();
                        let passes = line.map_or(u64::MAX, |l| whole.get(&l).copied().unwrap_or(0));
                        need > self.stock[&store].min(passes)
                    })
                    .then_some(Shortfall::SupplyOrPath)
            };
            let least = (due * u64::from(d.minimum_ppm)).div_ceil(1_000_000).max(1);
            let mut lots = due;
            let mut limit = None;
            while lots != 0 {
                let Some(reason) = refusal(lots) else { break };
                limit = Some(reason);
                lots = if lots <= least { 0 } else { lots - 1 };
            }
            let (new, rests) = products(lots, &self.split);
            for (port, per_lot) in &d.inputs {
                *drawn.entry(port.0).or_default() += per_lot * lots;
            }
            for (port, n) in new {
                *made.entry(port).or_default() += n;
            }
            self.split.extend(rests);
            outcomes.push((id, due, lots, limit));
        }
        for (port, n) in drawn {
            let store = FEEDS.iter().find(|f| f.0 == port).unwrap().1;
            *self.stock.get_mut(&store).unwrap() -= n;
        }
        for (port, n) in made {
            *self.stock.get_mut(&port).unwrap() += n;
        }
        outcomes
    }
}
fn interpolate(curve: &BTreeMap<u32, u32>, duty: u32) -> u128 {
    if curve.is_empty() {
        return 1_000_000;
    }
    let points: Vec<_> = curve
        .iter()
        .map(|(&x, &y)| (i128::from(x), i128::from(y)))
        .collect();
    let x = i128::from(duty);
    let span = points.windows(2).find(|w| w[1].0 >= x).unwrap();
    let ((x0, y0), (x1, y1)) = (span[0], span[1]);
    (y0 + ((y1 - y0) * (x - x0)).div_euclid(x1 - x0)) as u128
}
fn outcomes(receipt: &Receipt) -> Vec<Outcome> {
    receipt
        .deliveries
        .iter()
        .map(|d| (d.device.0, d.requested, d.granted, d.limiting))
        .collect()
}

/// Work arrives in fractions of a lot and of a quantum, and every partition of
/// the same 37.5 s must place each one identically. The expected lots come
/// from floor(rate × duty × time), with no reference to any partition.
#[test]
fn stocked_chain_is_exact_for_every_cut_and_restore() {
    const TOTAL: u64 = 37_500_000;
    let opening = stocked();
    let mut expected: BTreeMap<_, _> = PORTS.map(|p| (p.0, stock(&opening, p.0))).into();
    let mut lots = vec![];
    for (id, duty) in DUTIES {
        let d = &opening.devices[&Id(id)];
        let n = u128::from(d.lots_per_second) * u128::from(duty) * u128::from(TOTAL);
        let n = (n / 1_000_000_000_000) as u64;
        lots.push(n);
        for (port, per_lot) in &d.inputs {
            let store = FEEDS.iter().find(|f| f.0 == port.0).unwrap().1;
            *expected.get_mut(&store).unwrap() -= per_lot * n;
        }
        for (port, o) in &d.outputs {
            let total = o.per_lot * n;
            let mut good = total;
            if let Some(reject) = o.reject {
                let useful = interpolate(&d.yield_curve, duty);
                good = (u128::from(total) * useful / 1_000_000) as u64;
                *expected.get_mut(&reject.0).unwrap() += total - good;
            }
            *expected.get_mut(&port.0).unwrap() += good;
        }
    }
    assert_eq!(lots, [161, 163, 116, 37]);

    let mut whole = opening.clone();
    advance(&mut whole, TOTAL, &duties());
    let mut partitions = vec![even(TOTAL, 1_000_000), even(TOTAL, 16_667)];
    partitions.extend((0..6).map(|seed| irregular(TOTAL, 400_000, seed)));
    for (i, cuts) in partitions.iter().enumerate() {
        let mut plant = opening.clone();
        for (k, &dt) in cuts.iter().enumerate() {
            advance(&mut plant, dt, &duties());
            if k % 5 == 2 {
                plant = restored(&plant, (k + i) % 2 == 0);
            }
        }
        assert_eq!(plant.at_us, whole.at_us);
        assert_eq!(plant.circuit, whole.circuit, "partition {i}");
        assert_eq!(plant.devices, whole.devices, "partition {i}");
    }
    let closing: BTreeMap<_, _> = PORTS.map(|p| (p.0, stock(&whole, p.0))).into();
    assert_eq!(closing, expected);
    assert_eq!(accounted(&whole), accounted(&opening));
    for loss in [TAILINGS, VENTED, BOILOFF, HEAT] {
        assert_ne!(stock(&whole, loss), 0, "loss account {loss} was not used");
    }
}

/// Random cuts, duties, minimums, outages and restores against the reference.
/// Every stock and every remainder must agree after every cut.
#[test]
fn coupled_chain_matches_a_second_implementation() {
    let mut seen = BTreeSet::new();
    for seed in 0..24 {
        let mut random = Random(1000 + seed);
        let mut plant = tight();
        for d in plant.devices.values_mut() {
            d.minimum_ppm = [0, 0, 400_000, 1_000_000][random.below(4) as usize];
            d.priority = random.below(3) as u16;
        }
        if seed % 2 == 0 {
            // Every stage rejects heat here, so they compete for the last space.
            let heat = plant.circuit.ports.get_mut(&Id(HEAT)).unwrap();
            heat.capacity = 100 + random.below(300);
        }
        let mut reference = Reference::of(&plant);
        let opening = accounted(&plant);
        for _ in 0..160 {
            if random.below(8) == 0 {
                let change = if random.below(2) == 0 {
                    let device = Id([10, 20, 30, 40][random.below(4) as usize]);
                    let enabled = !plant.devices[&device].enabled;
                    Switch::Device { device, enabled }
                } else {
                    let link = Id([100, 200, 300][random.below(3) as usize]);
                    let enabled = !plant.circuit.links[&link].enabled;
                    Switch::Link { link, enabled }
                };
                plant.switch(plant.revision, &[change]).unwrap();
            }
            let mut settings = duties();
            for s in &mut settings {
                if random.below(3) == 0 {
                    s.duty_ppm = random.below(1_000_001) as u32;
                }
            }
            let turn = random.below(4) as usize;
            settings.rotate_left(turn);
            let dt = 1 + random.below(1_400_000);
            let expected = reference.cut(&plant, dt, &settings);
            let before = plant.clone();
            let receipt = advance(&mut plant, dt, &settings);
            assert_eq!(outcomes(&receipt), expected, "seed {seed}");
            assert_eq!(Reference::of(&plant), reference, "seed {seed}");
            assert_eq!(accounted(&plant), opening, "seed {seed}");
            // Withdrawals and deposits alone must explain every stock change.
            for (id, p) in &before.circuit.ports {
                let out = receipt.withdrawals.get(id).unwrap_or(&0);
                let into = receipt.deposits.get(id).unwrap_or(&0);
                assert_eq!(p.units - out + into, stock(&plant, id.0));
            }
            for d in &receipt.deliveries {
                seen.insert(format!("{:?}", d.status));
                seen.extend(d.limiting.map(|l| format!("{l:?}")));
            }
            if random.below(6) == 0 {
                plant = restored(&plant, random.below(2) == 0);
            }
        }
    }
    let every = [
        "Denied",
        "Disabled",
        "OutputSpace",
        "Reduced",
        "Served",
        "SupplyOrPath",
        "Waiting",
    ];
    assert!(every.iter().all(|s| seen.contains(*s)), "{seen:?}");
}

/// The same 40 s with a gas-line outage from 10 s to 20 s. Totals agree for
/// every partition. The stocks do not, which is the documented cut rule.
#[test]
fn partitions_share_totals_but_not_coupled_throughput() {
    let run = |cut: Option<u64>, seed: u64, restore: bool| {
        let mut plant = tight();
        for (phase, seconds) in [10, 10, 20].into_iter().enumerate() {
            if phase != 0 {
                let link = Id(GAS_LINK);
                let enabled = phase == 2;
                plant
                    .switch(plant.revision, &[Switch::Link { link, enabled }])
                    .unwrap();
            }
            let total = seconds * 1_000_000;
            let cuts = match cut {
                Some(cut) => even(total, cut),
                None => irregular(total, 700_000, seed),
            };
            for (k, dt) in cuts.into_iter().enumerate() {
                advance(&mut plant, dt, &duties());
                if restore && k % 3 == 0 {
                    plant = restored(&plant, k % 2 == 0);
                }
            }
        }
        plant
    };
    let opening = accounted(&tight());
    assert_eq!(opening, (2012, 1800));
    let mut propellant = BTreeSet::new();
    for (cut, seed) in [
        (Some(10_000_000), 0),
        (Some(1_000_000), 0),
        (Some(250_000), 0),
        (None, 1),
        (None, 2),
    ] {
        let plant = run(cut, seed, false);
        println!(
            "cut {cut:?} seed {seed}: {:?}",
            PORTS.map(|p| (p.1, stock(&plant, p.0)))
        );
        assert_eq!(accounted(&plant), opening);
        assert_eq!(run(cut, seed, true), plant, "restore changed the result");
        propellant.insert(stock(&plant, PROPELLANT));
    }
    assert!(propellant.len() > 1, "expected cadence to matter");
}

fn pair(line: Option<u64>, per_lot: u64, rate: u64) -> Plant {
    let mut plant = Plant {
        at_us: 0,
        revision: Id(1),
        units: [("a".into(), [("mass".into(), 1)].into())].into(),
        circuit: Network::default(),
        devices: BTreeMap::new(),
    };
    for id in 1..=3 {
        let port = Port {
            dimension: "a".into(),
            capacity: 100,
            units: if id == 1 { 100 } else { 0 },
        };
        plant.circuit.ports.insert(Id(id), port);
    }
    if let Some(per_sec) = line {
        plant.circuit.links.insert(Id(9), link(1, 2, per_sec));
    } else {
        let first = device(0, rate, &[(1, per_lot)], &[(2, per_lot, None)], &[]);
        plant.devices.insert(Id(1), first);
    }
    let last = device(0, rate, &[(2, per_lot)], &[(3, per_lot, None)], &[]);
    plant.devices.insert(Id(2), last);
    plant
}
/// Counterexample, kept on purpose: products become usable at the next cut, so
/// the second of two equal stages starts one cut late. In 1 s at 10 lots/s it
/// finishes 10 − 10/n lots with n cuts. Nothing is lost at any cadence.
#[test]
fn counterexample_coarse_cuts_delay_an_empty_second_stage() {
    for (n, finished) in [(1, 0), (2, 5), (5, 8), (10, 9)] {
        let mut plant = pair(None, 1, 10);
        for _ in 0..n {
            let both = [set(1, 1_000_000), set(2, 1_000_000)];
            advance(&mut plant, 1_000_000 / n, &both);
        }
        assert_eq!(stock(&plant, 1), 90);
        assert_eq!(stock(&plant, 2), 10 - finished);
        assert_eq!(stock(&plant, 3), finished, "{n} cuts");
    }
}
/// The opposite direction: a line carries exactly the average need, 10 units
/// a second for one 10-unit lot a second. Unused whole line throughput does
/// not carry over, so a cut of 900 ms or shorter can never pass a whole lot.
/// Fractions do carry, so between 900 ms and 1 s some lots can pass.
#[test]
fn counterexample_fine_cuts_starve_a_lot_larger_than_the_line() {
    for (cut, moved) in [(1_000_000, 100), (500_000, 0), (100_000, 0)] {
        let mut plant = pair(Some(10), 10, 1);
        let mut refused = 0;
        for dt in even(10_000_000, cut) {
            let receipt = advance(&mut plant, dt, &[set(2, 1_000_000)]);
            let d = &receipt.deliveries[0];
            refused += d.requested - d.granted;
            if d.status == Disposition::Denied {
                assert_eq!(d.limiting, Some(Shortfall::SupplyOrPath));
            }
        }
        assert_eq!(stock(&plant, 3), moved, "cut {cut}");
        assert_eq!(stock(&plant, 1), 100 - moved);
        assert_eq!(refused, 10 - moved / 10);
    }
    // The line passes at most 9 units in each 900 ms cut, and 9 or 10 in turn at
    // 950 ms. Nine lots are asked for in ten cuts of either length.
    for (cut, moved) in [(900_000, 0), (950_000, 50)] {
        let mut plant = pair(Some(10), 10, 1);
        let mut requested = 0;
        for _ in 0..10 {
            let receipt = advance(&mut plant, cut, &[set(2, 1_000_000)]);
            requested += receipt.deliveries[0].requested;
        }
        assert_eq!((requested, stock(&plant, 3)), (9, moved), "cut {cut}");
    }
}

/// 30 mJ of power against a combined request of 14 + 40 + 4.
#[test]
fn shared_shortage_follows_priority_then_stable_id() {
    let mut opening = stocked();
    opening.circuit.ports.get_mut(&Id(BATTERY)).unwrap().units = 30;
    let granted = |plant: &Plant, order: &[u64]| {
        let mut plant = plant.clone();
        let settings: Vec<_> = order.iter().map(|&d| set(d, 1_000_000)).collect();
        let receipt = advance(&mut plant, 1_000_000, &settings);
        let lots: BTreeMap<_, _> = receipt
            .deliveries
            .iter()
            .map(|d| (d.device.0, d.granted))
            .collect();
        (lots, plant)
    };
    // Electrolyser and liquefier tie on priority, so ID 20 goes before ID 30:
    // 3 lots of 8, then 4 of 1, leaving 2 mJ for one extractor lot.
    let first = granted(&opening, &[10, 20, 30, 40]);
    assert_eq!(first.0, [(10, 1), (20, 3), (30, 4), (40, 3)].into());
    for a in 0..4 {
        for b in 0..3 {
            let mut order = vec![10, 20, 30, 40];
            order.rotate_left(a);
            order.swap(b, 3);
            assert_eq!(granted(&opening, &order), first, "{order:?}");
        }
    }
    // Priority overrides ID: the extractor takes 14, then 2 lots of 8 remain.
    opening.devices.get_mut(&Id(EXTRACTOR)).unwrap().priority = 0;
    let second = granted(&opening, &[40, 30, 20, 10]);
    assert_eq!(second.0, [(10, 7), (20, 2), (30, 0), (40, 3)].into());
    opening.devices.get_mut(&Id(LIQUEFIER)).unwrap().priority = 1;
    let third = granted(&opening, &[40, 30, 20, 10]);
    assert_eq!(third.0, [(10, 7), (20, 1), (30, 4), (40, 3)].into());
}

/// Both gas consumers stop. Gas fills, then water, then ore intake stops. No
/// backlog of lots builds up, and a restore during the outage changes nothing.
#[test]
fn downstream_outage_backs_up_and_recovers_without_backlog() {
    let mut plant = chain(
        &[(ORE, 5000), (BATTERY, 9000), (WATER, 12)],
        (70, 40),
        [100_000_000; 3],
    );
    let opening = accounted(&plant);
    let full = [10, 20, 30, 40].map(|d| set(d, 1_000_000));
    for _ in 0..5 {
        advance(&mut plant, 1_000_000, &full);
    }
    let consumers = |enabled| {
        [LIQUEFIER, BURNER].map(|d| Switch::Device {
            device: Id(d),
            enabled,
        })
    };
    let carried = plant.devices[&Id(LIQUEFIER)].clone();
    plant.switch(plant.revision, &consumers(false)).unwrap();
    let mut stopped = BTreeMap::new();
    for k in 0..60 {
        let receipt = advance(&mut plant, 1_000_000, &full);
        for d in &receipt.deliveries {
            if d.granted == 0 && d.limiting == Some(Shortfall::OutputSpace) {
                stopped.entry(d.device.0).or_insert(k);
            }
        }
    }
    println!("first blocked cut by stage: {stopped:?}");
    assert!(stopped[&ELECTROLYSER] < stopped[&EXTRACTOR], "{stopped:?}");
    assert!(!stopped.contains_key(&LIQUEFIER));
    let held = &plant.devices[&Id(LIQUEFIER)];
    assert_eq!(
        (held.carry, &held.outputs),
        (carried.carry, &carried.outputs)
    );

    // Blocked stages take nothing from the shared supplies.
    let supplies = (stock(&plant, ORE), stock(&plant, BATTERY));
    let idle = advance(&mut plant, 1_000_000, &full);
    assert!(idle.deposits.is_empty() && idle.deliveries.iter().all(|d| d.granted == 0));
    assert_eq!((stock(&plant, ORE), stock(&plant, BATTERY)), supplies);
    assert_eq!(accounted(&plant), opening);

    let mut copies = [restored(&plant, true), restored(&plant, false)];
    let resume = |p: &mut Plant| {
        p.switch(p.revision, &consumers(true)).unwrap();
        (0..20)
            .map(|_| advance(p, 1_000_000, &full))
            .collect::<Vec<_>>()
    };
    let receipts = resume(&mut plant);
    for copy in &mut copies {
        assert_eq!(resume(copy), receipts);
        assert_eq!(*copy, plant);
    }
    for r in &receipts {
        // One second at full duty is always exactly one second of requests.
        for d in &r.deliveries {
            assert_eq!(d.requested, plant.devices[&d.device].lots_per_second);
        }
    }
    let restarted = |id| {
        receipts
            .iter()
            .any(|r| outcomes(r).iter().any(|o| o.0 == id && o.2 > 0))
    };
    assert!([10, 20, 30, 40].into_iter().all(restarted));
    assert_eq!(accounted(&plant), opening);
}

#[test]
fn refused_work_and_bad_recipes_leave_the_chain_unchanged() {
    let mut plant = tight();
    advance(&mut plant, 2_345_678, &duties());
    let before = plant.clone();
    let until = plant.at_us + 1_234_567;
    let mut whole = plant.clone();
    let needed = whole.step(whole.revision, until, &duties(), 1024).unwrap();
    // Run out of work at every point in the chain, then retry.
    assert!(needed.solves > 4, "{}", needed.solves);
    for work in 1..needed.solves {
        let e = plant.step(plant.revision, until, &duties(), work);
        assert!(e.unwrap_err().contains("budget"));
        assert_eq!(plant, before);
    }
    assert!(plant.step(Id(1), until, &duties(), 1024).is_err());
    assert_eq!(plant, before);
    let exact = plant.step(plant.revision, until, &duties(), needed.solves);
    assert_eq!(exact.unwrap(), needed);
    assert_eq!(plant, whole);

    // A middle stage that forgets its waste heat, or sends lost gas to an
    // account that carries mass but no energy, is refused.
    let mut leak = before.clone();
    let d = leak.devices.get_mut(&Id(ELECTROLYSER)).unwrap();
    d.outputs.remove(&Id(HEAT));
    assert!(leak.validate().unwrap_err().contains("conservation"));
    let mut leak = before;
    let d = leak.devices.get_mut(&Id(ELECTROLYSER)).unwrap();
    d.outputs.get_mut(&Id(GAS)).unwrap().reject = Some(Id(EXHAUST));
    assert!(leak.validate().unwrap_err().contains("loss stream"));
}
