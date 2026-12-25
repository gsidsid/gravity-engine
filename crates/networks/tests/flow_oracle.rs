//! Compares `Network::step` with a bounded enumeration that shares no solver code.
//!
//! The oracle tries every integer flow on every link and keeps those where each port
//! balances. It has no graph search, augmentation or residual graph. Bounds, counts and
//! the known routing limitation are described in `docs/flow-oracle.md`.
use gravity_networks::{Allocation, Demand, Link, Network, Port};
use gravity_runtime::Id;
use std::collections::{BTreeMap, BTreeSet};

const SECOND: u64 = 1_000_000;

/// Remaining stock per port and whole throughput per link.
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
struct State {
    units: Vec<i64>,
    caps: Vec<i64>,
}

/// Every state reachable by serving `demand` in full. Empty means infeasible.
fn enumerate(ends: &[(usize, usize)], state: &State, demand: &[i64]) -> BTreeSet<State> {
    let mut found = BTreeSet::new();
    let mut flow = vec![0i64; ends.len()];
    loop {
        // Stock drawn at a port is what it consumes plus what it forwards, less arrivals.
        let mut draw = demand.to_vec();
        for (&(from, to), &f) in ends.iter().zip(&flow) {
            draw[from] += f;
            draw[to] -= f;
        }
        if draw
            .iter()
            .zip(&state.units)
            .all(|(&d, &u)| d >= 0 && d <= u)
        {
            found.insert(State {
                units: state.units.iter().zip(&draw).map(|(u, d)| u - d).collect(),
                caps: state.caps.iter().zip(&flow).map(|(c, f)| c - f).collect(),
            });
        }
        let mut i = 0;
        loop {
            if i == flow.len() {
                return found;
            }
            if flow[i] < state.caps[i] {
                flow[i] += 1;
                break;
            }
            flow[i] = 0;
            i += 1;
        }
    }
}

fn port_id(i: usize) -> Id {
    Id(i as u64 + 1)
}
fn link_id(i: usize) -> Id {
    Id(i as u64 + 101)
}
fn demand(id: u64, priority: u16, inputs: &[i64]) -> Demand {
    Demand {
        id: Id(id),
        priority,
        inputs: inputs
            .iter()
            .enumerate()
            .filter(|(_, u)| **u > 0)
            .map(|(i, &u)| (port_id(i), u as u64))
            .collect(),
    }
}
fn network(units: &[i64], dimension: impl Fn(usize) -> &'static str) -> Network {
    Network {
        ports: units
            .iter()
            .enumerate()
            .map(|(i, &u)| {
                (
                    port_id(i),
                    Port {
                        dimension: dimension(i).into(),
                        capacity: u as u64,
                        units: u as u64,
                    },
                )
            })
            .collect(),
        links: BTreeMap::new(),
    }
}
fn link((from, to): (usize, usize), per_sec: u64, enabled: bool, residual: u32) -> Link {
    Link {
        from: port_id(from),
        to: port_id(to),
        per_sec,
        enabled,
        residual,
    }
}
fn digits(mut value: usize, base: usize, len: usize) -> Vec<i64> {
    (0..len)
        .map(|_| {
            let digit = value % base;
            value /= base;
            digit as i64
        })
        .collect()
}
/// Kahn-style peeling: whatever cannot be peeled contains a directed cycle.
fn cyclic(ports: usize, edges: &[(usize, usize)]) -> bool {
    let mut left = (0..ports).collect::<BTreeSet<_>>();
    loop {
        let removable = left
            .iter()
            .copied()
            .find(|&p| !edges.iter().any(|&(f, t)| t == p && left.contains(&f)));
        match removable {
            Some(p) => left.remove(&p),
            None => return !left.is_empty(),
        };
    }
}
fn directed_pairs(ports: usize) -> Vec<(usize, usize)> {
    (0..ports)
        .flat_map(|f| (0..ports).map(move |t| (f, t)))
        .filter(|(f, t)| f != t)
        .collect()
}

/// Audits one result from first principles and returns what is left in the interval.
/// `demands` is in the expected service order.
fn audit(
    before: &Network,
    after: &Network,
    ends: &[(usize, usize)],
    start: &State,
    demands: &[Demand],
    result: &Allocation,
) -> State {
    let served = demands.iter().filter(|d| result.served.contains(&d.id));
    let order = served.clone().map(|d| d.id).collect::<Vec<_>>();
    assert_eq!(result.served, order, "service order");
    let refused = demands.iter().filter(|d| !order.contains(&d.id));
    assert_eq!(result.denied, refused.map(|d| d.id).collect::<Vec<_>>());

    let through = |i: usize| result.through.get(&link_id(i)).copied().unwrap_or(0) as i64;
    let mut end = start.clone();
    let mut debited = 0;
    for p in 0..start.units.len() {
        let id = port_id(p);
        let drawn = result.debited.get(&id).copied().unwrap_or(0) as i64;
        let used: i64 = served
            .clone()
            .map(|d| d.inputs.get(&id).copied().unwrap_or(0) as i64)
            .sum();
        let (mut arriving, mut leaving) = (0, 0);
        for (i, &(from, to)) in ends.iter().enumerate() {
            arriving += if to == p { through(i) } else { 0 };
            leaving += if from == p { through(i) } else { 0 };
        }
        assert_eq!(drawn + arriving, used + leaving, "balance at port {p}");
        end.units[p] -= drawn;
        assert!(end.units[p] >= 0, "overdrawn port {p}");
        assert_eq!(after.ports[&id].units as i64, end.units[p], "posted stock");
        assert_eq!(after.ports[&id].capacity, before.ports[&id].capacity);
        assert_eq!(after.ports[&id].dimension, before.ports[&id].dimension);
        debited += drawn;
    }
    let consumed: u64 = served.flat_map(|d| d.inputs.values()).sum();
    assert_eq!(debited, consumed as i64, "total conservation");
    for i in 0..ends.len() {
        end.caps[i] -= through(i);
        assert!(end.caps[i] >= 0, "link {i} over its rate");
        let (old, new) = (&before.links[&link_id(i)], &after.links[&link_id(i)]);
        assert_eq!((new.from, new.to), (old.from, old.to));
        assert_eq!((new.per_sec, new.enabled), (old.per_sec, old.enabled));
        if !old.enabled {
            assert_eq!(new.residual, old.residual, "disabled residual moved");
        }
    }
    end
}

#[derive(Default, Debug)]
struct Shapes {
    cases: u64,
    served: u64,
    denied: u64,
    isolated: u64,
    cyclic: u64,
    disabled: u64,
    multi_input: u64,
    split_supply: u64,
    relayed: u64,
    circulating: u64,
    units: u64,
}
impl Shapes {
    fn record(&mut self, ends: &[(usize, usize)], start: &State, d: &Demand, r: &Allocation) {
        let open = (0..ends.len())
            .filter(|&i| start.caps[i] > 0)
            .map(|i| ends[i])
            .collect::<Vec<_>>();
        let ports = start.units.len();
        self.cases += 1;
        self.isolated += u64::from((0..ports).any(|p| open.iter().all(|&(f, t)| f != p && t != p)));
        self.cyclic += u64::from(cyclic(ports, &open));
        self.multi_input += u64::from(d.inputs.len() > 1);
        self.denied += r.denied.len() as u64;
        self.served += r.served.len() as u64;
        self.units += r.debited.values().sum::<u64>();
        self.split_supply += u64::from(r.debited.values().filter(|u| **u > 0).count() > 1);
        let used = (0..ends.len())
            .filter(|&i| r.through.get(&link_id(i)).is_some_and(|u| *u > 0))
            .map(|i| ends[i])
            .collect::<Vec<_>>();
        self.relayed += u64::from(used.iter().any(|&(_, t)| used.iter().any(|&(f, _)| f == t)));
        self.circulating += u64::from(cyclic(ports, &used));
    }
}

/// Three ports, each of six directed links absent, disabled, 1/s or 2/s, stocks 0..=2 and
/// every nonzero demand vector 0..=2.
#[test]
fn every_three_port_single_demand_matches() {
    let pairs = directed_pairs(3);
    let mut shapes = Shapes::default();
    for topology in 0..4usize.pow(6) {
        let states = digits(topology, 4, 6);
        let present = (0..6).filter(|&i| states[i] > 0).collect::<Vec<_>>();
        let ends = present.iter().map(|&i| pairs[i]).collect::<Vec<_>>();
        let caps = present.iter().map(|&i| states[i] - 1).collect::<Vec<_>>();
        // Net transfer out of each port for every flow, independent of stock and demand.
        let nets = enumerate(
            &ends,
            &State {
                units: vec![1_000; 3],
                caps: caps.clone(),
            },
            &[500; 3],
        )
        .into_iter()
        .map(|s| s.units.iter().map(|u| 500 - u).collect::<Vec<_>>())
        .collect::<BTreeSet<_>>();
        for stock in 0..27 {
            let units = digits(stock, 3, 3);
            let mut net = network(&units, |_| "mJ");
            for (i, &cap) in caps.iter().enumerate() {
                let on = cap > 0;
                let l = link(
                    ends[i],
                    if on { cap as u64 } else { 9 },
                    on,
                    if on { 0 } else { 700_000 },
                );
                net.links.insert(link_id(i), l);
            }
            let start = State {
                units: units.clone(),
                caps: caps.clone(),
            };
            for wanted in 1..27 {
                let inputs = digits(wanted, 3, 3);
                let d = demand(1, 0, &inputs);
                let feasible = nets
                    .iter()
                    .any(|n| (0..3).all(|p| (0..=units[p]).contains(&(inputs[p] + n[p]))));
                let mut after = net.clone();
                let r = after.step(SECOND, std::slice::from_ref(&d)).unwrap();
                assert_eq!(
                    !r.served.is_empty(),
                    feasible,
                    "ends {ends:?} caps {caps:?} units {units:?} demand {inputs:?}"
                );
                audit(&net, &after, &ends, &start, std::slice::from_ref(&d), &r);
                if !feasible {
                    assert_eq!(after, net, "denial changed state");
                }
                shapes.record(&ends, &start, &d, &r);
                shapes.disabled += u64::from(caps.contains(&0));
            }
        }
    }
    println!("single {shapes:?}");
    assert_eq!(shapes.cases, 4_096 * 27 * 26);
    for covered in [
        shapes.served,
        shapes.denied,
        shapes.isolated,
        shapes.cyclic,
        shapes.disabled,
        shapes.multi_input,
        shapes.split_supply,
        shapes.relayed,
    ] {
        assert!(covered > 0, "{shapes:?}");
    }
}

struct Divergence {
    size: (usize, i64, i64),
    text: String,
}
#[derive(Default)]
struct Sequences {
    nodes: u64,
    full: u64,
    divergent: u64,
    smallest: Option<Divergence>,
}

/// Three ports, any subset of six unit-rate links, stocks 0..=2 and every ordered sequence
/// of up to three nonzero 0/1 demand vectors.
#[test]
fn every_short_priority_sequence_matches() {
    let pairs = directed_pairs(3);
    let mut total = Sequences::default();
    for topology in 0..64usize {
        let ends = (0..6)
            .filter(|i| topology >> i & 1 == 1)
            .map(|i| pairs[i])
            .collect::<Vec<_>>();
        for stock in 0..27 {
            let units = digits(stock, 3, 3);
            let mut net = network(&units, |_| "mJ");
            for (i, &e) in ends.iter().enumerate() {
                net.links.insert(link_id(i), link(e, 1, true, 0));
            }
            let start = State {
                units,
                caps: vec![1; ends.len()],
            };
            // Alternate between distinct priorities with opposing IDs, and ID tie-breaks.
            let ties = (topology + stock) % 2 == 0;
            let joint = Some(BTreeSet::from([start.clone()]));
            extend(
                &net,
                &ends,
                &start,
                &start,
                joint,
                &mut vec![],
                ties,
                &mut total,
            );
        }
    }
    println!(
        "sequences checked {} full-length {} jointly servable but denied {}",
        total.nodes, total.full, total.divergent
    );
    if let Some(d) = &total.smallest {
        println!(
            "smallest divergence (links, stock, demand) {:?}: {}",
            d.size, d.text
        );
    }
    assert_eq!(total.nodes, 64 * 27 * (7 + 49 + 343));
    assert_eq!(total.full, 64 * 27 * 343);
}

#[allow(clippy::too_many_arguments)]
fn extend(
    net: &Network,
    ends: &[(usize, usize)],
    start: &State,
    current: &State,
    joint: Option<BTreeSet<State>>,
    chosen: &mut Vec<Vec<i64>>,
    ties: bool,
    total: &mut Sequences,
) {
    if chosen.len() == 3 {
        total.full += 1;
        return;
    }
    for mask in 1..8 {
        chosen.push(digits(mask, 2, 3));
        total.nodes += 1;
        let ordered = chosen
            .iter()
            .enumerate()
            .map(|(k, inputs)| {
                let k = k as u64;
                let (id, priority) = if ties { (k + 1, 5) } else { (9 - k, k as u16) };
                demand(id, priority, inputs)
            })
            .collect::<Vec<_>>();
        let submitted = ordered.iter().rev().cloned().collect::<Vec<_>>();
        let mut after = net.clone();
        let r = after.step(SECOND, &submitted).unwrap();
        let next = audit(net, &after, ends, start, &ordered, &r);
        let last = ordered.last().unwrap();
        let served = r.served.contains(&last.id);

        // Given what earlier requests actually took, admission must be exact.
        let reachable = enumerate(ends, current, chosen.last().unwrap());
        assert_eq!(
            served,
            !reachable.is_empty(),
            "{ends:?} {start:?} {chosen:?}"
        );
        if served {
            assert!(
                reachable.contains(&next),
                "posting is not an enumerated flow"
            );
        } else {
            assert_eq!(&next, current, "denial changed state");
        }

        // Best possible priority-first service if earlier routes were still open to choice.
        let joint = joint.as_ref().and_then(|states| {
            let onward = states
                .iter()
                .flat_map(|s| enumerate(ends, s, chosen.last().unwrap()))
                .collect::<BTreeSet<_>>();
            if served {
                assert!(onward.contains(&next));
                return Some(onward);
            }
            if onward.is_empty() {
                return Some(states.clone());
            }
            total.divergent += 1;
            let size = (
                ends.len(),
                start.units.iter().sum(),
                chosen.iter().flatten().sum(),
            );
            if total.smallest.as_ref().is_none_or(|d| size < d.size) {
                total.smallest = Some(Divergence {
                    size,
                    text: format!("links {ends:?} stock {:?} demands {chosen:?}", start.units),
                });
            }
            None
        });
        extend(net, ends, start, &next, joint, chosen, ties, total);
        chosen.pop();
    }
}

struct Random(u64);
impl Random {
    /// SplitMix64.
    fn below(&mut self, n: u64) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        (z ^ (z >> 31)) % n
    }
}

/// Larger seeded networks: five ports in two dimensions, up to seven links including
/// parallel ones, fractional rates, carried residuals and two consecutive intervals.
#[test]
fn seeded_two_dimension_networks_match_and_restore() {
    const SEED: u64 = 0x5EED_0005;
    const CASES: u64 = 20_000;
    let dimension = |p: usize| if p < 3 { "mJ" } else { "mg" };
    let mut random = Random(SEED);
    let mut shapes = Shapes::default();
    let mut parallel = 0u64;
    for case in 0..CASES {
        let units = (0..5).map(|_| random.below(4) as i64).collect::<Vec<_>>();
        let mut net = network(&units, dimension);
        let mut ends = vec![];
        for i in 0..random.below(8) as usize {
            let e = loop {
                let e = (random.below(5) as usize, random.below(5) as usize);
                if e.0 != e.1 && dimension(e.0) == dimension(e.1) {
                    break e;
                }
            };
            parallel += u64::from(ends.contains(&e));
            ends.push(e);
            let l = link(
                e,
                random.below(5),
                random.below(5) > 0,
                random.below(SECOND) as u32,
            );
            net.links.insert(link_id(i), l);
        }
        for interval in 0..2 {
            let elapsed = 1 + random.below(600_000);
            let mut start = State {
                units: (0..5)
                    .map(|p| net.ports[&port_id(p)].units as i64)
                    .collect(),
                caps: vec![],
            };
            let mut residuals = vec![];
            for l in net.links.values() {
                let quanta = l.per_sec * elapsed + u64::from(l.residual);
                start.caps.push(if l.enabled {
                    (quanta / SECOND) as i64
                } else {
                    0
                });
                residuals.push(if l.enabled {
                    (quanta % SECOND) as u32
                } else {
                    l.residual
                });
            }
            let mut requests = (0..1 + random.below(4))
                .map(|id| {
                    loop {
                        let inputs = (0..5)
                            .map(|_| (random.below(5) as i64 - 2).max(0))
                            .collect::<Vec<_>>();
                        if inputs.iter().any(|u| *u > 0) {
                            break (demand(id + 1, random.below(3) as u16, &inputs), inputs);
                        }
                    }
                })
                .collect::<Vec<_>>();
            let submitted = requests.iter().map(|r| r.0.clone()).collect::<Vec<_>>();
            requests.sort_by_key(|r| (r.0.priority, r.0.id));
            let ordered = requests.iter().map(|r| r.0.clone()).collect::<Vec<_>>();

            let saved = serde_json::to_vec(&net).unwrap();
            let mut after = net.clone();
            let r = after.step(elapsed, &submitted).unwrap();
            let mut restored: Network = serde_json::from_slice(&saved).unwrap();
            assert_eq!(
                restored.step(elapsed, &ordered).unwrap(),
                r,
                "restore or order"
            );
            assert_eq!(restored, after);
            let end = audit(&net, &after, &ends, &start, &ordered, &r);
            let actual = after.links.values().map(|l| l.residual).collect::<Vec<_>>();
            assert_eq!(actual, residuals, "case {case} interval {interval}");

            let mut current = start.clone();
            for k in 0..ordered.len() {
                let mut prefix = net.clone();
                let r = prefix.step(elapsed, &ordered[..=k]).unwrap();
                let next = audit(&net, &prefix, &ends, &start, &ordered[..=k], &r);
                let reachable = enumerate(&ends, &current, &requests[k].1);
                let served = r.served.contains(&ordered[k].id);
                assert_eq!(served, !reachable.is_empty(), "seed {SEED:#x} case {case}");
                assert!(!served || reachable.contains(&next));
                assert!(served || next == current);
                shapes.disabled += u64::from(net.links.values().any(|l| !l.enabled));
                let mut alone = Allocation::default();
                (if served {
                    &mut alone.served
                } else {
                    &mut alone.denied
                })
                .push(ordered[k].id);
                for p in 0..5 {
                    alone
                        .debited
                        .insert(port_id(p), (current.units[p] - next.units[p]) as u64);
                }
                for i in 0..ends.len() {
                    alone
                        .through
                        .insert(link_id(i), (current.caps[i] - next.caps[i]) as u64);
                }
                shapes.record(&ends, &current, &ordered[k], &alone);
                current = next;
            }
            assert_eq!(current, end, "prefixes disagree with the full step");
            net = after;
        }
    }
    println!("seed {SEED:#x} networks {CASES} parallel links {parallel} {shapes:?}");
    for covered in [
        parallel,
        shapes.served,
        shapes.denied,
        shapes.isolated,
        shapes.cyclic,
        shapes.disabled,
        shapes.multi_input,
        shapes.split_supply,
        shapes.relayed,
    ] {
        assert!(covered > 0, "{shapes:?}");
    }
}

/// Splitting an interval yields the same cumulative throughput as elapsed enabled time,
/// including across saved cuts and disabled spans.
#[test]
fn fractional_rates_partition_and_restore() {
    const RATES: [u64; 9] = [1, 2, 3, 7, 60, 333_333, 999_999, 1_000_001, 2_500_003];
    const CUTS: [&[u64]; 6] = [
        &[3_000_000],
        &[1_500_000, 1_500_000],
        &[999_999, 1, 1, 999_999, 1_000_000],
        &[333_333, 333_333, 333_334, 700_001, 299_999, 1_000_000],
        &[1, 2, 4, 8, 16, 32, 2_999_937],
        &[16_667; 180],
    ];
    let (mut intervals, mut moved_total) = (0u64, 0u128);
    for rate in RATES {
        for cuts in CUTS {
            for skip in [None, Some(cuts.len() / 2)] {
                let stock = 10_000_000i64;
                let mut net = network(&[stock, 0], |_| "mJ");
                net.links.insert(link_id(0), link((0, 1), rate, true, 0));
                let (mut enabled_us, mut moved) = (0u128, 0u128);
                for (n, &us) in cuts.iter().enumerate() {
                    let on = skip != Some(n);
                    net.links.get_mut(&link_id(0)).unwrap().enabled = on;
                    enabled_us += if on { us as u128 } else { 0 };
                    let due = enabled_us * rate as u128 / SECOND as u128 - moved;
                    let bytes = serde_json::to_vec(&net).unwrap();
                    let mut above: Network = serde_json::from_slice(&bytes).unwrap();
                    let r = above
                        .step(us, &[demand(1, 0, &[0, due as i64 + 1])])
                        .unwrap();
                    assert!(
                        r.served.is_empty(),
                        "rate {rate} cut {n} exceeded elapsed time"
                    );
                    if due > 0 {
                        let exact = [demand(1, 0, &[0, due as i64])];
                        let mut restored: Network = serde_json::from_slice(&bytes).unwrap();
                        let r = net.step(us, &exact).unwrap();
                        assert_eq!(r.served, [Id(1)], "rate {rate} cut {n} lost throughput");
                        assert_eq!(restored.step(us, &exact).unwrap(), r);
                        assert_eq!(restored, net);
                    } else {
                        net.step(us, &[]).unwrap();
                    }
                    moved += due;
                    assert_eq!(net.ports[&port_id(0)].units as u128, stock as u128 - moved);
                    let residual = enabled_us * rate as u128 % SECOND as u128;
                    assert_eq!(net.links[&link_id(0)].residual as u128, residual);
                    intervals += 1;
                }
                assert_eq!(moved, enabled_us * rate as u128 / SECOND as u128);
                moved_total += moved;
            }
        }
    }
    println!("partition intervals {intervals} units {moved_total}");
}

/// A bad request after a servable one must not leave a partial posting.
#[test]
fn late_rejection_is_atomic() {
    let mut net = network(&[3, 0], |_| "mJ");
    net.links.insert(link_id(0), link((0, 1), 3, true, 250_000));
    let before = net.clone();
    let good = demand(1, 0, &[0, 1]);
    let mut zero = demand(2, 1, &[0, 1]);
    zero.inputs.insert(port_id(1), 0);
    for bad in [
        demand(1, 1, &[1, 0]),
        demand(2, 1, &[]),
        demand(2, 1, &[0, 0, 1]),
        zero,
    ] {
        assert!(net.step(SECOND, &[good.clone(), bad]).is_err());
        assert_eq!(net, before);
    }
    net.links
        .insert(link_id(1), link((1, 0), u64::MAX, true, 0));
    let before = net.clone();
    assert!(net.step(2 * SECOND, std::slice::from_ref(&good)).is_err());
    assert_eq!(net, before);
    net.links.remove(&link_id(1));
    assert_eq!(net.step(SECOND, &[good]).unwrap().served, [Id(1)]);
}

/// Smallest routing limitation found by the sequence test. Requests are admitted one at a
/// time, so a route already taken is not revised to make room for a later request. This
/// records current behavior. A joint allocator would be a deliberate policy change.
#[test]
fn earlier_routes_are_not_revised() {
    let ends = [(0, 2), (1, 2)];
    let mut net = network(&[1, 1, 0], |_| "mJ");
    for (i, &e) in ends.iter().enumerate() {
        net.links.insert(link_id(i), link(e, 1, true, 0));
    }
    let first = demand(1, 0, &[0, 0, 1]);
    let mut alone = net.clone();
    alone.step(SECOND, std::slice::from_ref(&first)).unwrap();
    let drained = usize::from(alone.ports[&port_id(0)].units == 1);
    let mut wanted = [0; 3];
    wanted[drained] = 1;

    let r = net.step(SECOND, &[first, demand(2, 1, &wanted)]).unwrap();
    assert_eq!((r.served, r.denied), (vec![Id(1)], vec![Id(2)]));
    let start = State {
        units: vec![1, 1, 0],
        caps: vec![1, 1],
    };
    let both = enumerate(&ends, &start, &[0, 0, 1])
        .iter()
        .any(|s| !enumerate(&ends, s, &wanted).is_empty());
    assert!(both, "another route serves both requests");
}
