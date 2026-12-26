//! Prints what drifts at the busiest places of the belts and rings of a system,
//! and how long the engine takes to list it.
//!
//! `debris FILE.json`
use gravity_cosmos::{debris::*, factory::Settings};
use gravity_spatial::Vec3;
use std::time::Instant;

fn main() -> Result<(), String> {
    let path = std::env::args().nth(1).ok_or("give a settings file")?;
    let text = std::fs::read(&path).map_err(|e| format!("{path}: {e}"))?;
    let made = Settings::read(&text)?.make()?;
    for field in made.fields() {
        let parent = made.bodies.iter().find(|b| Some(b.id) == field.parent);
        let mu = parent.map_or(made.star_mu(), |b| made.placed(b).mu_m3_s2);
        let drift = Drift::new(Look::of(&field, mu, made.settings.seed))?;
        let l = *drift.look();
        let (mut at, mut most) = (Vec3::zeros(), -1.);
        for n in 0..20_000 {
            let n = f64::from(n);
            let r = l.inner_m + (l.outer_m - l.inner_m) * (0.05 + 0.9 * n / 20_000.);
            let p = Vec3::new(r * (n * 0.7).cos(), r * (n * 0.7).sin(), 0.);
            let crowd = drift.crowded(p, 0.);
            if crowd > most {
                (at, most) = (p, crowd);
            }
        }
        let reach = if field.parent.is_some() { 100. } else { 3000. };
        let start = Instant::now();
        let near = drift.near(at, reach, 0., 0., 2_000_000);
        println!(
            "{}: {} pieces within {reach} m in {:.1} ms{}",
            field.name,
            near.pieces.len(),
            start.elapsed().as_secs_f64() * 1e3,
            if near.cut {
                ", small ones left out"
            } else {
                ""
            }
        );
        let start = Instant::now();
        for _ in 0..100 {
            drift.near(at, 12., 0., 0., 20_000);
        }
        println!(
            "  around a ship: {:.0} µs",
            start.elapsed().as_secs_f64() * 1e4
        );
        for limit in [100., 50., 20., 10., 5., 2., 1., 0.] {
            let count = near.pieces.iter().filter(|p| p.1.radius_m > limit).count();
            if count > 0 {
                println!("  {count} over {limit} m in radius");
            }
        }
    }
    Ok(())
}
