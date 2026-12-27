//! Maps one globe: its regions as a picture, and how much of the land each has.
//!   cargo run --release -p gravity-environment --example globe_map -- OUT.ppm [WIDTH] [SEED]
//! With `look` after the seed the picture has the colours of the land and shade.
//! With `find` after the seed it lists some places of each region instead, from as
//! many random ones as WIDTH says, with the ground as it is and not as a map shows it.
use gravity_environment::column::{Column, Layer};
use gravity_environment::planet::globe::RADIUS_M;
use gravity_environment::planet::*;
use gravity_spatial::Vec3;
use std::collections::BTreeMap;

/// Air matters to the map only by being there.
fn air() -> Column {
    let layer = |height_m, density_kg_m3| Layer {
        height_m,
        density_kg_m3,
        temperature_k: 288.,
        sound_m_s: 340.,
        wind_m_s: Vec3::zeros(),
    };
    Column {
        layers: vec![layer(0., 1.22), layer(120_000., 0.)],
    }
}

fn at(lat: f64, lon: f64) -> Vec3 {
    let ((z, r), (s, c)) = (lat.to_radians().sin_cos(), lon.to_radians().sin_cos());
    Vec3::new(r * c, r * s, z)
}

fn color(r: Region) -> [u8; 3] {
    use Region::*;
    match r {
        Sea => [28, 60, 96],
        SeaIce => [150, 185, 205],
        Lake => [40, 90, 130],
        Beach => [240, 225, 170],
        Glacier => [190, 225, 245],
        SnowField => [245, 248, 252],
        PolarDesert => [170, 165, 160],
        DryTundra => [165, 160, 120],
        WetTundra => [130, 145, 105],
        Bog => [85, 95, 85],
        BorealForest => [35, 75, 60],
        AlpineMeadow => [150, 185, 120],
        Rock => [110, 105, 105],
        Scree => [135, 130, 125],
        ConiferRainforest => [15, 85, 75],
        BroadleafForest => [55, 115, 50],
        Prairie => [150, 185, 80],
        ForestSteppe => [110, 150, 70],
        Steppe => [195, 190, 110],
        ColdDesert => [190, 170, 145],
        Shrubland => [165, 150, 85],
        Savanna => [205, 190, 75],
        DryWoodland => [125, 135, 55],
        TropicalForest => [10, 95, 35],
        Swamp => [50, 90, 90],
        SemiDesert => [205, 175, 115],
        StonyDesert => [195, 155, 110],
        SandSea => [240, 200, 120],
        ClayPan => [235, 225, 205],
        RedBeds => [185, 90, 60],
        LavaField => [30, 22, 28],
        AshField => [95, 60, 75],
    }
}

/// What a place looks like from high above.
fn painted(s: &Surface, plain_m: f64, rise: f64) -> [u8; 3] {
    let mix = |a: [f64; 3], b: [f64; 3], k: f64| [0, 1, 2].map(|i| a[i] + (b[i] - a[i]) * k);
    if s.height_m < SEA_M {
        let depth = (-plain_m / 900.).clamp(0., 1.).sqrt();
        let sea = mix([58., 128., 142.], [14., 38., 82.], depth);
        let ice = Globe::packed(s.soil.yearly_k);
        return mix(sea, [205., 220., 230.], ice).map(|v| v as u8);
    }
    let sand = mix([206., 184., 142.], [186., 116., 76.], s.soil.iron);
    let warm = ((s.temperature_k - 288.) / 14.).clamp(0., 1.);
    let layers = [
        mix([112., 128., 70.], [150., 144., 78.], warm),
        mix([48., 72., 50.], [34., 74., 34.], warm),
        [66., 92., 58.],
        [168., 156., 104.],
        [142., 132., 86.],
        sand,
        [240., 243., 247.],
        mix([112., 106., 100.], [140., 92., 70.], s.soil.iron),
    ];
    let mut c = [0.; 3];
    for (layer, k) in layers.iter().zip(s.cover.layers()) {
        c = [0, 1, 2].map(|i| c[i] + k * layer[i]);
    }
    let c = mix(
        mix(c, [226., 196., 138.], 0.8 * s.soil.sand),
        [226., 218., 200.],
        s.soil.pan,
    );
    let light = (1. + 2.2 * rise).clamp(0.55, 1.35);
    c.map(|v| (v * light).min(255.) as u8)
}

fn main() {
    let args: Vec<_> = std::env::args().collect();
    let wide: usize = args.get(2).map_or(1024, |a| a.parse().unwrap());
    let seed = args.get(3).map_or(2026, |a| a.parse().unwrap());
    let planet = terra(seed, air()).unwrap().build().unwrap();
    if args.get(4).is_some_and(|a| a == "find") {
        let shown = args.get(5).map_or(4, |a| a.parse().unwrap());
        return find(&planet, wide, shown);
    }
    let high = wide / 2;
    // A map shows what its pixels can hold.
    let step = std::f64::consts::TAU * RADIUS_M / wide as f64;
    let work = std::thread::available_parallelism().map_or(1, |n| n.get());
    let rows: Vec<Vec<(Region, Surface)>> = std::thread::scope(|s| {
        let jobs: Vec<_> = (0..work)
            .map(|w| {
                let planet = &planet;
                s.spawn(move || {
                    (w..high)
                        .step_by(work)
                        .map(|y| {
                            let lat = 90. - 180. * (y as f64 + 0.5) / high as f64;
                            let mut memo = Memo::default();
                            let row = (0..wide).map(move |x| {
                                let lon = 360. * (x as f64 + 0.5) / wide as f64 - 180.;
                                let s = planet.view(at(lat, lon), step, &mut memo).unwrap();
                                (s.region(Some(SEA_M)), s)
                            });
                            (y, row.collect())
                        })
                        .collect::<Vec<_>>()
                })
            })
            .collect();
        let mut all: Vec<_> = jobs.into_iter().flat_map(|j| j.join().unwrap()).collect();
        all.sort_by_key(|r| r.0);
        all.into_iter().map(|r| r.1).collect()
    });
    let look = args.get(4).is_some_and(|a| a == "look");
    if look {
        for (name, side) in [("north", 1.), ("south", -1.)] {
            let file = args[1].replace(".ppm", &format!("-{name}.ppm"));
            std::fs::write(file, pole(&planet, side, wide / 3)).unwrap();
        }
    }
    let mut out = format!("P6 {wide} {high} 255\n").into_bytes();
    let (mut land, mut total) = (0., 0.);
    let mut share = BTreeMap::<Region, f64>::new();
    let mut cover = [0.; 8];
    for (y, row) in rows.iter().enumerate() {
        let w = (180. * ((y as f64 + 0.5) / high as f64 - 0.5))
            .to_radians()
            .cos();
        for (x, (r, s)) in row.iter().enumerate() {
            out.extend(if look {
                let lon = 360. * (x as f64 + 0.5) / wide as f64 - 180.;
                let lat = 90. - 180. * (y as f64 + 0.5) / high as f64;
                let next = &row[(x + 1) % wide].1;
                let below = &rows[(y + 1).min(high - 1)][x].1;
                let rise = (2. * s.height_m - next.height_m - below.height_m) / step;
                painted(s, planet.plain_m(at(lat, lon)), rise)
            } else {
                color(*r)
            });
            total += w;
            if !matches!(r, Region::Sea | Region::SeaIce) {
                land += w;
                for (sum, c) in cover.iter_mut().zip(s.cover.layers()) {
                    *sum += w * c;
                }
            }
            *share.entry(*r).or_default() += w;
        }
    }
    std::fs::write(&args[1], out).unwrap();
    println!("land {:.0}% of the globe", 100. * land / total);
    for (r, w) in share {
        println!(
            "{:20} {:5.1}% of the land",
            format!("{r:?}"),
            100. * w / land
        );
    }
    println!("meadow forest riparian steppe scrub desert snow stone");
    println!("{:.1?}", cover.map(|c| 100. * c / land));
}

/// The planet from above a pole, down to 45 degrees of latitude.
fn pole(planet: &Planet, side: f64, wide: usize) -> Vec<u8> {
    let step = 2. * 0.7072 * RADIUS_M / wide as f64;
    let mut memo = Memo::default();
    let mut out = format!("P6 {wide} {wide} 255\n").into_bytes();
    let mut above = vec![0.; wide];
    for y in 0..wide {
        let mut left = 0.;
        for (x, above) in above.iter_mut().enumerate() {
            let at = |v: usize| (2. * (v as f64 + 0.5) / wide as f64 - 1.) * 0.7072;
            let (a, b) = (at(x), at(y));
            let rest = 1. - a * a - b * b;
            if rest < 0.5 {
                out.extend([0; 3]);
                continue;
            }
            let n = Vec3::new(a, b * side, side * rest.sqrt()).normalize();
            let s = planet.view(n, step, &mut memo).unwrap();
            let rise = (2. * s.height_m - left - *above) / step;
            (left, *above) = (s.height_m, s.height_m);
            out.extend(painted(&s, planet.plain_m(n), -rise));
        }
    }
    out
}

/// Degrees between the samples around a place.
const STEP_DEG: f64 = 0.0022;

/// Regions at full detail, and `shown` places of each where the ground around belongs to one.
fn find(planet: &Planet, tries: usize, shown: usize) {
    let work = std::thread::available_parallelism().map_or(1, |n| n.get());
    let one = |i: usize| {
        let z = 1. - (2. * i as f64 + 1.) / tries as f64;
        let lat = z.asin().to_degrees();
        let lon = (i as f64 * 137.507_764).rem_euclid(360.) - 180.;
        let mut memo = Memo::default();
        let near: Vec<_> = (0..49)
            .map(|k| {
                let step = STEP_DEG;
                let (a, b) = ((k % 7 - 3) as f64 * step, (k / 7 - 3) as f64 * step);
                planet
                    .view(at(lat + a, lon + b / lat.to_radians().cos()), 8., &mut memo)
                    .unwrap()
            })
            .collect();
        (lat, lon, near)
    };
    let all: Vec<_> = std::thread::scope(|s| {
        let jobs: Vec<_> = (0..work)
            .map(|w| {
                let one = &one;
                s.spawn(move || {
                    let mine = (w..tries).step_by(work);
                    let dry = |p: &(f64, f64, Vec<Surface>)| p.2[24].height_m > SEA_M - 9.;
                    mine.map(one).filter(dry).collect::<Vec<_>>()
                })
            })
            .collect();
        jobs.into_iter().flat_map(|j| j.join().unwrap()).collect()
    });
    let spacing_m = STEP_DEG.to_radians() * planet.definition().radius_m;
    // Mean slope and covers around each region, and the best places of it.
    let mut found = BTreeMap::<Region, (f64, [f64; 9], Vec<(usize, f64, String)>)>::new();
    // Shores, best where land and sea share the ground around.
    let mut shores = Vec::new();
    for (lat, lon, near) in &all {
        let mut count = BTreeMap::<Region, usize>::new();
        for s in near {
            *count.entry(s.region(Some(SEA_M))).or_default() += 1;
        }
        let (&region, &same) = count.iter().max_by_key(|c| c.1).unwrap();
        let e = found.entry(region).or_default();
        e.0 += 1.;
        for s in near {
            for (sum, c) in e.1.iter_mut().zip(s.cover.layers()) {
                *sum += c / 49.;
            }
        }
        let rise = |a: usize, b: usize| (near[a].height_m - near[b].height_m).abs() / spacing_m;
        let slope = (0..42).map(|k| rise(k, k + 7)).sum::<f64>() / 42.;
        e.1[8] += slope;
        let s = near[24];
        let line = format!(
            "{lat:.4},{lon:.4} ({:.0} m, {:.0} K, {:.2} moist, slope {slope:.2})",
            s.height_m, s.temperature_k, s.moisture
        );
        let sea = count.get(&Region::Sea).copied().unwrap_or(0);
        if (0.5..30.).contains(&(s.height_m - SEA_M)) && sea > 5 {
            shores.push((sea.abs_diff(24), sea, line.clone()));
        }
        e.2.push((same, slope, line));
    }
    println!(
        "{:18} share | meadow forest riparian steppe scrub desert snow stone | slope",
        ""
    );
    for (r, (n, sums, list)) in &mut found {
        let part = sums[..8].iter().map(|v| format!("{:3.0}", 100. * v / *n));
        let part: Vec<_> = part.collect();
        let share = 100. * *n / all.len() as f64;
        println!(
            "{:18} {share:5.1} | {} | {:.2}",
            format!("{r:?}"),
            part.join(" "),
            sums[8] / *n
        );
        // Mountains and dunes show best where they are steep.
        let steep = matches!(r, Region::Rock | Region::SandSea);
        let rank = |p: &(usize, f64, String)| {
            if steep && p.0 > 24 {
                p.1
            } else {
                p.0 as f64 / 100. - 1.
            }
        };
        list.sort_by(|a, b| rank(b).total_cmp(&rank(a)));
    }
    for (r, (_, _, list)) in &found {
        println!("{r:?}");
        for (same, _, line) in list.iter().take(shown) {
            println!("  {same}/49 {line}");
        }
    }
    shores.sort();
    println!("Shore");
    for (_, sea, line) in shores.iter().take(4) {
        println!("  {sea}/49 {line}");
    }
}
