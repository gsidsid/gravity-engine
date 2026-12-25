//! Bounded routing over an authorized cut. Coordinates can be traded. A chart
//! contains no generator inputs, unseen nodes, live traffic, or destination grants.
use crate::Address;
use gravity_runtime::Id;
use petgraph::{algo::astar, graph::UnGraph};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Fix {
    pub address: Address,
    #[serde(with = "gravity_runtime::instant")]
    pub sampled_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub expires_us: i64,
}
impl Fix {
    pub fn valid(&self, at: i64) -> bool {
        self.address.valid() && (self.sampled_us..self.expires_us).contains(&at)
    }
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Chart {
    observer: Id,
    fixes: BTreeMap<Id, Fix>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Trade {
    pub seller: Id,
    pub buyer: Id,
    pub from: Id,
    pub to: Id,
    pub until_us: i64,
}
/// A reference drive profile. Distances are rounded up to lattice units.
/// Energy and time are planning estimates, not reservations.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Reach {
    pub limit: u32,
    pub spool_us: u32,
    pub per_unit_us: u32,
    pub per_leg_mj: u32,
    pub per_kg_unit_mj: u32,
    pub wet_kg: u32,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Minimize {
    Time,
    Energy,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Route {
    pub stops: Vec<Id>,
    #[serde(with = "gravity_runtime::instant")]
    pub arrival_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub recheck_us: i64,
    pub charge_mj: u64,
}
impl Chart {
    pub fn new(observer: Id) -> Self {
        Self {
            observer,
            fixes: BTreeMap::new(),
        }
    }
    pub fn fix(&self, handle: Id, now: i64) -> Option<Fix> {
        self.fixes.get(&handle).copied().filter(|f| f.valid(now))
    }
    pub fn record(&mut self, handle: Id, fix: Fix, now: i64) -> Result<(), String> {
        if !fix.valid(now)
            || (self.fixes.len() >= 256 && !self.fixes.contains_key(&handle))
            || self.fixes.iter().any(|(&k, f)| {
                if k == handle {
                    f.address != fix.address || f.sampled_us > fix.sampled_us
                } else {
                    f.address == fix.address
                }
            })
        {
            return Err("invalid, duplicate or stale fix".into());
        }
        self.fixes.insert(handle, fix);
        Ok(())
    }
    /// Trade is a trusted policy decision. The recipient cannot learn the
    /// seller's handle, neighbors, or unseen definition from this copy.
    pub fn transfer(&self, recipient: &mut Self, trade: Trade, now: i64) -> Result<(), String> {
        if self.observer != trade.seller
            || recipient.observer != trade.buyer
            || now >= trade.until_us
        {
            return Err("unavailable fix".into());
        }
        let mut fix = self.fix(trade.from, now).ok_or("unavailable fix")?;
        fix.expires_us = trade.until_us.min(fix.expires_us);
        recipient.record(trade.to, fix, now)
    }
    /// Search the permitted graph only. The pair count is reserved before graph
    /// construction so exhaustion cannot turn a partial route into a final answer.
    pub fn route(
        &self,
        from: Id,
        to: Id,
        now: i64,
        reach: Reach,
        minimize: Minimize,
        pair_budget: usize,
    ) -> Result<Route, String> {
        if self.fixes.len() > 256
            || !(1..=1_000_000).contains(&reach.limit)
            || reach.spool_us == 0
            || reach.per_unit_us == 0
            || reach.per_kg_unit_mj == 0
            || reach.wet_kg == 0
            || self.fix(from, now).is_none()
            || self.fix(to, now).is_none()
        {
            return Err("unavailable route".into());
        }
        let visible: Vec<_> = self.fixes.iter().filter(|(_, f)| f.valid(now)).collect();
        if visible.len() * (visible.len() - 1) / 2 > pair_budget {
            return Err("chart search budget".into());
        }
        let mut graph = UnGraph::new_undirected();
        let nodes: BTreeMap<_, _> = visible
            .iter()
            .map(|(h, f)| (**h, graph.add_node((**h, **f))))
            .collect();
        for (i, &(&a, fa)) in visible.iter().enumerate() {
            for &(&b, fb) in &visible[i + 1..] {
                let square: u64 = fa
                    .address
                    .0
                    .into_iter()
                    .zip(fb.address.0)
                    .map(|(x, y)| u64::from(x.abs_diff(y)).pow(2))
                    .sum();
                let root = square.isqrt();
                let units = root + u64::from(root * root != square);
                if units == 0 || units > u64::from(reach.limit) {
                    continue;
                }
                let us = reach.spool_us as u128 + u128::from(reach.per_unit_us) * u128::from(units);
                let mj = reach.per_leg_mj as u128
                    + u128::from(reach.per_kg_unit_mj)
                        * u128::from(units)
                        * u128::from(reach.wet_kg);
                graph.add_edge(nodes[&a], nodes[&b], (us, mj));
            }
        }
        let target = nodes[&to];
        let (_, path) = astar(
            &graph,
            nodes[&from],
            |n| n == target,
            |e| match minimize {
                Minimize::Time => e.weight().0,
                Minimize::Energy => e.weight().1,
            },
            |_| 0u128,
        )
        .ok_or("unavailable route")?;
        let mut charge = 0u128;
        let mut elapsed = 0u128;
        for edge in path.windows(2) {
            let (us, mj) = graph[graph.find_edge(edge[0], edge[1]).ok_or("missing route")?];
            elapsed += us;
            charge += mj;
        }
        Ok(Route {
            stops: path.iter().map(|&n| graph[n].0).collect(),
            arrival_us: (i128::from(now) + elapsed as i128)
                .try_into()
                .map_err(|_| "arrival overflow")?,
            recheck_us: path
                .iter()
                .map(|&n| graph[n].1.expires_us)
                .min()
                .ok_or("empty route")?,
            charge_mj: charge.try_into().map_err(|_| "route energy overflow")?,
        })
    }
}
