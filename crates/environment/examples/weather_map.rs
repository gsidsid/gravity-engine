//! Weather of one globe: a table of what each kind of land gets over a year, and
//! a picture of clouds, rain and dust at one instant.
//!   cargo run --release -p gravity-environment --example weather_map -- OUT.ppm [WIDTH] [DAY] [PLACES]
use gravity_environment::{
    column::{Column, Layer},
    planet::{Kind, Planet, globe::YEAR_S, terra},
};
use gravity_spatial::Vec3;
use std::collections::BTreeMap;

const DAY_US: f64 = 86_400e6;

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

/// Weather two metres above the ground at a direction that turns with the planet.
fn at(p: &Planet, up: Vec3, t: i64) -> gravity_environment::planet::Weather {
    let d = p.definition();
    let height = p.surface(up).unwrap().height_m.max(12.) + 2.;
    let (s, c) = (t as f64 * 1e-6 * d.spin_rad_s).sin_cos();
    let turned = Vec3::new(c * up.x - s * up.y, s * up.x + c * up.y, up.z);
    p.observe(turned * (d.radius_m + height), t).unwrap().1
}

fn main() {
    let args: Vec<_> = std::env::args().collect();
    let planet = terra(2026, air()).unwrap().build().unwrap();
    // Without places there is only the picture.
    let places: i32 = args.get(4).map_or(900, |a| a.parse().unwrap());
    let mut table: BTreeMap<String, Vec<[f64; 20]>> = BTreeMap::new();
    let (mut asked, clock) = (0, std::time::Instant::now());
    for i in 0..places {
        let z = 1. - (2. * f64::from(i) + 1.) / f64::from(places);
        let (s, c) = (f64::from(i) * 2.399963).sin_cos();
        let r = (1. - z * z).sqrt();
        let up = Vec3::new(r * c, r * s, z);
        let region = planet.surface(up).unwrap().region(Some(12.));
        let mut sum = [0.; 20];
        const TIMES: usize = 8;
        for k in 0..TIMES {
            let day = (k as f64 + 0.37) * YEAR_S / 86_400. / TIMES as f64;
            let w = at(&planet, up, (day * DAY_US) as i64);
            asked += 1;
            let is = |v: bool| f64::from(u8::from(v));
            let speed = w.ground_wind_m_s[0].hypot(w.ground_wind_m_s[1]);
            for (s, v) in sum.iter_mut().zip([
                w.temperature_k - 273.15,
                w.cloud,
                is(w.cloud < 0.2),
                is(w.cloud > 0.8),
                w.convection,
                w.cloud_base_m / 1000.,
                w.cloud_top_m / 1000.,
                w.cloud_kg_m3 * 1000.,
                w.cirrus,
                w.rain_mm_h * 8766.,
                w.snow_mm_h * 8766.,
                is(w.fog > 0.3),
                speed,
                w.dust_kg_m3 * 1e6,
                is(w.storm == Some(Kind::Thunder)),
                is(w.storm == Some(Kind::Rain) || w.storm == Some(Kind::Snow)),
                is(w.storm == Some(Kind::Dust)),
                is(w.storm == Some(Kind::Gale)),
                is(speed > 7.),
                is(speed > 11.),
            ]) {
                *s += v / TIMES as f64;
            }
        }
        table.entry(format!("{region:?}")).or_default().push(sum);
    }
    let each = clock.elapsed().as_secs_f64() * 1e6 / f64::from(asked);
    println!("{each:.0} us for each new place and time");
    println!(
        "{:18}{:>4}  temp cloud clear overc conve  base   top g/m3 cirru  rain  snow   fog  wind  dust thund rain/ dust/  gale   >7m  >11m",
        "", "n"
    );
    for (name, all) in &table {
        print!("{name:18}{:4} ", all.len());
        for i in 0..20 {
            let mean = all.iter().map(|v| v[i]).sum::<f64>() / all.len() as f64;
            print!("{mean:6.*}", if [0, 9, 10].contains(&i) { 0 } else { 2 });
        }
        println!();
    }
    let Some(out) = args.get(1) else { return };
    let wide: usize = args.get(2).map_or(720, |a| a.parse().unwrap());
    let day: f64 = args.get(3).map_or(3., |a| a.parse().unwrap());
    let mut image = format!("P6 {wide} {} 255\n", wide / 2).into_bytes();
    let work = std::thread::available_parallelism().map_or(1, |n| n.get());
    let rows: Vec<usize> = (0..wide / 2).collect();
    let parts: Vec<Vec<u8>> = std::thread::scope(|s| {
        let jobs: Vec<_> = rows
            .chunks(rows.len().div_ceil(work))
            .map(|rows| {
                let planet = &planet;
                s.spawn(move || {
                    rows.iter()
                        .flat_map(|&y| row(planet, wide, y, day))
                        .collect()
                })
            })
            .collect();
        jobs.into_iter().map(|j| j.join().unwrap()).collect()
    });
    image.extend(parts.concat());
    std::fs::write(out, image).unwrap();
}

fn row(planet: &Planet, wide: usize, y: usize, day: f64) -> Vec<u8> {
    let mut image = vec![];
    for x in 0..wide {
        let lat = std::f64::consts::PI * (0.5 - (y as f64 + 0.5) / (wide / 2) as f64);
        let lon = std::f64::consts::TAU * ((x as f64 + 0.5) / wide as f64 - 0.5);
        let up = Vec3::new(lat.cos() * lon.cos(), lat.cos() * lon.sin(), lat.sin());
        let land = planet.surface(up).unwrap();
        let w = at(planet, up, (day * DAY_US) as i64);
        let base = if land.height_m < 12. {
            [20., 45., 85.]
        } else {
            let g = land.cover;
            let (green, sand) = (g.meadow + g.forest + g.riparian, g.desert + g.scrub);
            [
                70. + 130. * sand + 150. * g.snow - 30. * green,
                75. + 90. * sand + 155. * g.snow + 25. * green,
                60. + 40. * sand + 170. * g.snow - 20. * green,
            ]
        };
        let wet = (w.rain_mm_h + w.snow_mm_h).min(8.) / 8.;
        let dust = 1. - (-w.dust_kg_m3 / 2e-6).exp();
        for (i, v) in base.into_iter().enumerate() {
            let v = v + ([235., 160., 70.][i] - v) * dust;
            let v = v + ([250., 250., 250.][i] - v) * w.cloud * 0.85;
            let v = v + ([40., 90., 220.][i] - v) * wet.sqrt();
            image.push(v.clamp(0., 255.) as u8);
        }
    }
    image
}
