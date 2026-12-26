//! Roads cut into the land, and banked up where the land drops away.
//!
//! A road is a list of straight pieces with a deck height at both ends. The
//! deck is level from side to side. Beside it the land keeps its own shape
//! wherever that lies between a cutting and a bank of a fixed slope, so a road
//! moves no more ground than it needs.
use super::{Chart, fade};
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, sync::Arc};

/// Rise of the sides of a cutting or bank per metre away from the deck.
const BATTER: f64 = 0.75;
/// No road moves ground further than this from its deck.
const REACH_M: f64 = 64.;
const CELL_M: f64 = 128.;
/// Half the width of the widest road that a definition may have.
const WIDEST_M: f64 = 100.;
/// Out to here traffic keeps to the height of its own road. Further out the
/// heights of two roads that meet flow into each other over a growing width.
const LANE_M: f64 = 6.;
const MERGE_M: f64 = 2.;

/// Ends are east, south and deck height in the tangent chart of the network.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Road {
    pub from: [f64; 3],
    pub to: [f64; 3],
    /// Half the width of the level deck at either end.
    pub half_m: [f64; 2],
}

/// Roads apply after every grade and leave the level part of a grade alone.
/// `id` is what a query reports as the site of a deck.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Network {
    pub id: u32,
    pub direction: [f64; 3],
    pub roads: Vec<Road>,
}

/// A network with an index, so that a query sees only the roads around it.
#[derive(Clone)]
pub(super) struct Roadway {
    chart: Chart,
    roads: Arc<[Road]>,
    cells: Arc<HashMap<[i32; 2], Vec<u32>>>,
}

pub(super) struct Deck {
    pub height_m: f64,
    /// 1 on the deck, falling to 0 beside it.
    pub share: f64,
    pub level: bool,
}

impl Roadway {
    pub fn new(network: &Network, radius_m: f64, relief_m: f64) -> Result<Self, String> {
        let chart = Chart::new(network.direction.into(), radius_m)?;
        let edge = radius_m * 0.25;
        if network.id == 0 || network.roads.len() > 1 << 15 {
            return Err("invalid road network".into());
        }
        // Beside a road, any other up to twice as far away counts in `build`.
        let broad = network
            .roads
            .iter()
            .flat_map(|r| r.half_m)
            .fold(0., f64::max)
            .min(WIDEST_M);
        let mut cells = HashMap::<_, Vec<u32>>::new();
        for (k, r) in network.roads.iter().enumerate() {
            let ends = [r.from, r.to];
            if ends.iter().any(|p| {
                !(-edge..=edge).contains(&p[0])
                    || !(-edge..=edge).contains(&p[1])
                    || !(0. ..=relief_m).contains(&p[2])
            }) || !r.half_m.iter().all(|h| (1. ..=WIDEST_M).contains(h))
                || (r.to[0] - r.from[0]).hypot(r.to[1] - r.from[1]) > 2000.
            {
                return Err("invalid road".into());
            }
            let wide = 2. * (broad + REACH_M);
            let span = |a: usize| {
                let low = ((r.from[a].min(r.to[a]) - wide) / CELL_M).floor() as i32;
                let high = ((r.from[a].max(r.to[a]) + wide) / CELL_M).floor() as i32;
                low..=high
            };
            for j in span(1) {
                for i in span(0) {
                    cells.entry([i, j]).or_default().push(k as u32);
                }
            }
        }
        Ok(Self {
            chart,
            roads: network.roads.as_slice().into(),
            cells: Arc::new(cells),
        })
    }

    /// The land at a place after the roads around it are built.
    pub fn build(&self, n: gravity_spatial::Vec3, height_m: f64) -> Option<Deck> {
        let [x, z] = self.chart.offset(n)?;
        let key = [x, z].map(|v| (v / CELL_M).floor() as i32);
        // Distance from the middle of the closest road, and from its deck.
        let (mut close, mut near) = (f64::INFINITY, REACH_M);
        let around = self.cells.get(&key)?.iter().map(|&k| {
            let Road { from, to, half_m } = self.roads[k as usize];
            let (dx, dz) = (to[0] - from[0], to[1] - from[1]);
            let (u, v) = (x - from[0], z - from[1]);
            let t = ((u * dx + v * dz) / (dx * dx + dz * dz).max(1e-9)).clamp(0., 1.);
            let away = (u - t * dx).hypot(v - t * dz);
            let gap = (away - half_m[0] - t * (half_m[1] - half_m[0])).max(0.);
            (away, gap, from[2] + t * (to[2] - from[2]))
        });
        for (away, gap, _) in around.clone() {
            close = close.min(away);
            near = near.min(gap);
        }
        if near >= REACH_M {
            return None;
        }
        // Where roads meet, the closest decides, without a step between.
        let (mut sum, mut total) = (0., 0.);
        for (away, _, height) in around {
            let w = 1. - fade((away - close) / (MERGE_M + (close - LANE_M).max(0.)));
            sum += w * height;
            total += w;
        }
        let deck = sum / total;
        // The side grows without limit towards the edge of the reach, so even
        // a cliff meets the untouched land without a step.
        let side = BATTER * near / (1. - (near / REACH_M).powi(2));
        Some(Deck {
            height_m: height_m.clamp(deck - side, deck + side),
            share: 1. - fade(near / 12.),
            level: near <= 0.,
        })
    }
}
