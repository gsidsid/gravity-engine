//! Weather systems. A storm is computed from the seed, a place and a whole
//! number of microseconds. Nothing is stored or stepped, so every ship, client,
//! forecast and replay finds the same storms at the same instant.
//!
//! Space is divided into cubes that drift with the prevailing wind. In each
//! lifetime a cube that holds a piece of the surface may form one storm. The
//! biome under its centre at birth decides which kind, how often and how
//! severe. It grows from nothing and fades to nothing, so no value jumps when
//! one storm replaces another.
use super::{
    Biome, Blows, Chart, FINE_M, Kind, Planet, StormKind, fade, kinds, noise, rotate,
    weather::rotate_x,
};
use crate::medium::Substance;
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, f64::consts::TAU, sync::Arc};

/// One kind of storm that a biome allows.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Chance {
    pub kind: Kind,
    /// Probability that a storm of this kind forms in one place in one
    /// lifetime. The odds of one biome add up to one at most.
    pub odds: f64,
    /// Lowest and highest severity, 0 to 1. Mild storms are more common.
    pub severity: [f64; 2],
}

/// A storm placed by the author, for a scenario or an event.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Placed {
    pub kind: Kind,
    pub severity: f64,
    /// Unit direction of the centre at `from_us`, in the rotating body frame.
    pub direction: [f64; 3],
    pub radius_m: f64,
    /// Speed of the centre over the ground, east and north.
    #[serde(default)]
    pub drift_m_s: [f64; 2],
    pub from_us: i64,
    pub until_us: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Systems {
    /// Mean distance between places where a storm can form. A storm has a
    /// radius of 0.2 to 0.5 times this distance.
    pub spacing_m: f64,
    pub lifetime_s: f64,
    /// Length of the largest gusts that shake a ship.
    pub turbulence_m: f64,
    /// A biome that is not listed never forms a storm. One can still drift in.
    pub biomes: BTreeMap<Biome, Vec<Chance>>,
    #[serde(default)]
    pub placed: Vec<Placed>,
    /// Every kind of storm that this planet knows.
    #[serde(default = "kinds::usual", with = "kinds::stored")]
    pub kinds: Vec<StormKind>,
}

/// A storm at one instant. Directions are in the rotating body frame.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Storm {
    /// Stable over the life of the storm. It fits a JavaScript number.
    pub id: u64,
    pub kind: Kind,
    /// Peak severity over its life, 0 to 1.
    pub severity: f64,
    /// Present fraction of the peak, 0 to 1.
    pub strength: f64,
    /// Fraction of its life that has passed, 0 to 1.
    pub age: f64,
    pub direction: [f64; 3],
    pub radius_m: f64,
    pub top_m: f64,
    /// East, up and south over the ground.
    pub velocity_m_s: [f64; 3],
    pub from_us: i64,
    pub until_us: i64,
    /// Its place in `Systems::kinds`.
    #[serde(skip)]
    row: usize,
    #[serde(skip)]
    turn: f64,
    #[serde(skip)]
    heading: f64,
}

/// One flash. For sight and sound only: it does no damage.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Strike {
    pub storm: u64,
    pub at_us: i64,
    /// Unit direction of the point on the ground, body frame.
    pub direction: [f64; 3],
    pub base_m: f64,
    pub strength: f64,
}

/// Cover from nearby storms. Wet systems set a weighted height for
/// the bank, including its thinner outskirts beyond the rain.
#[derive(Default)]
pub(super) struct Shroud {
    pub cover: f64,
    pub strength: f64,
    sum_m: f64,
    weight: f64,
}

impl Shroud {
    fn include(&mut self, kind: &StormKind, top_m: f64, share: f64) {
        self.cover = self.cover.max(kind.cloud * share);
        if kind.wet() {
            self.strength = self.strength.max(share);
            let part = share.powi(4);
            self.weight += part;
            self.sum_m += part * top_m;
        }
    }
    pub fn top_m(&self) -> f64 {
        if self.weight > 0. {
            self.sum_m / self.weight
        } else {
            0.
        }
    }
}

/// Effect of all storms at one point.
#[derive(Default)]
pub(super) struct Mix {
    pub wind: [f64; 3],
    /// Downburst wind, which already slows to zero at the ground.
    pub burst: [f64; 3],
    /// Water that falls, as mm/h at the melting point, by storms that carry it.
    pub showers_mm_h: f64,
    pub snow_mm_h: f64,
    pub dust_kg_m3: f64,
    pub turbulence: f64,
    pub severity: f64,
    /// Strength of the tallest thunderstorm.
    pub tower: f64,
    pub cloud_top_m: f64,
    /// The strength of the storm at the observer governs falling water.
    pub local: Shroud,
    /// The same storm seen in full, even when viewed from above.
    pub column: Shroud,
    pub kind: Option<Kind>,
}

/// How far around a storm on a globe its clouds thin out.
const RING_M: f64 = 14_000.;

/// A birthplace never changes, so what the land there allows is worked out once.
fn spot(origin: Vec3) -> [u64; 3] {
    [origin.x, origin.y, origin.z].map(f64::to_bits)
}

/// The kinds of storm that a climate allows at one place and time.
pub(super) type Odds = Arc<[Chance]>;

impl Systems {
    /// Weather for an Earth-like planet. Change the table for other worlds.
    pub fn temperate(spacing_m: f64) -> Self {
        use Biome::*;
        type Row = (Biome, &'static [(Kind, f64, f64, f64)]);
        let table: [Row; 10] = [
            (
                Ocean,
                &[
                    (Kind::Rain, 0.25, 0.1, 0.8),
                    (Kind::Thunder, 0.08, 0.3, 1.),
                    (Kind::Gale, 0.12, 0.2, 1.),
                ],
            ),
            (
                Coast,
                &[
                    (Kind::Rain, 0.25, 0.1, 0.8),
                    (Kind::Thunder, 0.05, 0.3, 0.9),
                    (Kind::Gale, 0.1, 0.2, 0.9),
                ],
            ),
            (
                SeaIce,
                &[(Kind::Snow, 0.3, 0.1, 0.9), (Kind::Gale, 0.15, 0.2, 1.)],
            ),
            (
                Dune,
                &[(Kind::Dust, 0.35, 0.1, 1.), (Kind::Gale, 0.1, 0.1, 0.7)],
            ),
            (
                Steppe,
                &[
                    (Kind::Rain, 0.15, 0.1, 0.6),
                    (Kind::Dust, 0.12, 0.1, 0.7),
                    (Kind::Thunder, 0.1, 0.3, 1.),
                ],
            ),
            (
                Woodland,
                &[(Kind::Rain, 0.3, 0.1, 0.8), (Kind::Thunder, 0.06, 0.2, 0.8)],
            ),
            (
                Rainforest,
                &[(Kind::Rain, 0.4, 0.2, 1.), (Kind::Thunder, 0.2, 0.3, 1.)],
            ),
            (
                Tundra,
                &[(Kind::Snow, 0.3, 0.1, 0.8), (Kind::Gale, 0.12, 0.2, 0.9)],
            ),
            (
                Alpine,
                &[
                    (Kind::Snow, 0.3, 0.1, 1.),
                    (Kind::Gale, 0.15, 0.2, 1.),
                    (Kind::Thunder, 0.05, 0.2, 0.8),
                ],
            ),
            (
                Glacier,
                &[(Kind::Snow, 0.35, 0.2, 1.), (Kind::Gale, 0.2, 0.2, 1.)],
            ),
        ];
        Self {
            spacing_m,
            lifetime_s: 5400.,
            turbulence_m: 600.,
            biomes: table
                .into_iter()
                .map(|(biome, list)| {
                    let list = list.iter().map(|&(kind, odds, low, high)| Chance {
                        kind,
                        odds,
                        severity: [low, high],
                    });
                    (biome, list.collect())
                })
                .collect(),
            placed: vec![],
            kinds: kinds::usual(),
        }
    }

    pub(super) fn flashes(&self, kind: Kind) -> bool {
        self.row(kind).is_some_and(|i| self.kinds[i].lightning > 0.)
    }
    fn row(&self, kind: Kind) -> Option<usize> {
        self.kinds.iter().position(|k| k.name == kind)
    }

    pub(super) fn validate(&self, radius_m: f64) -> Result<(), String> {
        if !(500. ..=2e6).contains(&self.spacing_m)
            || self.spacing_m > radius_m * 0.5
            || !(60. ..=1e7).contains(&self.lifetime_s)
            || !(50. ..=5000.).contains(&self.turbulence_m)
            || self.placed.len() > 64
        {
            return Err("invalid storm spacing, lifetime, gust length or count".into());
        }
        kinds::validate(&self.kinds)?;
        let named = self.biomes.values().flatten().map(|c| c.kind);
        for kind in named.chain(self.placed.iter().map(|p| p.kind)) {
            if self.row(kind).is_none() {
                return Err(format!("unknown kind of storm: {kind:?}"));
            }
        }
        let range = |[low, high]: [f64; 2]| (0. ..=1.).contains(&low) && (low..=1.).contains(&high);
        for (biome, list) in &self.biomes {
            if list.len() > 8
                || list
                    .iter()
                    .any(|c| !(0. ..=1.).contains(&c.odds) || !range(c.severity))
                || list.iter().map(|c| c.odds).sum::<f64>() > 1. + 1e-9
            {
                return Err(format!("invalid storm odds or severity for {biome:?}"));
            }
        }
        for s in &self.placed {
            if !(0. ..=1.).contains(&s.severity)
                || !(0.999999..=1.000001).contains(&Vec3::from(s.direction).norm_squared())
                || !(100. ..=radius_m * 0.5).contains(&s.radius_m)
                || !(0. ..=200.).contains(&s.drift_m_s[0].hypot(s.drift_m_s[1]))
                || s.until_us.checked_sub(s.from_us).is_none_or(|d| d <= 0)
            {
                return Err("invalid placed storm".into());
            }
        }
        Ok(())
    }
}

/// SplitMix64 finalizer over a running state.
fn stir(state: u64, value: u64) -> u64 {
    let mut z = (state ^ value).wrapping_add(0x9e37_79b9_7f4a_7c15);
    z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
    z ^ (z >> 31)
}
/// Independent values in 0..1 from one key.
fn draw(key: u64, index: u64) -> f64 {
    (stir(key, index + 1) >> 11) as f64 / (1u64 << 53) as f64
}
fn seconds(us: i64) -> f64 {
    us as f64 * 1e-6
}
/// Growth over the first fifth of a life and decay over the last quarter.
fn envelope(age: f64) -> f64 {
    fade(age / 0.2) * fade((1. - age) / 0.25)
}

impl Planet {
    /// Body direction to the frame that drifts with the prevailing wind.
    pub(super) fn drift(&self, body: Vec3, t: i64) -> Vec3 {
        let (c, r) = (&self.spec.climate, self.spec.radius_m);
        let s = seconds(t);
        rotate_x(
            rotate(body, -s * c.wind_east_m_s / r),
            s * c.wind_north_m_s / r,
        )
    }
    fn settle(&self, drifting: Vec3, t: i64) -> Vec3 {
        let (c, r) = (&self.spec.climate, self.spec.radius_m);
        let s = seconds(t);
        rotate(
            rotate_x(drifting, -s * c.wind_north_m_s / r),
            s * c.wind_east_m_s / r,
        )
    }

    /// Storms whose edge is within `reach_m` of a place on the ground, for a
    /// weather radar, a forecast or distant clouds. `direction` is a unit
    /// vector in the rotating body frame. The order is stable.
    pub fn storms(&self, direction: Vec3, reach_m: f64, t: i64) -> Result<Vec<Storm>, String> {
        let body = Chart::new(direction, self.spec.radius_m)?.up;
        let Some(w) = &self.spec.weather else {
            return Ok(vec![]);
        };
        if !(0. ..=8. * w.spacing_m).contains(&reach_m) {
            return Err("storm search is limited to eight times their spacing".into());
        }
        let mut found = vec![];
        self.each_storm(body, reach_m, t, |s, _| found.push(s));
        found.sort_by_key(|s| s.id);
        Ok(found)
    }

    /// Visit storms and the distance from `body` to each centre.
    fn each_storm(&self, body: Vec3, reach: f64, t: i64, mut visit: impl FnMut(Storm, f64)) {
        let d = &self.spec;
        let Some(w) = &d.weather else { return };
        if d.air.layers.is_empty() {
            return;
        }
        let (radius, size) = (d.radius_m, w.spacing_m);
        for (i, p) in w.placed.iter().enumerate() {
            if !(p.from_us..p.until_us).contains(&t) {
                continue;
            }
            let start = Vec3::from(p.direction).normalize();
            let Ok(chart) = Chart::new(start, radius) else {
                continue;
            };
            let s = seconds(t - p.from_us);
            let [east, north] = p.drift_m_s;
            let center = chart.direction(east * s, -north * s);
            let away = (center - body).norm() * radius;
            if away > p.radius_m + reach {
                continue;
            }
            let age = (t - p.from_us) as f64 / (p.until_us - p.from_us) as f64;
            let id = stir(u64::from(d.climate.seed) ^ 0x706c_6163_6564, i as u64) >> 11;
            let Some(row) = w.row(p.kind) else { continue };
            let storm = self.describe(w, id, row, p.severity, age, center, start.z, p.radius_m);
            visit(
                Storm {
                    velocity_m_s: [east, 0., -north],
                    from_us: p.from_us,
                    until_us: p.until_us,
                    ..storm
                },
                away,
            );
        }
        if w.biomes.is_empty() && d.globe.is_none() {
            return;
        }
        let life = (w.lifetime_s * 1e6) as i64;
        let here = self.drift(body, t) * radius;
        // A centre lies within half a cube of the surface and a storm reaches
        // half a cube, so the neighbouring cubes hold every storm overhead.
        let span = 1 + (reach / size).ceil() as i64;
        let home = here.map(|v| (v / size).floor() as i64);
        // Where valleys make the mountains, the largest ones say enough, and
        // each smaller size costs several times more at a new place.
        let ridged = d.landform.is_some_and(|l| l.ridged);
        let rough = if ridged {
            (0.25 * d.range_m).max(500.)
        } else {
            500.
        };
        for x in home.x - span..=home.x + span {
            for y in home.y - span..=home.y + span {
                for z in home.z - span..=home.z + span {
                    let place = [x, y, z]
                        .iter()
                        .fold(u64::from(d.climate.seed), |k, &v| stir(k, v as u64));
                    let phase = (draw(place, 0) * life as f64) as i64;
                    let Some(shifted) = t.checked_add(phase) else {
                        continue;
                    };
                    let turn = shifted.div_euclid(life);
                    let id = stir(place, turn as u64) >> 11;
                    let jitter = Vec3::new(draw(id, 0), draw(id, 1), draw(id, 2));
                    let raw = (Vec3::new(x as f64, y as f64, z as f64) + jitter) * size;
                    let shell = raw.norm();
                    if (shell - radius).abs() >= 0.5 * size {
                        continue;
                    }
                    let center = raw / shell;
                    let away = (center * radius - here).norm();
                    let extent = size * (0.2 + 0.3 * draw(id, 3));
                    if away > extent + reach {
                        continue;
                    }
                    let gone = shifted.rem_euclid(life);
                    let Some(born) = t.checked_sub(gone) else {
                        continue;
                    };
                    let origin = self.settle(center, born);
                    let mut pick = draw(id, 4);
                    // A biome needs no gullies, only the large form.
                    let own;
                    let list = if d.globe.is_some() {
                        // On a globe the climate decides, without a table.
                        let odds = || self.chances(origin, born).ok();
                        let Some(born) = self.odds.at(spot(origin), odds) else {
                            continue;
                        };
                        own = born;
                        &own[..]
                    } else {
                        let biome = self.births.at(spot(origin), || {
                            self.kept.lend(|memo| self.classify(origin, rough, memo)).1
                        });
                        w.biomes.get(&biome).map_or(&[][..], |v| v)
                    };
                    let chosen = list.iter().find(|c| {
                        pick -= c.odds;
                        pick < 0.
                    });
                    let Some(c) = chosen else { continue };
                    let [low, high] = c.severity;
                    let severity = low + (high - low) * draw(id, 5).powi(2);
                    let age = gone as f64 / life as f64;
                    let now = self.settle(center, t);
                    let Some(row) = w.row(c.kind) else { continue };
                    let storm = self.describe(w, id, row, severity, age, now, origin.z, extent);
                    let [east, north] = self.prevailing(now, t);
                    visit(
                        Storm {
                            velocity_m_s: [east, 0., -north],
                            from_us: born,
                            until_us: born.saturating_add(life),
                            ..storm
                        },
                        away,
                    );
                }
            }
        }
    }

    /// East and north speed over the ground of the frame that carries storms.
    fn prevailing(&self, body: Vec3, t: i64) -> [f64; 2] {
        let (c, r) = (&self.spec.climate, self.spec.radius_m);
        let Ok(chart) = Chart::new(body, r) else {
            return [0.; 2];
        };
        // The derivative of `settle` for a fixed drifting direction.
        let node = rotate(Vec3::y(), seconds(t) * c.wind_east_m_s / r);
        let v = (Vec3::z() * c.wind_east_m_s - node * c.wind_north_m_s).cross(&body);
        [v.dot(&chart.east), -v.dot(&chart.south)]
    }

    #[allow(clippy::too_many_arguments)]
    fn describe(
        &self,
        w: &Systems,
        id: u64,
        row: usize,
        severity: f64,
        age: f64,
        center: Vec3,
        latitude: f64,
        radius_m: f64,
    ) -> Storm {
        let kind = &w.kinds[row];
        let spin = self.spec.spin_rad_s * latitude;
        Storm {
            id,
            kind: kind.name,
            severity,
            strength: envelope(age),
            age,
            direction: center.into(),
            radius_m,
            row,
            top_m: kind.top * self.spec.climate.mixing_height_m,
            velocity_m_s: [0.; 3],
            from_us: 0,
            until_us: 0,
            // Winds circle a low in the direction that the planet turns there.
            turn: if spin != 0. {
                spin.signum()
            } else if draw(id, 6) < 0.5 {
                -1.
            } else {
                1.
            },
            heading: draw(id, 7) * TAU,
        }
    }

    /// Lightning that strikes the ground in a time span of up to a minute.
    pub fn lightning(
        &self,
        direction: Vec3,
        reach_m: f64,
        from_us: i64,
        until_us: i64,
    ) -> Result<Vec<Strike>, String> {
        const SLOT: i64 = 500_000;
        let Some(kinds) = self.spec.weather.as_ref().map(|w| &w.kinds) else {
            return Ok(vec![]);
        };
        if until_us
            .checked_sub(from_us)
            .is_none_or(|d| !(0..=60_000_000).contains(&d))
        {
            return Err("lightning is limited to one minute per query".into());
        }
        let mut out = vec![];
        for slot in from_us.div_euclid(SLOT)..=until_us.div_euclid(SLOT) {
            let Some(start) = slot.checked_mul(SLOT) else {
                continue;
            };
            for s in self.storms(direction, reach_m, start)? {
                let key = stir(s.id ^ 0x006c_6967_6874, slot as u64);
                let force = s.severity * s.strength;
                // At most one strike each half second, and none in weak cells.
                let often = kinds[s.row].lightning;
                if draw(key, 0) >= 0.45 * often * fade((force - 0.1) / 0.7) {
                    continue;
                }
                let at_us = start + (draw(key, 1) * SLOT as f64) as i64;
                if !(from_us..until_us).contains(&at_us) {
                    continue;
                }
                let (sin, cos) = (draw(key, 2) * TAU).sin_cos();
                let r = 0.6 * s.radius_m * draw(key, 3).sqrt();
                let chart = Chart::new(s.direction.into(), self.spec.radius_m)?;
                out.push(Strike {
                    storm: s.id,
                    at_us,
                    direction: chart.direction(r * cos, r * sin).into(),
                    base_m: 0.12 * s.top_m,
                    strength: force * (0.4 + 0.6 * draw(key, 4)),
                });
            }
        }
        out.sort_by_key(|s| (s.at_us, s.storm));
        Ok(out)
    }

    /// `height` is above the ground, `altitude` above the reference sphere.
    /// Dust storms and gales blow `along` the wind of the place, east and south,
    /// or each its own way without it.
    pub(super) fn storm_mix(
        &self,
        body: Chart,
        height: f64,
        altitude: f64,
        along: Option<[f64; 2]>,
        t: i64,
    ) -> Mix {
        let mut m = Mix::default();
        let (mut clear, mut shake, mut worst) = (1., 0., 0.);
        let Some(kinds) = self.spec.weather.as_ref().map(|w| &w.kinds) else {
            return m;
        };
        let ring = if self.spec.globe.is_some() {
            RING_M
        } else {
            0.
        };
        self.each_storm(body.up, ring, t, |s, away| {
            // A storm shows long before it arrives and stays in sight after it.
            let depth = 1. - fade(altitude / s.top_m);
            let mut column = s.strength;
            if ring > 0. {
                let inner = 0.4 * s.radius_m;
                let near = 1. - fade((away - inner) / (s.radius_m + ring - inner));
                let spread = near * s.strength;
                let mature = fade(4. * s.severity);
                let kind = &kinds[s.row];
                m.local.include(kind, s.top_m, spread * depth * mature);
                // A deep tower takes as long to build as to dissipate.
                // The wind and rain retain their faster initial rise.
                column = fade(s.age / 0.25) * fade((1. - s.age) / 0.25);
                m.column.include(kind, s.top_m, near * column * mature);
            }
            let x = away / s.radius_m;
            let bump = (1. - x * x).max(0.).powi(2);
            let k = &kinds[s.row];
            let force = s.severity * s.strength;
            let level = force * bump * depth;
            if k.lightning > 0. {
                // A thunderhead's anvil still spreads above the same
                // cells when the observer has cleared the storm.
                let strength = if ring > 0. {
                    column * s.severity
                } else {
                    force * depth
                };
                m.tower = m.tower.max(strength * fade(bump * 6.));
            }
            if level <= 0. {
                return;
            }
            // Offset of this point from the centre, east and south.
            let gap = (body.up - Vec3::from(s.direction)) * self.spec.radius_m;
            let (e, z) = (gap.dot(&body.east), gap.dot(&body.south));
            match k.blows {
                Blows::Round => {
                    // The peak of 3.494 x (1 - x^2)^2 is one.
                    let v = k.wind_m_s * force * depth * 3.4939 * bump * s.turn / s.radius_m;
                    m.wind[0] += v * z;
                    m.wind[2] -= v * e;
                }
                Blows::Along => {
                    let [east, south] = along.unwrap_or([s.heading.cos(), s.heading.sin()]);
                    m.wind[0] += k.wind_m_s * level * east;
                    m.wind[2] += k.wind_m_s * level * south;
                }
                Blows::Down => {
                    let core = (0.3 * s.radius_m).min(2500.);
                    let [out, up] = downburst(e.hypot(z), height, core, k.wind_m_s * force);
                    let r = e.hypot(z).max(1e-6);
                    let hold = bump * depth;
                    m.burst[0] += out * hold * e / r;
                    m.burst[1] += up * hold;
                    m.burst[2] += out * hold * z / r;
                }
            }
            m.showers_mm_h += k.showers_mm_h * level * level;
            m.snow_mm_h += k.snow_mm_h * level.powf(1.5);
            m.dust_kg_m3 += k.dust_kg_m3 * level * level;
            shake += (k.gusts_m_s * level).powi(2);
            // Cloud covers the sky before the wind arrives.
            if ring == 0. {
                m.local.cover = m.local.cover.max(k.cloud * fade(force * bump * 4.));
            }
            clear *= 1. - level;
            if level > worst {
                worst = level;
                m.kind = Some(s.kind);
                m.cloud_top_m = s.top_m;
            }
        });
        m.turbulence = shake.sqrt();
        m.severity = 1. - clear;
        m
    }

    /// Gusts of three sizes with a root mean square of about one, east, up and
    /// south. They are fixed in the drifting air, so a fast ship meets them
    /// faster than a slow one.
    pub(super) fn eddies(&self, drifting: Vec3, height: f64, t: i64, size: f64) -> [f64; 3] {
        let base = drifting * (self.spec.radius_m + height);
        let mut out = [0.; 3];
        for (scale, share, pace) in [(1., 0.80, 47.), (0.32, 0.50, 19.), (0.11, 0.33, 7.)] {
            let p = base / (size * scale);
            // The pattern changes slowly while the wind carries it.
            let (a, b) = (seconds(t) / pace).sin_cos();
            for (i, v) in out.iter_mut().enumerate() {
                let shift = Vec3::new(17.3 * i as f64 + 0.7 * a, 5.1 + 0.7 * b, 3.9 * i as f64);
                *v += share * GAIN * noise(&self.weather, p + shift);
            }
        }
        out
    }

    /// Water and snow that the weather of the last hours has left on open
    /// ground. Rain and thaw add water. Snow melts in warm air, and in frost where
    /// the sun is strong. Runoff, wind, dry air, warmth and sun take water away. `sun_w_m2` is clear sunlight on level ground now, and
    /// clouds weaken it. The answer depends on place, time and sun alone, so a
    /// paused or replayed frame gets the same one. This samples the weather 32
    /// times. Call it per place, not per ship and tick.
    pub fn ground_weather(&self, direction: Vec3, t: i64, sun_w_m2: f64) -> Result<Ground, String> {
        self.ground_weather_with(direction, t, sun_w_m2, |_, _| {})
    }

    /// Integrate the same history with a local correction to each weather
    /// sample. The sampler receives height above the reference sphere.
    pub fn ground_weather_with(
        &self,
        direction: Vec3,
        t: i64,
        sun_w_m2: f64,
        mut adjust: impl FnMut(f64, &mut super::Weather),
    ) -> Result<Ground, String> {
        const SAMPLES: i64 = 32;
        if !(0. ..=1e5).contains(&sun_w_m2) {
            return Err("sunlight outside limits".into());
        }
        let chart = Chart::new(direction, self.spec.radius_m)?;
        let mut left = Ground::default();
        let Some(w) = &self.spec.weather else {
            return Ok(left);
        };
        let Some(rain) = self.spec.medium().condensate else {
            return Ok(left);
        };
        let ease = Substance::WATER.fusion_j_kg / rain.fusion_j_kg;
        let heavy = rain.liquid_kg_m3 / Substance::WATER.liquid_kg_m3;
        // The exact height matters little here, and it is dear at a new place.
        let spacing = if self.spec.globe.is_some() {
            250.
        } else {
            FINE_M
        };
        let ground = self.kept.lend(|memo| self.sample(chart.up, spacing, memo));
        let given = self.spec.globe.map(|_| ground.height_m);
        let position = chart.up * (self.spec.radius_m + ground.height_m + 2.);
        // The newest sample covers seconds and the oldest many minutes.
        let edge = |k: i64| w.lifetime_s * 2. * (k as f64 / SAMPLES as f64).powi(2);
        let mut snow_mm = 0.;
        for k in (0..SAMPLES).rev() {
            // Fixed ages keep the result continuous in time, and so does the low
            // weight of the oldest.
            let (new, old) = (edge(k), edge(k + 1));
            let Some(at) = t.checked_sub((0.5e6 * (new + old)) as i64) else {
                continue;
            };
            let hours = (old - new) / 3600.;
            let weight = (4. * (1. - (k as f64 + 0.5) / SAMPLES as f64)).min(1.) * hours;
            let inertial = rotate(position, seconds(at) * self.spec.spin_rad_s);
            let (air, mut now) = self.observe_over(inertial, at, given)?;
            if air.density_kg_m3 == 0. {
                return Ok(Ground::default());
            }
            adjust(ground.height_m + 2., &mut now);
            let above = now.temperature_k - rain.melt_k;
            let speed = now.wind_m_s[0].hypot(now.wind_m_s[2]);
            let shine = 0.7 * sun_w_m2 * (1. - 0.75 * now.cloud);
            // Lying snow keeps two fifths of the sunlight. It melts in frost too,
            // once that is more than it radiates and loses to colder air.
            let glow = 60. * (rain.melt_k / Substance::WATER.melt_k).powi(4);
            let held =
                0.4 * shine - glow * (1. - 0.8 * now.cloud) + (4. + 2. * speed) * above.min(0.);
            let lit = held.max(0.) * 3600. / rain.fusion_j_kg;
            snow_mm += now.snow_mm_h * weight;
            let thaw = ((0.3 * ease * above.max(0.) + lit) / heavy * hours).min(snow_mm);
            snow_mm -= thaw;
            left.water_mm += now.rain_mm_h * weight + thaw;
            // More than a millimetre runs off or sinks in within minutes.
            left.water_mm =
                left.water_mm.min(1.) + (left.water_mm - 1.).max(0.) * (-hours / 0.2).exp();
            let light = shine * 3600. / rain.evaporation_j_kg;
            left.water_mm -=
                ((drying(&now, &rain, speed) + light) / heavy * hours).min(left.water_mm);
        }
        left.wet = (left.water_mm / 0.5).min(1.);
        // Fresh snow is ten times as deep as its water.
        left.snow_m = snow_mm * 0.01;
        if self.spec.globe.is_some() {
            left.pack = self.pack(chart.up, &self.climate_at(chart.up)?, t);
            left.snow_m = left.snow_m.max(left.pack.at(ground.height_m));
        }
        Ok(left)
    }
}

/// What the weather has left on open ground.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
pub struct Ground {
    /// 0 is dry, 1 is covered by a film.
    pub wet: f64,
    /// More than about 1 mm stands in puddles.
    pub water_mm: f64,
    pub snow_m: f64,
    /// Snow of the cold season on the land around, which `snow_m` includes.
    pub pack: Pack,
}

/// Snow that lies deeper the higher the land is.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
pub struct Pack {
    /// Where all of it lies.
    pub depth_m: f64,
    /// Heights above the sea at which it begins and at which all of it lies.
    pub from_m: f64,
    pub full_m: f64,
}

impl Pack {
    pub fn at(&self, height_m: f64) -> f64 {
        if self.depth_m == 0. {
            return 0.;
        }
        self.depth_m * fade((height_m - self.from_m) / (self.full_m - self.from_m))
    }
}

/// Liquid that moving air takes from a wet surface at air temperature, in
/// kg/m² each hour.
fn drying(now: &super::Weather, rain: &Substance, speed: f64) -> f64 {
    let [a, b] = rain.over_liquid;
    let most = 60. * rain.scale();
    let c = (now.temperature_k - rain.melt_k).clamp(-most, most);
    let full = rain.triple_pa * (a * c / (b + c)).exp() / (rain.gas_constant * now.temperature_k);
    // Film of 5 + 4 v W/(m² K), over the heat capacity of a cubic metre of air.
    // Their quotient, a speed, is taken as equal in other gases.
    (1. - now.humidity) * full * (5. + 4. * speed) / 1200. * 3600.
}

/// Scales the noise to a root mean square of one. Measured by a test.
const GAIN: f64 = 3.6;

/// Outflow and vertical speed of a downburst (Oseguera and Bowles, 1988) with
/// a peak outflow of `peak`. The field has no divergence.
pub fn downburst(r: f64, height: f64, core: f64, peak: f64) -> [f64; 2] {
    let deep = (0.12 * core).min(300.);
    let film = 0.1 * deep;
    // Peak of the profile below for `film` equal to a tenth of `deep`.
    let rate = peak / (0.222_33 * core);
    let x2 = (r / core).powi(2);
    let shape = (-height / deep).exp() - (-height / film).exp();
    let ring = if x2 < 1e-8 {
        0.5 * r
    } else {
        -(-x2).exp_m1() * core * core / (2. * r)
    };
    let sink = deep * -(-height / deep).exp_m1() - film * -(-height / film).exp_m1();
    [rate * ring * shape, -rate * (-x2).exp() * sink]
}
