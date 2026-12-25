//! Directed lossless networks. Each step allocates complete requests in (priority, ID)
//! order against one snapshot. A multi-port consumer either receives all inputs or none.
//! Per-edge sub-quantum capacity carries over. Unused whole throughput does not.
use gravity_runtime::Id;
use petgraph::{Graph, algo::dinics};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Port {
    pub dimension: String,
    pub capacity: u64,
    pub units: u64,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Link {
    pub from: Id,
    pub to: Id,
    pub per_sec: u64,
    pub enabled: bool,
    pub residual: u32,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub struct Network {
    pub ports: BTreeMap<Id, Port>,
    pub links: BTreeMap<Id, Link>,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Demand {
    pub id: Id,
    pub priority: u16,
    pub inputs: BTreeMap<Id, u64>,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq, Default)]
pub struct Allocation {
    pub served: Vec<Id>,
    pub denied: Vec<Id>,
    pub debited: BTreeMap<Id, u64>,
    pub through: BTreeMap<Id, u64>,
}
impl Network {
    pub fn step(&mut self, elapsed_us: u64, requests: &[Demand]) -> Result<Allocation, String> {
        if !(1..=3_600_000_000).contains(&elapsed_us)
            || self.ports.len() > 256
            || self.links.len() > 1024
            || requests.len() > 256
        {
            return Err("network or interval limit".into());
        }
        for (id, p) in &self.ports {
            if p.dimension.is_empty() || p.dimension.len() > 48 || p.units > p.capacity {
                return Err(format!("port {} dimension or capacity", id.0));
            }
        }
        let mut next = self.clone();
        let mut available = BTreeMap::new();
        for (id, l) in &mut next.links {
            let from = self.ports.get(&l.from).ok_or("missing upstream port")?;
            let to = self.ports.get(&l.to).ok_or("missing downstream port")?;
            if l.residual >= 1_000_000 || from.dimension != to.dimension || l.from == l.to {
                return Err(format!("link {} dimension, endpoints or residual", id.0));
            }
            if l.enabled {
                let capacity = l.per_sec as u128 * elapsed_us as u128 + l.residual as u128;
                l.residual = (capacity % 1_000_000) as u32;
                available.insert(
                    *id,
                    u64::try_from(capacity / 1_000_000).map_err(|_| "rate overflow")?,
                );
            }
        }
        let mut ordered = requests.iter().collect::<Vec<_>>();
        ordered.sort_by_key(|d| (d.priority, d.id));
        let mut seen = BTreeSet::new();
        let mut result = Allocation::default();
        for d in ordered {
            if !seen.insert(d.id) || d.inputs.is_empty() || d.inputs.len() > 32 {
                return Err("invalid or duplicate demand".into());
            }
            let mut g = Graph::<(), u64>::new();
            let source = g.add_node(());
            let sink = g.add_node(());
            let mut nodes = BTreeMap::new();
            let mut supplies = vec![];
            for (&id, p) in &next.ports {
                let node = g.add_node(());
                nodes.insert(id, node);
                if p.units > 0 {
                    supplies.push((id, g.add_edge(source, node, p.units)))
                }
            }
            let mut links = vec![];
            for (&id, &capacity) in &available {
                let l = &next.links[&id];
                links.push((id, g.add_edge(nodes[&l.from], nodes[&l.to], capacity)));
            }
            let mut required = 0u64;
            for (id, &units) in &d.inputs {
                if units == 0 {
                    return Err("zero demand".into());
                }
                required = required.checked_add(units).ok_or("demand overflow")?;
                g.add_edge(*nodes.get(id).ok_or("unknown request port")?, sink, units);
            }
            let (obtained, flows) = dinics(&g, source, sink);
            if obtained != required {
                result.denied.push(d.id);
                continue;
            }
            for (id, edge) in supplies {
                let used = flows[edge.index()];
                next.ports.get_mut(&id).unwrap().units -= used;
                *result.debited.entry(id).or_default() += used;
            }
            for (id, edge) in links {
                let used = flows[edge.index()];
                *available.get_mut(&id).unwrap() -= used;
                *result.through.entry(id).or_default() += used;
            }
            result.served.push(d.id);
        }
        *self = next;
        Ok(result)
    }
}
pub fn example() -> Network {
    let mut n = Network::default();
    for (id, dimension, units) in [(1, "mJ", 20), (2, "mJ", 0), (3, "mg", 20), (4, "mg", 0)] {
        n.ports.insert(
            Id(id),
            Port {
                dimension: dimension.into(),
                capacity: units,
                units,
            },
        );
    }
    for (src, dst) in [(1, 2), (3, 4)] {
        n.links.insert(
            Id(src),
            Link {
                from: Id(src),
                to: Id(dst),
                per_sec: 7,
                residual: 0,
                enabled: true,
            },
        );
    }
    n
}
#[cfg(test)]
mod tests {
    use super::*;
    fn request(id: u64) -> Demand {
        Demand {
            id: Id(id),
            priority: 1,
            inputs: BTreeMap::from([(Id(2), 3), (Id(4), 2)]),
        }
    }
    #[test]
    fn bottleneck_and_independent_dimensions() {
        let mut net = example();
        let mut reordered = net.clone();
        let a = net
            .step(1_000_000, &[request(2), request(1), request(3)])
            .unwrap();
        assert_eq!(
            a,
            reordered
                .step(1_000_000, &[request(3), request(2), request(1)])
                .unwrap()
        );
        assert_eq!(a.served, [Id(1), Id(2)]);
        assert_eq!(a.denied, [Id(3)]);
        assert_eq!(net.ports[&Id(1)].units, 14);
        assert_eq!(net.ports[&Id(3)].units, 16);
        net.links.get_mut(&Id(3)).unwrap().enabled = false;
        let b = net.step(1_000_000, &[request(4)]).unwrap();
        assert_eq!(b.denied, [Id(4)]);
        assert_eq!(net.ports[&Id(1)].units, 14);
        net.links.get_mut(&Id(3)).unwrap().enabled = true;
        assert_eq!(net.step(1_000_000, &[request(5)]).unwrap().served, [Id(5)]);
    }
    #[test]
    fn residuals_restart_and_atomic_errors() {
        let mut n = example();
        n.step(400000, &[]).unwrap();
        assert_eq!(n.links[&Id(1)].residual, 800000);
        let mut copy: Network = serde_json::from_slice(&serde_json::to_vec(&n).unwrap()).unwrap();
        assert_eq!(
            n.step(400000, &[request(1)]),
            copy.step(400000, &[request(1)])
        );
        assert_eq!(copy.links[&Id(1)].residual, 600000);
        assert_eq!(copy.ports[&Id(1)].units, 17);
        assert!(copy.step(400000, &[request(2), request(2)]).is_err());
        assert_eq!(n, copy);
        copy.links.get_mut(&Id(3)).unwrap().to = Id(2);
        assert!(copy.step(1, &[]).is_err());
    }
}
