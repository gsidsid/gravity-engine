//! Finds places to land for each kind of flight, the best first.
//!   cargo run --release -p gravity-environment --example globe_sites -- [TRIES] [SHOWN] [NAME]
//! Run it when the land or the climate of the globe has moved, look at some of the
//! places, and put them in `sites` of apps/web/src/sandbox/simulation/worlds.ts and
//! in worlds/home.json.
use gravity_environment::column::{Column, Layer};
use gravity_environment::planet::{Memo, Region, SEA_M, Surface, terra};
use gravity_spatial::Vec3;
use std::collections::BTreeMap;

struct Want {
    name: &'static str,
    regions: &'static [Region],
    /// Highest ground within 17 km that is still welcome, and how much each metre of it adds.
    peak_m: f64,
    likes: f64,
    /// Shares of the ground around that must be sea.
    sea: [f64; 2],
    /// Smallest share of the ground around that is of the kind.
    least: f64,
    /// Most that the ground may rise and fall within 1.5 km.
    rough_m: f64,
    /// Ports stand at one height on nearly level ground.
    port: bool,
}

fn wants() -> Vec<Want> {
    use Region::*;
    let wild = |name, regions| Want {
        name,
        regions,
        peak_m: 1200.,
        likes: 0.,
        sea: [0., 0.05],
        least: 0.45,
        rough_m: 260.,
        port: false,
    };
    let port = |name, regions| Want {
        peak_m: 2200.,
        likes: 0.04,
        port: true,
        ..wild(name, regions)
    };
    vec![
        Want {
            peak_m: 2600.,
            likes: 0.06,
            rough_m: 330.,
            ..wild(
                "alpine",
                &[
                    AlpineMeadow,
                    Rock,
                    Scree,
                    BorealForest,
                    BroadleafForest,
                    ForestSteppe,
                ],
            )
        },
        wild(
            "forest",
            &[
                BroadleafForest,
                BorealForest,
                TropicalForest,
                ConiferRainforest,
                DryWoodland,
            ],
        ),
        wild("meadow", &[Prairie, ForestSteppe, Savanna, Steppe]),
        Want {
            sea: [0.15, 0.5],
            ..wild(
                "marsh",
                &[
                    Swamp,
                    Bog,
                    WetTundra,
                    BroadleafForest,
                    TropicalForest,
                    Prairie,
                    ForestSteppe,
                ],
            )
        },
        wild("dune", &[SandSea]),
        wild(
            "dune: other deserts",
            &[ClayPan, StonyDesert, ColdDesert, SemiDesert],
        ),
        Want {
            least: 0.12,
            rough_m: 450.,
            peak_m: 2000.,
            ..wild("badlands", &[RedBeds])
        },
        wild("badlands: lava", &[LavaField, AshField]),
        wild("ice", &[Glacier, SnowField]),
        wild("ice: bare", &[DryTundra, WetTundra, PolarDesert]),
        port(
            "port alpine",
            &[BroadleafForest, Prairie, ForestSteppe, BorealForest],
        ),
        port(
            "port ice",
            &[SnowField, Glacier, WetTundra, DryTundra, Rock],
        ),
        port("port badlands", &[RedBeds, StonyDesert]),
    ]
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let number = |k: usize, usual| args.get(k).map_or(usual, |a| a.parse().unwrap());
    let (tries, shown): (usize, usize) = (number(0, 12_000), number(1, 8));
    let layer = |height_m, density_kg_m3| Layer {
        height_m,
        density_kg_m3,
        temperature_k: 288.,
        sound_m_s: 340.,
        wind_m_s: Vec3::zeros(),
    };
    let air = Column {
        layers: vec![layer(0., 1.22), layer(120_000., 0.)],
    };
    let planet = terra(2026, air).unwrap().build().unwrap();
    let mut wants = wants();
    wants.retain(|w| args.get(2).is_none_or(|a| w.name.contains(a.as_str())));
    let work = std::thread::available_parallelism().map_or(1, |n| n.get());
    let look = |i: usize, memo: &mut Memo| -> Option<Vec<(usize, f64, Vec3, String)>> {
        let z = 1. - 2. * (i as f64 + 0.5) / tries as f64;
        let a = i as f64 * 2.399_963_229_728_653;
        let r = (1. - z * z).sqrt();
        let up = Vec3::new(r * a.cos(), r * a.sin(), z);
        if planet.plain_m(up) < 5. {
            return None;
        }
        let radius = planet.definition().radius_m;
        let east = Vec3::z().cross(&up).normalize();
        let north = up.cross(&east);
        let mut ring = |away: f64, count: u32| -> Vec<Surface> {
            (0..count)
                .map(|k| {
                    let a = std::f64::consts::TAU * f64::from(k) / f64::from(count);
                    let at = up * radius + (east * a.cos() + north * a.sin()) * away;
                    planet.view(at.normalize(), 60., memo).unwrap()
                })
                .collect()
        };
        let near = [ring(0., 1), ring(500., 6), ring(1500., 8)].concat();
        let heights = |all: &[Surface]| {
            all.iter().fold([1e9, -1e9], |[a, b], s| {
                [s.height_m.min(a), s.height_m.max(b)]
            })
        };
        let [low, high] = heights(&near);
        if near[0].height_m < SEA_M + 1.5 || high - low > 450. {
            return None;
        }
        let wide = [ring(3200., 10), ring(6000., 12)].concat();
        let far = [ring(11_000., 12), ring(17_000., 16)].concat();
        let peak = heights(&wide)[1].max(heights(&far)[1]);
        let near_wide = [&near[..], &wide[..]].concat();
        let sea =
            near_wide.iter().filter(|s| s.height_m < SEA_M).count() as f64 / near_wide.len() as f64;
        let mut names = BTreeMap::<Region, usize>::new();
        for s in &near_wide {
            *names.entry(s.region(Some(SEA_M))).or_default() += 1;
        }
        let share = |set: &[Region]| {
            names
                .iter()
                .filter(|(r, _)| set.contains(r))
                .map(|(_, n)| n)
                .sum::<usize>() as f64
                / near_wide.len() as f64
        };
        let mut found = vec![];
        for (k, w) in wants.iter().enumerate() {
            if !(w.sea[0]..=w.sea[1]).contains(&sea) || peak > w.peak_m {
                continue;
            }
            let mut level = high - low;
            if level > w.rough_m {
                continue;
            }
            if w.port {
                level = 1.5 * (high - low) + 1.5 * (0.5 * (low + high) - 180.).abs();
                if level > 220. || heights(&wide)[1] > 800. {
                    continue;
                }
            }
            // The first thing under the ship should be of the kind it came for.
            let own = f64::from(w.regions.contains(&near[0].region(Some(SEA_M))));
            let score = 100. * share(w.regions) + 25. * own - 0.15 * level + w.likes * peak;
            if share(w.regions) + w.sea[0] < w.least {
                continue;
            }
            let mut names: Vec<_> = names.iter().collect();
            names.sort_by_key(|n| std::cmp::Reverse(n.1));
            let line = format!(
                "[{:.4},{:.4}] {score:.0} | {:.0} m, {low:.0} to {high:.0}, peak {peak:.0} | {:.0} K, {:.2} moist | {:?}",
                z.asin().to_degrees(),
                up.y.atan2(up.x).to_degrees(),
                near[0].height_m,
                near[0].temperature_k,
                near[0].moisture,
                &names[..names.len().min(4)]
            );
            found.push((k, score, up, line));
        }
        Some(found)
    };
    let mut all: Vec<_> = std::thread::scope(|s| {
        let jobs: Vec<_> = (0..work)
            .map(|w| {
                let look = &look;
                s.spawn(move || {
                    let mut memo = Memo::default();
                    (w..tries)
                        .step_by(work)
                        .filter_map(|i| look(i, &mut memo))
                        .flatten()
                        .collect::<Vec<_>>()
                })
            })
            .collect();
        jobs.into_iter().flat_map(|j| j.join().unwrap()).collect()
    });
    all.sort_by(|a, b| b.1.total_cmp(&a.1));
    for (k, w) in wants.iter().enumerate() {
        println!("{}", w.name);
        // Not two in the same region.
        let mut kept: Vec<Vec3> = vec![];
        for (_, _, up, line) in all.iter().filter(|f| f.0 == k) {
            if kept.len() < shown && kept.iter().all(|o| (o - up).norm() > 0.18) {
                kept.push(*up);
                println!("  {line}");
            }
        }
    }
}
