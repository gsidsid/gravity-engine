//! Makes a system and prints it as a table or as JSON.
//!
//! `system FILE.json [json|settings]`, or `system seed:42 [home] [json|settings]`
use gravity_cosmos::factory::{AU_KM, Settings, Wish};

fn main() -> Result<(), String> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let has = |word: &str| args.iter().skip(1).any(|a| a == word);
    let source = args.first().ok_or("give a settings file or seed:NUMBER")?;
    let settings = match source.strip_prefix("seed:") {
        Some(seed) => {
            let seed = seed.parse().map_err(|e| format!("seed: {e}"))?;
            Settings::generate(&format!("S{seed}"), seed, Wish { home: has("home") })?
        }
        None => Settings::read(&std::fs::read(source).map_err(|e| format!("{source}: {e}"))?)?,
    };
    if has("settings") {
        return json(&settings);
    }
    let made = settings.make()?;
    if has("json") {
        return json(&made);
    }
    let star = &made.star;
    println!(
        "{}: {:?} {:?}, {:.2} suns, {:.1} Gy, light {:.3}, {:.0} K. Water {:.2} to {:.2} au, frost {:.2} au",
        settings.name,
        star.class,
        star.stage,
        star.mass_sun,
        star.age_gy,
        star.luminosity_sun,
        star.surface_k,
        star.water_au[0],
        star.water_au[1],
        star.frost_au
    );
    println!(
        "{:<14}{:>9} {:<9} {:<11}{:>6}{:>10} {:<9}{:>5}{:>7}{:>6} |{:>8}{:>11}{:>9}{:>8}{:>6}{:>10}",
        "name",
        "au",
        "kind",
        "climate",
        "K",
        "air Pa",
        "liquid",
        "sea",
        "m/s2",
        "hold",
        "km",
        "from km",
        "orbit d",
        "day h",
        "tilt",
        "eq/pole K"
    );
    for b in &made.bodies {
        let p = made.placed(b);
        println!(
            "{:<14}{:>9.4} {:<9} {:<11}{:>6.0}{:>10.3e} {:<9}{:>5.2}{:>7.2}{:>6.0} |{:>8.0}{:>11.0}{:>9.2}{:>8.1}{:>6.0}{:>10} {:?}{}",
            if b.parent.is_some() {
                format!("  {}", b.name)
            } else {
                b.name.clone()
            },
            b.distance_m / 1e3 / AU_KM,
            format!("{:?}", b.kind),
            format!("{:?}", b.climate),
            b.mean_k,
            b.air.as_ref().map_or(0., |a| a.pressure_pa),
            b.liquid.map_or("-".into(), |l| format!("{l:?}")),
            b.sea,
            b.gravity_m_s2,
            b.limits.hold.min(99_999.),
            p.radius_m / 1e3,
            p.distance_m / 1e3,
            p.orbit_s / 86_400.,
            p.spin_s / 3600.,
            b.seasons.tilt_deg,
            format!("{:.0}/{:.0}", b.equator_k, b.pole_k),
            b.spin,
            if b.life { ", life" } else { "" }
        );
    }
    for f in made.fields() {
        println!(
            "{}: {:.0} to {:.0} km, ice {:.2}, {:.0} K",
            f.name,
            f.inner_m / 1e3,
            f.outer_m / 1e3,
            f.ice,
            f.mean_k
        );
    }
    let day = 86_400_000_000;
    made.definition(0, 365 * day)?;
    Ok(())
}
fn json(value: &impl serde::Serialize) -> Result<(), String> {
    println!(
        "{}",
        serde_json::to_string_pretty(value).map_err(|e| e.to_string())?
    );
    Ok(())
}
