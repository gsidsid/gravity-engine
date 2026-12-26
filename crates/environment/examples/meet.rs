//! Where landforms meet, on worlds the test does not have.
use gravity_environment::{column::{Column, Layer}, planet::*};
use gravity_spatial::Vec3;
#[derive(Clone, Copy)]
struct W { name: &'static str, n: Nature, m: Magma, s: Sand, ice: Ice, k: [f64; 2], lapse: f64, snow: f64, relief: f64, range: f64, sea: f64 }
fn sand(g: f64, air: f64, grain: f64, heavy: f64, wind: f64, stirred: f64) -> Sand {
    Sand { gravity_m_s2: g, air_kg_m3: air, grain_m: grain, grain_kg_m3: heavy, wind_m_s: wind, stirred_m: stirred, amount: 0.7, turning: 0.3 }
}
fn worlds() -> Vec<W> {
    let n = |radius_m, gravity_m_s2, air_kg_m3, liquid, age| Nature { radius_m, gravity_m_s2, air_kg_m3, liquid, age };
    let m = |viscosity_pa_s, supply| Magma { viscosity_pa_s, supply };
    let earth = W { name: "earth", n: n(6.371e6, 9.81, 1.22, 0.7, 0.35), m: m(2e4, 0.45), s: sand(9.81, 1.22, 0.18e-3, 2650., 14., 1000.), ice: Ice::WATER, k: [276., 252.], lapse: 6.5, snow: 0.5, relief: 9000., range: 14000., sea: 0. };
    let mars = W { name: "mars", n: n(3.39e6, 3.72, 0.02, 0., 0.8), m: m(50., 0.25), s: sand(3.72, 0.02, 0.1e-3, 3000., 40., 3000.), ice: Ice::WATER, k: [268., 244.], lapse: 2.5, snow: 0.5, relief: 26000., range: 20000., sea: 0. };
    vec![
        earth,
        W { name: "coast", sea: 0.5, relief: 4000., ..earth },
        mars,
        W { name: "lowmars", relief: 4000., ..mars },
        W { name: "titan", n: n(2.57e6, 1.35, 5.3, 0.4, 0.9), m: m(1e3, 0.3), s: sand(1.35, 5.3, 0.2e-3, 1000., 3., 3000.), relief: 3000., range: 15000., ..earth },
        W { name: "airless", n: n(1.5e6, 1.3, 0., 0., 0.6), m: m(1e2, 0.3), k: [110., 60.], lapse: 0., snow: 0.05, relief: 5000., range: 12000., ..mars },
        W { name: "pluto", n: n(1.19e6, 0.62, 0., 0., 0.4), m: m(1e4, 0.2), ice: Ice { density_kg_m3: 1000., yield_pa: 1e4, melt_k: 63. }, k: [40., 36.], lapse: 0., snow: 0.05, relief: 4000., range: 15000., ..mars },
        W { name: "tiny", n: n(3e4, 0.3, 0.5, 0.3, 0.6), m: m(1e2, 0.6), s: sand(0.3, 0.5, 0.18e-3, 1500., 8., 1000.), relief: 1500., range: 4000., ..earth },
        W { name: "moon", n: n(2.5e5, 1.3, 0.4, 0.2, 0.5), m: m(1e3, 0.6), s: sand(1.3, 0.4, 0.18e-3, 1500., 8., 1000.), k: [272., 248.], lapse: 2.5, relief: 6000., range: 9000., ..earth },
    ]
}
impl W {
    fn shape(&self) -> Shape {
        let cold = Cold { ice: self.ice, gravity_m_s2: self.n.gravity_m_s2, equator_k: self.k[0], pole_k: self.k[1], lapse_k_per_km: self.lapse, snow_m: self.snow, colder_k: 11. };
        Shape { volcanoes: Volcanoes::of(self.n, self.m).unwrap(), glaciers: Glaciers::of(cold, self.relief).unwrap(), dunes: Dunes::of(self.s, self.n.radius_m).filter(|_| self.n.air_kg_m3 > 0.), ..Shape::of(self.n).unwrap() }
    }
    fn build(&self, seed: u32, shape: Shape) -> Planet {
        let knot = |height_m, density_kg_m3| Layer { height_m, density_kg_m3, temperature_k: 270., sound_m_s: 330., wind_m_s: Vec3::zeros() };
        let air = if self.n.air_kg_m3 == 0. { vec![] } else { vec![knot(0., 1.2), knot(60_000., 0.001), knot(100_000., 0.)] };
        Definition { version: VERSION, radius_m: self.n.radius_m, spin_rad_s: 0., relief_m: self.relief, range_m: self.range, sea_fraction: self.sea, seed,
            climate: Climate { seed: 5, equator_k: 296., pole_k: 285., lapse_k_per_km: 0., humidity: std::env::var("RAIN").map_or(0.7, |t| t.parse().unwrap()), wind_east_m_s: 6., wind_north_m_s: 3., gust_m_s: 5., cell_m: 4500., mixing_height_m: 9000. },
            air: Column { layers: air }, grades: vec![], landform: Some(shape), weather: None }.build().unwrap()
    }
}
fn spot(i: u32, of: u32) -> Vec3 {
    let (z, a) = (1. - 2. * (f64::from(i) + 0.5) / f64::from(of), 2.399_963_229_728_653 * f64::from(i));
    let r = (1. - z * z).sqrt();
    Vec3::new(r * a.cos(), r * a.sin(), z)
}
fn only(shape: Shape, keep: &str) -> Shape {
    let has = |c| keep.contains(c);
    Shape { volcanoes: shape.volcanoes.filter(|_| has('v')), glaciers: shape.glaciers.filter(|_| has('g')), dunes: shape.dunes.filter(|_| has('d')), impacts: shape.impacts.filter(|_| has('i')), ..shape }
}
/// Where volcanoes raise the ground most.
fn peak(w: &W, p: &Planet, q: &Planet) -> Vec3 {
    let (mut a, mut b) = (Memo::default(), Memo::default());
    let mut best = (f64::MIN, Vec3::x());
    for i in 0..3000 {
        let at = spot(i, 3000);
        let c = 0.4 * w.range;
        let rise = p.view(at, c, &mut a).unwrap().height_m - q.view(at, c, &mut b).unwrap().height_m;
        if rise > best.0 { best = (rise, at) }
    }
    best.1
}
fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let w = *worlds().iter().find(|w| w.name == a[1]).unwrap();
    let full = w.shape();
    println!("{} v{} g{} d{} i{} {:?} {:?} {:?}", w.name, full.volcanoes.is_some(), full.glaciers.is_some(), full.dunes.is_some(), full.impacts.is_some(), full.glaciers, full.dunes, full.impacts);
    match a[0].as_str() {
        // walk NAME PARTS SEEDS LINES KM STEP: steps and slopes along lines anywhere.
        "walk" => {
            let f = |i: usize| a[i].parse::<f64>().unwrap();
            let shape = only(full, &a[2]);
            let mut slopes = vec![];
            let mut worst: Vec<(f64, u32, u32, f64)> = vec![];
            for seed in 1..=f(3) as u32 {
                let p = w.build(seed * 7919, shape);
                let mut memo = Memo::default();
                for line in 0..f(4) as u32 {
                    let up = if a.get(7).is_some_and(|x| x == "V") { peak(&w, &p, &w.build(seed * 7919, only(shape, &a[2].replace('v', "")))) } else { spot(line * 37 + 11, 997) };
                    let east = up.cross(&Vec3::new(0.1, 0.2, 1.)).normalize();
                    let turn = f64::from(line) * 0.7;
                    let east = if a.len() > 7 { east * turn.cos() + up.cross(&east) * turn.sin() } else { east };
                    let from = if a.len() > 7 { -0.5 * f(5) * 1000. } else { 0. };
                    let mut at = |x: f64| { let t = (x + from) / w.n.radius_m; p.view(up * t.cos() + east * t.sin(), 8., &mut memo).unwrap().height_m };
                    let (step, n) = (f(6), (f(5) * 1000. / f(6)) as u32);
                    let mut last = (0., at(0.));
                    for i in 1..=n {
                        let next = (f64::from(i) * step, at(f64::from(i) * step));
                        slopes.push((next.1 - last.1).abs() / step);
                        let (mut a, mut b): ((f64, f64), (f64, f64)) = (last, next);
                        while (a.1 - b.1).abs() > 0.05 && b.0 - a.0 > 1e-3 {
                            let x = 0.5 * (a.0 + b.0);
                            let m = (x, at(x));
                            if (m.1 - a.1).abs() > (m.1 - b.1).abs() { b = m } else { a = m }
                        }
                        let gap = (a.1 - b.1).abs();
                        if gap > 0.05 { worst.push((gap, seed * 7919, line, a.0)); }
                        last = next;
                    }
                }
            }
            slopes.sort_by(f64::total_cmp);
            let q = |k: usize| slopes[(slopes.len() - 1) * k / 10000];
            worst.sort_by(|a, b| b.0.total_cmp(&a.0));
            println!("parts {} intervals {} slopes 50% {:.2} 99% {:.2} 99.9% {:.2} 99.99% {:.2} max {:.2}; steps {} worst {:?}", a[2], slopes.len(), q(5000), q(9900), q(9990), q(9999), q(10000), worst.len(), &worst[..worst.len().min(6)]);
        }
        // why NAME SEED LINE X: which parts make the step near X, on a line anywhere.
        "why" => {
            let (seed, line, x0) = (a[2].parse::<u32>().unwrap(), a[3].parse::<u32>().unwrap(), a[4].parse::<f64>().unwrap());
            let up = spot(line * 37 + 11, 997);
            let east = up.cross(&Vec3::new(0.1, 0.2, 1.)).normalize();
            for keep in ["vgdi", "gdi", "vdi", "vgi", "vgd", "vi", "gi", "di", "i", "vg", "g", "v", "-", "d", "gd", "vd"] {
                let p = w.build(seed, only(full, keep));
                let mut memo = Memo::default();
                let mut at = |x: f64| { let t = x / w.n.radius_m; p.view(up * t.cos() + east * t.sin(), 8., &mut memo).unwrap() };
                let prof: Vec<String> = (-10..=10).map(|i| format!("{:.1}", at(x0 + 50. * f64::from(i)).height_m)).collect();
                println!("  every 50 m: {}", prof.join(" "));
                let mut most = (0., 0.);
                for i in -2000..2000 {
                    let x = x0 + f64::from(i) * 0.001;
                    let gap = (at(x + 0.001).height_m - at(x).height_m).abs();
                    if gap > most.0 { most = (gap, x) }
                }
                println!("{keep}: greatest rise within a millimetre {:.4} m at {:.3}", most.0, most.1);
                if keep == "vgdi" { println!("{:?}\n{:?}", at(most.1), at(most.1 + 0.001)); }
            }
        }
        // flank NAME SEEDS: what glaciers do to the ground where lava lies on it.
        "flank" => {
            let mut all = vec![];
            for seed in 1..=a[2].parse::<u32>().unwrap() {
                let ps = [w.build(seed * 7919, only(full, "vgi")), w.build(seed * 7919, only(full, "vi")), w.build(seed * 7919, only(full, "gi")), w.build(seed * 7919, only(full, "i"))];
                let up = peak(&w, &ps[1], &ps[3]);
                let east = up.cross(&Vec3::new(0.1, 0.2, 1.)).normalize();
                let mut ms: [Memo; 4] = Default::default();
                let (mut lava, mut iced, mut ice_before, mut till) = (0, 0, 0, 0);
                let mut last: Option<f64> = None;
                let mut most: (f64, f64) = (0., 0.);
                for i in -1500..1500 {
                    let t = 8. * f64::from(i) / w.n.radius_m;
                    let s: Vec<Surface> = ps.iter().zip(&mut ms).map(|(p, m)| p.view(up * t.cos() + east * t.sin(), 8., m).unwrap()).collect();
                    let rise = s[1].height_m - s[3].height_m;
                    most.0 = most.0.max(rise);
                    if rise < 0.08 * w.relief { last = None; continue }
                    lava += 1;
                    iced += u32::from(s[0].biome == Biome::Glacier && s[0].cover.snow - s[1].cover.snow > 0.3);
                    ice_before += u32::from(s[2].cover.snow - s[3].cover.snow > 0.3);
                    till += u32::from(s[0].cover.stone - s[1].cover.stone > 0.3);
                    let d = s[0].height_m - s[1].height_m;
                    if let Some(e) = last { all.push((d - e).abs() / 8.); most.1 = most.1.max((d - e).abs() / 8.) }
                    last = Some(d);
                }
                println!("seed {} highest rise {:.0} places on lava {lava}: ice {iced} (without the volcano {ice_before}), rubble {till}, steepest slope that glaciers add {:.2}", seed * 7919, most.0, most.1);
            }
            all.sort_by(f64::total_cmp);
            if !all.is_empty() { println!("slope that glaciers add on lava: median {:.3} 90% {:.3} 99% {:.3}", all[all.len() / 2], all[all.len() * 9 / 10], all[all.len() * 99 / 100]); }
        }
        // stats NAME N: what the surface says where landforms overlap.
        _ => {
            let n: u32 = a[2].parse().unwrap();
            let build = |keep| w.build(7919, only(full, keep));
            let ps = [build("vgdi"), build("vdi"), build("gdi"), build("vgi"), build("i")];
            let mut ms: [Memo; 5] = Default::default();
            let mut c = std::collections::BTreeMap::<&str, u32>::new();
            let mut bump: f64 = 0.;
            let mut bumps = vec![];
            for i in 0..n {
                let at = { let (up, t) = (spot(i / 40, n / 40), f64::from(i % 40) * 0.02 * w.range / w.n.radius_m); let east = up.cross(&Vec3::new(0.1, 0.2, 1.)).normalize(); up * t.cos() + east * t.sin() };
                let s: Vec<Surface> = ps.iter().zip(&mut ms).map(|(p, m)| p.view(at, 8., m).unwrap()).collect();
                let (all, no_g, no_v, no_d, bare) = (&s[0], &s[1], &s[2], &s[3], &s[4]);
                let mut hit = |k, yes: bool| *c.entry(k).or_default() += u32::from(yes);
                let wet = |s: &Surface| matches!(s.biome, Biome::Ocean | Biome::SeaIce);
                let iced = no_v.cover.snow > 0.5 && no_v.cover.snow > no_v.cover.stone && s[2].cover.snow - s[4].cover.snow > 0.4;
                hit("0 places", true);
                hit("sea", wet(all));
                hit("sea bare", wet(bare));
                hit("height 0", all.height_m == 0.);
                hit("height 0, craters only", bare.height_m == 0.);
                hit("sea under snow cover > 0.5 that glaciers add", wet(all) && all.cover.snow - no_g.cover.snow > 0.5);
                hit("sea with stone cover that glaciers add > 0.3", wet(all) && all.cover.stone - no_g.cover.stone > 0.3);
                hit("sea without dunes, land with", wet(no_d) && !wet(all));
                hit("sand > 0.5", all.cover.desert - no_d.cover.desert > 0.5);
                hit("sand > 0.5 but biome is forest or wet", all.cover.desert - no_d.cover.desert > 0.5 && matches!(all.biome, Biome::Woodland | Biome::Rainforest));
                hit("sand > 0.5 and biome Dune", all.cover.desert - no_d.cover.desert > 0.5 && all.biome == Biome::Dune);
                hit("ice adds snow > 0.5", iced);
                hit("ice adds snow > 0.5, biome not Glacier", all.cover.snow - no_g.cover.snow > 0.5 && all.biome != Biome::Glacier);
                let rise = all.height_m - no_v.height_m;
                hit("volcano > 0.1 relief", rise > 0.1 * w.relief);
                if rise > 0.1 * w.relief {
                    hit("  its cover is ice", all.cover.snow > 0.5);
                    hit("  its cover is ice without the volcano", no_v.cover.snow > 0.5);
                    let d = all.height_m - no_g.height_m;
                    bumps.push(d);
                    if d.abs() > bump.abs() { bump = d }
                }
            }
            for (k, v) in c { println!("{v:6} {k}"); }
            bumps.sort_by(f64::total_cmp);
            if !bumps.is_empty() { println!("glaciers change volcano heights by {:.1} .. median {:.1} .. {:.1}", bumps[0], bumps[bumps.len() / 2], bumps[bumps.len() - 1]); }
        }
    }
}
