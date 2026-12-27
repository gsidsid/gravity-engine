//! Counts what the generator reaches: `census [SYSTEMS] [names]`. A feature of our own
//! solar system that never appears here depends on a value set by hand.
//! With `names` it also lists a few bodies for each of them.
use gravity_cosmos::factory::{Kind, Settings, Wish};
use gravity_environment::medium::Substance;
use std::collections::BTreeMap;

fn main() -> Result<(), String> {
    let systems = std::env::args().nth(1).map_or(Ok(200), |n| n.parse());
    let systems: u64 = systems.map_err(|_| "how many systems?")?;
    let names = std::env::args().nth(2).is_some_and(|a| a == "names");
    let workers = std::thread::available_parallelism().map_or(1, |n| n.get() as u64);
    let counts = std::thread::scope(|scope| {
        let all: Vec<_> = (0..workers)
            .map(|w| scope.spawn(move || count((w..systems).step_by(workers as usize))))
            .collect();
        let one = |w: std::thread::ScopedJoinHandle<_>| w.join().map_err(|_| "a worker failed")?;
        all.into_iter()
            .map(one)
            .collect::<Result<Vec<Count>, String>>()
    })?;
    let mut all = Count::default();
    for count in counts {
        all.grounds += count.grounds;
        for (what, n) in count.kinds {
            *all.kinds.entry(what).or_default() += n;
        }
        for (what, found) in count.features {
            all.features.entry(what).or_default().extend(found);
        }
    }
    println!("{systems} systems");
    for (what, n) in all.kinds {
        println!("{n:6}  {what}");
    }
    println!("\nof {} bodies with ground", all.grounds);
    for (what, n) in all.features {
        let some = if names {
            let step = (n.len() / 8).max(1);
            n.iter().step_by(step).take(8).cloned().collect()
        } else {
            vec![]
        };
        println!("{:6}  {what}  {}", n.len(), some.join(", "));
    }
    Ok(())
}

#[derive(Default)]
struct Count {
    kinds: BTreeMap<String, u32>,
    features: BTreeMap<&'static str, Vec<String>>,
    grounds: u32,
}

fn count(seeds: impl Iterator<Item = u64>) -> Result<Count, String> {
    let Count {
        mut kinds,
        mut features,
        mut grounds,
    } = Count::default();
    for seed in seeds {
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
            let mut add = |name: &'static str, on: bool| {
                let found = features.entry(name).or_default();
                if on {
                    found.push(body.name.clone());
                }
            };
            if let Some(veil) = &ground.veil {
                add("haze", veil.haze.is_some());
                add("two or more kinds of cloud", veil.decks.len() > 1);
                let haze = veil.haze.filter(|h| h.depth[1] > 0.02);
                let thick = haze.map_or(0., |h| h.depth[1]);
                add("air: clear", thick < 0.1);
                add("air: thin haze", (0.1..0.7).contains(&thick));
                add("air: closed by haze", thick >= 0.7);
                add(
                    "air: layer of its own",
                    haze.is_some_and(|h| h.aloft.is_some()),
                );
                add(
                    "air: hood over a pole",
                    haze.is_some_and(|h| h.poles[0].max(h.poles[1]) > 0.9),
                );
                add(
                    "air: hole over a pole",
                    haze.is_some_and(|h| h.poles[0].min(h.poles[1]) < -0.5),
                );
                let flow = veil.flow.ok_or("no winds")?;
                add("air: many belts", flow.belts > 9. && flow.uneven > 0.4);
                add("air: one great flow", flow.belts < 2.5);
                add("air: great storms", flow.storms > 2);
                add(
                    "air: aurora",
                    veil.aurora
                        .is_some_and(|a| a.glow.iter().any(|g| *g > 0.05)),
                );
                add(
                    "air: storm of dust over all",
                    veil.dust.is_some_and(|d| d.cover > 0.9),
                );
                add(
                    "air: storms of dust",
                    veil.dust.is_some_and(|d| d.cover <= 0.9),
                );
                for deck in &veil.decks {
                    add(
                        match deck.substance {
                            s if s == Substance::WATER => "clouds: water",
                            s if s == Substance::AMMONIA => "clouds: ammonia",
                            s if s == Substance::SULFURIC_ACID => "clouds: acid",
                            s if s == Substance::METHANE => "clouds: methane",
                            s if s == Substance::ETHANE => "clouds: ethane",
                            s if s == Substance::SULFUR => "clouds: sulfur",
                            s if s == Substance::SALT => "clouds: salt",
                            s if s == Substance::ROCK => "clouds: rock",
                            _ => "clouds: others",
                        },
                        true,
                    );
                }
                add(
                    "something falls to the ground",
                    veil.decks.iter().any(|d| d.lands),
                );
            }
            let land = ground.landform.ok_or("no landform")?;
            let impacts = land.impacts.ok_or("no impacts")?;
            let h = impacts.history.ok_or("no history")?;
            let hues = h.hues.is_some();
            if let Some(f) = ground.facing {
                add("facing: one side always lit", true);
                let glows = h.sea.is_some_and(|b| b.glows_k > 0.);
                add("facing: lava under the star", glows);
                let sea = h.sea.map_or(0., |b| b.freezes_k);
                add(
                    "facing: open sea in the ice",
                    !glows && sea > f.night_k && sea < f.noon_k,
                );
                add(
                    "facing: frozen air on the night side",
                    h.stains
                        .iter()
                        .flatten()
                        .any(|s| s.axis[0] < 0. && s.pale > 0.8),
                );
            }
            add("glowing sea", h.sea.is_some_and(|b| b.glows_k > 0.));
            add(
                "sea under a shell of ice",
                body.kind == Kind::Ice && body.activity > 0.3,
            );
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
    Ok(Count {
        kinds,
        features,
        grounds,
    })
}
