//! Purchase the trunk streets first. On either bank, rows of frontages
//! share a set of cross streets from two to five blocks deep. The next
//! settlement can realign at a square without turning every lot in place.
use super::{Block, Grid, Reach, Rect, Stream, Survey, ramp, refine};

#[derive(Clone, Copy)]
struct Row {
    offset: f64,
    depth: f64,
    group: u32,
    side: usize,
    reach: usize,
    // The right of way comes first, then the urban basin, then the small
    // towns on the fringes. Partial phases still produce a usable city.
    rank: f64,
}

fn rows(plans: &[Reach]) -> Vec<Row> {
    let mut result = Vec::new();
    for (i, plan) in plans.iter().enumerate() {
        let remote = ramp(15000., 35000., plan.distance);
        let trunk_depth = 142. - remote * 28.;
        result.push(Row {
            offset: 0.,
            depth: trunk_depth,
            group: 0,
            side: 0,
            reach: i,
            rank: plan.route as f64 * 1400. + plan.distance * 0.1,
        });
        for side in 0..2 {
            let mut stream = Stream(plan.seed ^ (side as u32 + 1).wrapping_mul(0x72695f8d));
            let mut group = 0_u32;
            let mut left = 2;
            let mut edge = trunk_depth;
            let [a, b] = plan.limits[side];
            while edge + 196. < a.max(b) {
                if left == 0 {
                    group += 1;
                    left = 2 + stream.word() % 4;
                }
                left -= 1;
                let depth = [111., 148., 129., 156., 132., 172., 103.][stream.word() as usize % 7];
                let depth = (depth - remote * 18.).round().max(89.);
                let gap = if left == 0 {
                    stream.range(23., 48.)
                } else {
                    stream.range(11., 19.)
                };
                let dist = edge + gap + depth;
                let offset = if side == 0 { -dist } else { dist };
                let q = plan.road.shift(0., offset);
                let owner = if group == 0 {
                    0
                } else {
                    group * 2 + side as u32
                };
                result.push(Row {
                    offset,
                    depth,
                    group: owner,
                    side,
                    reach: i,
                    rank: 22000. + q.x.hypot(q.z) * 0.25 + dist * 4.6 + plan.route as f64 * 420.,
                });
                edge = dist + depth;
            }
        }
    }
    result.sort_by(|a, b| a.rank.total_cmp(&b.rank));
    result
}

// Facades all face local +Z. A cross-street needs matching x on
// neighbouring rows, including after a gradual change of bearing.
fn boundaries(plan: Reach, group: u32) -> Vec<(f64, f64)> {
    let mut stream = Stream(plan.seed ^ group.wrapping_mul(0xabc65c4f));
    let mut list = Vec::new();
    let mut x = -plan.road.u;
    let pitch = [391., 456., 479., 518., 469., 413., 501.][stream.word() as usize % 7];
    // A shipyard can require a 608 m street including both returns.
    // Hold a single deep corner along the same grid as the smaller
    // lots, instead of lengthening every plot in the district.
    let freight = (plan.seed ^ group) as usize % 7;
    let mut start = 16.;
    while x + 240. < plan.road.u {
        let mut run = if list.len() % 7 == freight {
            stream.range(644., 686.)
        } else {
            (stream.range(0.88, 1.115) * pitch).clamp(342., 546.)
        };
        // Give the last pair equal room to finish the street. Never
        // introduce a sliver just to hit the next control station.
        let tail = plan.road.u - (x + run);
        if tail < 238. {
            if plan.road.u - x > 670. {
                run = 0.5 * (plan.road.u - x)
            } else {
                run = plan.road.u - x
            }
        }
        let end = if run + x >= plan.road.u - 1. {
            16.
        } else if list.len() % 4 == 3 {
            19.
        } else {
            8.
        };
        let u = ((run - start - end) * 0.5).min(334.).floor();
        if u >= 100. {
            list.push((x + (run + start - end) * 0.5, u));
        }
        x += run;
        start = end;
    }
    list
}

impl Row {
    // Read the same candidate runs for the terrain pass and the sale. Keep
    // rejected plots in the iterator so they still consume their seed.
    fn plots(self, plan: Reach) -> impl Iterator<Item = (Rect, f64, f64)> {
        let road = plan.road;
        let [start, end] = plan.limits[self.side];
        boundaries(plan, self.group)
            .into_iter()
            .map(move |(dx, u)| {
                let t = (dx / road.u + 1.) * 0.5;
                let allowance = start * (1. - t) + end * t;
                let q = Rect {
                    u,
                    v: self.depth,
                    ..road.shift(dx, self.offset)
                };
                (q, q.x.hypot(q.z), self.offset.abs() / allowance)
            })
    }
}

fn candidate(q: Rect, radial: f64, edge: f64, grid: &Grid, street: &Grid) -> Option<Rect> {
    if radial > 112000. || edge > 1.001 {
        None
    } else {
        refine(q, grid, street, radial)
    }
}

pub(super) fn purchase(
    plans: &[Reach],
    survey: &mut Survey,
    grid: &mut Grid,
    street: &Grid,
) -> Result<Vec<Block>, String> {
    let mut blocks = Vec::new();
    let mut chain: Vec<Block> = vec![];
    // A port can span the continent without taking a fixed amount of
    // memory per square kilometre. This is also the largest signed survey
    // sent over the flight worker's compact address channel.
    const CAP: usize = 60_000;
    let open = |chain: &mut Vec<Block>, blocks: &mut Vec<Block>, grid: &mut Grid| {
        if chain.len() >= 2 || chain.first().is_some_and(|b| b.reach < 29_000.) {
            for b in chain.iter() {
                grid.add(b.fit.lot, 1.);
            }
            blocks.append(chain);
        } else {
            chain.clear()
        }
    };
    let rows = rows(plans);
    // A rank can jump a hundred kilometres between two successive rows.
    // Survey adjacent valleys together before committing any of them.
    // The occupied boundary may still move as the sale advances. A new
    // corner uses the same precise survey on demand.
    survey.prefetch(rows.iter().flat_map(|row| {
        row.plots(plans[row.reach])
            .filter_map(|(q, radial, edge)| candidate(q, radial, edge, grid, street))
            .flat_map(|q| {
                [
                    [q.x, q.z],
                    q.point(-q.u, -q.v),
                    q.point(-q.u, q.v),
                    q.point(q.u, -q.v),
                    q.point(q.u, q.v),
                ]
            })
    }))?;
    for row in rows {
        if blocks.len() >= CAP {
            break;
        }
        let plan = plans[row.reach];
        let bank = plan.seed ^ row.group.wrapping_mul(0x3fbe6ac7);
        let mut dice =
            Stream(bank ^ (row.offset.round() as i32 as u32).wrapping_mul(0x2b58651d));
        let broad = row.group == 0;
        for (i, (q, radial, edge)) in row.plots(plan).enumerate() {
            // Shared by the two banks and their back streets up to the
            // next wide crossing. Rejections never shift the next market.
            let district = bank ^ (i as u32 / 4).wrapping_mul(0x9e37_79b9);
            let seed = dice.word();
            let remote = ramp(15000., 35000., radial);
            let acquire = |survey: &mut Survey| -> Result<Option<_>, String> {
                let Some(q) = candidate(q, radial, edge, grid, street) else {
                    return Ok(None);
                };
                let Some(fit) = survey.bench(q, radial)? else {
                    return Ok(None);
                };
                let exposed = ramp(620., 1650., fit.level);
                if remote * (edge * 0.46 + exposed * 0.88) > 0.77 {
                    return Ok(None);
                }
                Ok(Some(Block {
                    fit,
                    seed,
                    district,
                    reach: radial,
                    front: broad,
                }))
            };
            if let Some(block) = acquire(survey)? {
                chain.push(block)
            } else {
                open(&mut chain, &mut blocks, grid);
            }
        }
        open(&mut chain, &mut blocks, grid);
    }
    Ok(blocks)
}
