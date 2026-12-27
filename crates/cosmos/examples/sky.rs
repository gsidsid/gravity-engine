//! Writes what the planets of a system look like as points in the sky of one of
//! them, at the size of the game.
//!   cargo run --release -p gravity-cosmos --example sky -- examples/systems/sol.json Earth > worlds/sky.json
use gravity_cosmos::factory::{Body, Made, Settings};
use gravity_spatial::Vec3;
use serde_json::{Value, json};

/// Mean colour of the whole body in linear light.
fn colour(made: &Made, body: &Body) -> Result<[f64; 3], String> {
    const PLACES: u32 = 400;
    let ups = (0..PLACES).map(|i| {
        let z = 1. - (2. * f64::from(i) + 1.) / f64::from(PLACES);
        let (r, a) = ((1. - z * z).sqrt(), f64::from(i) * 2.399_963);
        [r * a.cos(), r * a.sin(), z]
    });
    let mut sum = [0.; 3];
    if !body.kind.has_ground() {
        let giant = made.giant(body)?;
        for up in ups {
            let c = giant.colour(up);
            (0..3).for_each(|i| sum[i] += c[i]);
        }
    } else {
        let ground = made.ground(body)?;
        let planet = ground.build()?;
        for [x, y, z] in ups {
            let soil = planet.surface(Vec3::new(x, y, z))?.soil;
            let light = soil.light();
            (0..3).for_each(|i| sum[i] += 0.3 * light[i]);
        }
        let bare = sum.map(|v| v / f64::from(PLACES));
        // Clouds, haze and air at the mean slant of light and sight on a disc.
        return Ok(match &planet.definition().veil {
            Some(veil) => veil.over(bare, [0.67; 2], |i| veil.decks[i].cover, [0., 1.]),
            None => bare,
        });
    }
    Ok(sum.map(|v| v / f64::from(PLACES)))
}

fn main() -> Result<(), String> {
    let args: Vec<_> = std::env::args().collect();
    let [_, file, home] = args.as_slice() else {
        return Err("give a system file and the name of the home planet".into());
    };
    let made = Settings::read(&std::fs::read(file).map_err(|e| e.to_string())?)?.make()?;
    let round = |v: f64| (v * 1e4).round() / 1e4;
    let row = |body: &Body| -> Result<Value, String> {
        let at = made.placed(body);
        let set = made.settings.planets.iter().find(|p| p.name == body.name);
        let set = set.ok_or("a planet without settings")?;
        Ok(json!({
            "name": body.name,
            "radius_m": at.radius_m.round(),
            "orbit": {
                "radius_m": at.distance_m.round(),
                "period_s": at.orbit_s.round(),
                "phase_deg": set.orbit.phase_deg,
            },
            "light": round(body.place.light),
            "colour": colour(&made, body)?.map(round),
        }))
    };
    let mut planets = made.bodies.iter().filter(|b| b.parent.is_none());
    let own = planets.clone().find(|b| b.name == *home);
    let own = own.ok_or(format!("no planet is called {home}"))?;
    let others: Result<Vec<_>, _> = planets
        .by_ref()
        .filter(|b| b.id != own.id)
        .map(row)
        .collect();
    let sky = json!({ "home": row(own)?, "planets": others? });
    println!("{}", serde_json::to_string_pretty(&sky).unwrap());
    Ok(())
}
