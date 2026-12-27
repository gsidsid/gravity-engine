//! Counts what the generator reaches: `census [SYSTEMS]`. A feature of our own
//! solar system that never appears here depends on a value set by hand.
use gravity_cosmos::factory::{Settings, Wish};
use std::collections::BTreeMap;

fn main() -> Result<(), String> {
    let systems = std::env::args().nth(1).map_or(Ok(200), |n| n.parse());
    let systems: u64 = systems.map_err(|_| "how many systems?")?;
    let mut kinds: BTreeMap<String, u32> = BTreeMap::new();
    let mut features: BTreeMap<&str, u32> = BTreeMap::new();
    let mut grounds = 0;
    let mut add =
        |name: &'static str, on: bool| *features.entry(name).or_default() += u32::from(on);
    for seed in 0..systems {
        let made = Settings::generate(&format!("S{seed}"), seed, Wish::default())?.make()?;
        for body in &made.bodies {
            let liquid = body.liquid.map_or(String::new(), |l| format!(" {l:?} sea"));
            let what = format!("{:?} {:?}{liquid}", body.kind, body.climate);
            *kinds.entry(what).or_default() += 1;
            if !body.kind.has_ground() {
                continue;
            }
            let ground = made.ground(body)?;
            grounds += 1;
            if let Some(veil) = &ground.veil {
                add("haze", veil.haze.is_some());
                add("two or more kinds of cloud", veil.decks.len() > 1);
                add(
                    "something falls to the ground",
                    veil.decks.iter().any(|d| d.lands),
                );
            }
            let land = ground.landform.ok_or("no landform")?;
            let impacts = land.impacts.ok_or("no impacts")?;
            let h = impacts.history.ok_or("no history")?;
            let hues = h.hues.is_some();
            add("craters", impacts.share > 0.);
            add("rays", h.rays > 0.);
            add("basins of dark lava", h.basins.is_some() && h.dark >= 0.);
            add("basins of bright ice", h.basins.is_some() && h.dark < 0.);
            add(
                "lava plains without basins",
                h.basins.is_none() && h.flood > 0.,
            );
            add("a renewed side", h.renewed.is_some());
            add(
                "a torn belt",
                h.faults.iter().flatten().any(|f| f.belt.is_some()),
            );
            add(
                "double ridges",
                h.faults.iter().flatten().any(|f| f.twin > 0.),
            );
            add(
                "stripes at a pole",
                h.faults.iter().flatten().any(|f| f.around.is_some()),
            );
            add("canyons", h.faults.iter().flatten().any(|f| f.ragged > 0.9));
            add(
                "winding channels",
                h.faults.iter().flatten().any(|f| f.winding > 0.9),
            );
            add("scarps", h.faults.iter().flatten().any(|f| f.depth_m < 0.));
            add("lanes", h.lanes.is_some());
            add("dimples", h.dimple_m > 0.);
            add("lava lakes", h.vents > 0.);
            add("sulfur", h.sulfur > 0.);
            add("polar caps", h.cap < 1.);
            add("cut caps", h.cap < 1. && h.cut > 0.);
            add("giant crater", h.giant_m > 0.);
            add("bright fresh ice", h.splash > 0.);
            add("tar belt", h.stains.iter().flatten().any(|s| s.belt));
            add(
                "stained side or pole",
                h.stains.iter().flatten().any(|s| !s.belt),
            );
            add("volcanoes", land.volcanoes.is_some());
            add("dunes", land.dunes.is_some());
            add("gullies", land.erosion > 0.);
            add("materials", hues);
        }
    }
    println!("{systems} systems");
    for (what, n) in kinds {
        println!("{n:6}  {what}");
    }
    println!("\nof {grounds} bodies with ground");
    for (what, n) in features {
        println!("{n:6}  {what}");
    }
    Ok(())
}
