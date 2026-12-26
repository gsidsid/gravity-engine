//! Finds places on a planet that are worth going to or building on.
//!
//! It only reads the finished ground, so it works for every planet
//! `Definition`, made by the factory or by hand. The result is a proposal in the
//! form of `docs/design/places.md` and changes nothing by itself.
use gravity_environment::planet::{Biome, Memo, Planet, Surface};
use gravity_spatial::Vec3;
use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Purpose {
    /// Level ground with several useful things in reach.
    Base,
    /// Wide level ground, near the equator where the spin helps a start.
    Spaceport,
    /// Level ground beside something that is rare on this planet.
    Industry,
    /// Mild, level land by water, under air.
    City,
    /// The heart of a rare kind of land, the highest or the lowest place, or a
    /// great wall.
    Sight,
}

/// What lies on the ground, as far as a survey from orbit can tell.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Find {
    Water,
    Ice,
    Sand,
    Sulfur,
    /// Rust and iron clay.
    Iron,
    /// Dark lava.
    Basalt,
    /// Bright rock that an impact threw up.
    FreshRock,
    /// Forest and rich soil.
    Growth,
    Rock,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Data {
    pub purpose: Purpose,
    /// 0 to 1, against other places of the same purpose.
    pub score: f64,
    /// What is in reach, on the ground itself first.
    pub finds: Vec<Find>,
    pub height_m: f64,
    /// Mean slope within a kilometre.
    pub slope: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub why: Option<&'static str>,
}

/// One entry in a list of places.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Interest {
    pub id: String,
    pub kind: &'static str,
    /// Latitude and longitude in degrees.
    pub at: [f64; 2],
    pub data: Data,
}

/// Places in the first look, and how many of them get a closer one.
const PLACES: usize = 6000;
const CLOSER: usize = 160;

struct Seen {
    up: Vec3,
    surface: Surface,
    find: Find,
    /// Slope over a few kilometres.
    lean: f64,
}

/// `icy`: bare ground is ice. `capped`: it has ice at its poles.
fn find(s: &Surface, [icy, capped]: [bool; 2]) -> Find {
    let c = &s.cover;
    match s.biome {
        Biome::Ocean => Find::Water,
        Biome::SeaIce | Biome::Glacier => Find::Ice,
        _ if c.snow > 0.5 || s.soil.ice > 0.5 => Find::Ice,
        // Rock is never that bright and free of rust in the cold.
        _ if (icy || capped)
            && s.soil.pale > 0.6
            && s.soil.iron < 0.4
            && s.temperature_k < 200. =>
        {
            Find::Ice
        }
        _ if c.forest + c.meadow + c.riparian > 0.5 => Find::Growth,
        _ if s.soil.sand > 0.5 => Find::Sand,
        _ if s.soil.sulfur > 0.5 => Find::Sulfur,
        _ if s.soil.iron > 0.6 => Find::Iron,
        _ if icy => Find::Ice,
        _ if s.soil.pale > 0.75 => Find::FreshRock,
        _ if s.soil.pale < 0.3 => Find::Basalt,
        _ => Find::Rock,
    }
}

/// `n` directions spread evenly.
fn around(n: usize) -> impl Iterator<Item = Vec3> {
    (0..n).map(move |i| {
        let z = 1. - (2. * i as f64 + 1.) / n as f64;
        let (s, c) = (i as f64 * 2.399_963).sin_cos();
        Vec3::new(c, s, 0.) * (1. - z * z).sqrt() + Vec3::z() * z
    })
}

/// Mean slope to six places `far_m` away.
fn slope(planet: &Planet, up: Vec3, far_m: f64, memo: &mut Memo) -> Result<f64, String> {
    let side = if up.z.abs() < 0.9 {
        Vec3::z()
    } else {
        Vec3::x()
    };
    let east = side.cross(&up).normalize();
    let north = up.cross(&east);
    let spacing = 0.2 * far_m;
    let middle = planet.view(up, spacing, memo)?.height_m;
    let mut sum = 0.;
    for i in 0..6 {
        let (s, c) = (f64::from(i) * std::f64::consts::FRAC_PI_3).sin_cos();
        let to = up + (east * c + north * s) * (far_m / planet.definition().radius_m);
        let high = planet.view(to.normalize(), spacing, memo)?.height_m;
        sum += (high - middle).abs() / far_m;
    }
    Ok(sum / 6.)
}

/// Up to `each` places for every purpose that this planet has room for, and
/// twice as many sights. `icy` tells that its bare ground is ice.
pub fn survey(planet: &Planet, icy: bool, each: usize) -> Result<Vec<Interest>, String> {
    let d = planet.definition();
    let mut memo = Memo::default();
    // Land that is alike over a hundredth of the radius counts as one.
    let wide_m = 0.01 * d.radius_m;
    let impacts = d.landform.and_then(|l| l.impacts);
    let capped = impacts.and_then(|i| i.history).is_some_and(|h| h.cap < 1.);
    let mut all = vec![];
    for up in around(PLACES) {
        let surface = planet.view(up, 0.2 * wide_m, &mut memo)?;
        all.push(Seen {
            up,
            find: find(&surface, [icy, capped]),
            surface,
            lean: slope(planet, up, wide_m, &mut memo)?,
        });
    }
    let mut shares: BTreeMap<Find, f64> = BTreeMap::new();
    for s in &all {
        *shares.entry(s.find).or_default() += 1. / PLACES as f64;
    }
    // Within a tenth of the radius: a drive, not a voyage.
    let reach = 0.1f64.cos();
    let finds = |up: Vec3, own: Find| {
        let near = all.iter().filter(|s| s.up.dot(&up) > reach);
        let mut out = vec![own];
        let more: BTreeSet<_> = near.map(|s| s.find).filter(|f| *f != own).collect();
        out.extend(more);
        out
    };
    let rare = |f: &Find| (1. - shares.get(f).copied().unwrap_or(0.)).powi(4);
    let ground_kg_m3 = d.air.layers.first().map_or(0., |l| l.density_kg_m3);
    let dry = |s: &Seen| !matches!(s.find, Find::Water) && s.surface.biome != Biome::SeaIce;
    let wet = shares.contains_key(&Find::Water);
    let level = |lean: f64, most: f64| (1. - lean / most).max(0.);

    let mut out: Vec<Interest> = vec![];
    for purpose in [
        Purpose::Spaceport,
        Purpose::City,
        Purpose::Base,
        Purpose::Industry,
    ] {
        if purpose == Purpose::City && ground_kg_m3 < 0.4 {
            continue;
        }
        // Beaches flood.
        let above = |height_m: f64| {
            if wet {
                ((height_m - 4.) / 12.).clamp(0., 1.)
            } else {
                1.
            }
        };
        let worth = |s: &Seen, height_m: f64, lean: f64, finds: &[Find]| {
            above(height_m)
                * match purpose {
                    Purpose::Spaceport => level(lean, 0.05) * (0.4 + 0.6 * s.up.xy().norm()),
                    Purpose::City => {
                        let mild = 1. - (s.surface.temperature_k - 290.).abs() / 25.;
                        let by_water = if finds.contains(&Find::Water) {
                            1.
                        } else {
                            0.3
                        };
                        let green = if finds.contains(&Find::Growth) {
                            1.
                        } else {
                            0.5
                        };
                        level(lean, 0.1) * mild.max(0.) * by_water * green
                    }
                    Purpose::Base => level(lean, 0.1) * (finds.len() as f64 / 5.).min(1.),
                    _ => {
                        let best = finds.iter().map(rare).fold(0., f64::max);
                        level(lean, 0.12) * best
                    }
                }
        };
        // A rough order first, and a closer look at the best.
        let mut rough: Vec<_> = all
            .iter()
            .filter(|s| dry(s))
            .map(|s| {
                let finds = finds(s.up, s.find);
                (worth(s, s.surface.height_m, s.lean, &finds), s, finds)
            })
            .filter(|c| c.0 > 0.)
            .collect();
        rough.sort_by(|a, b| b.0.total_cmp(&a.0));
        rough.truncate(CLOSER);
        let mut close = vec![];
        for (_, s, finds) in rough {
            let lean = slope(planet, s.up, 1000., &mut memo)?.max(s.lean);
            // Seen from afar, a beach takes on some of the height behind it.
            let own_m = planet.view(s.up, 0., &mut memo)?.height_m;
            let height_m = own_m.min(s.surface.height_m);
            close.push((worth(s, height_m, lean, &finds), s, finds));
        }
        close.sort_by(|a, b| b.0.total_cmp(&a.0));
        let mut taken: Vec<Vec3> = vec![];
        for (score, s, finds) in close {
            if taken.len() >= each || score <= 0. {
                break;
            }
            // Places of one purpose lie far apart, and none on top of another.
            let clear = taken.iter().all(|t| t.dot(&s.up) < 0.3f64.cos());
            if clear && free(&out, s.up) {
                taken.push(s.up);
                push(planet, &mut out, &mut memo, purpose, score, s, finds, None)?;
            }
        }
    }

    // Sights: the ends of what this planet has.
    let mut sights: Vec<(&Seen, f64, &'static str)> = vec![];
    let most = |of: &dyn Fn(&Seen) -> f64| {
        let land = all.iter().filter(|s| dry(s));
        land.max_by(|a, b| of(a).total_cmp(&of(b)))
    };
    let high = most(&|s| s.surface.height_m).map(|s| (s, 1., "highest place"));
    let low = most(&|s| -s.surface.height_m).map(|s| (s, 0.98, "lowest land"));
    let wall = most(&|s| s.lean).map(|s| (s, 0.99, "greatest wall"));
    sights.extend([high, low, wall].into_iter().flatten());
    for (kind, share) in &shares {
        if *share > 0.12 || *kind == Find::Water {
            continue;
        }
        // Its heart is where the most of it lies around.
        let same: Vec<_> = all.iter().filter(|s| s.find == *kind).collect();
        let around = |s: &Seen| same.iter().filter(|o| o.up.dot(&s.up) > reach).count();
        if let Some(s) = same.iter().max_by_key(|s| around(s)) {
            sights.push((*s, 0.97 - share, "heart of rare land"));
        }
    }
    sights.sort_by(|a, b| b.1.total_cmp(&a.1));
    let (mut n, others) = (0, out.len());
    for (s, score, why) in sights {
        // One may well lie beside a base, but not on another sight.
        if n < 2 * each && free(&out[others..], s.up) {
            n += 1;
            let finds = finds(s.up, s.find);
            push(
                planet,
                &mut out,
                &mut memo,
                Purpose::Sight,
                score,
                s,
                finds,
                Some(why),
            )?;
        }
    }
    Ok(out)
}

fn free(out: &[Interest], up: Vec3) -> bool {
    out.iter().all(|o| way(o.at).dot(&up) < 0.03f64.cos())
}

/// The direction of a latitude and longitude in degrees.
fn way(at: [f64; 2]) -> Vec3 {
    let [lat, lon] = at.map(f64::to_radians);
    Vec3::new(lat.cos() * lon.cos(), lat.cos() * lon.sin(), lat.sin())
}

#[allow(clippy::too_many_arguments)]
fn push(
    planet: &Planet,
    out: &mut Vec<Interest>,
    memo: &mut Memo,
    purpose: Purpose,
    score: f64,
    s: &Seen,
    finds: Vec<Find>,
    why: Option<&'static str>,
) -> Result<(), String> {
    let n = 1 + out.iter().filter(|o| o.data.purpose == purpose).count();
    let name = format!("{purpose:?}").to_lowercase();
    // A thousandth of a degree is up to 20 m: a city by the water stays dry.
    let round = |v: f64| (v.to_degrees() * 1000.).round() / 1000.;
    let at = [
        round(s.up.z.clamp(-1., 1.).asin()),
        round(s.up.y.atan2(s.up.x)),
    ];
    // Height and slope are those of the rounded place.
    let up = way(at);
    out.push(Interest {
        id: format!("{name}-{n:02}"),
        kind: "interest",
        at,
        data: Data {
            purpose,
            score: (score * 1000.).round() / 1000.,
            finds,
            height_m: planet.view(up, 0., memo)?.height_m.round(),
            slope: (slope(planet, up, 1000., memo)? * 1000.).round() / 1000.,
            why,
        },
    });
    Ok(())
}
