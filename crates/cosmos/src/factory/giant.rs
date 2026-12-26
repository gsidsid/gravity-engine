//! The world step for planets without ground: what their clouds look like
//! follows from warmth, heat from below, spin and weight.
use super::{Body, Kind, Made, Spin, chance};
use gravity_environment::giant::{Giant, Great};
use rand::Rng;

const STEFAN: f64 = 5.670_374e-8;
const JUPITER_EARTHS: f64 = 317.83;
type V = [f64; 3];

/// Which clouds lie on top at each warmth: kelvin, belts, zones and storms, as
/// a picture shows them.
const CLOUDS: [(f64, V, V, V); 9] = [
    // Methane swallows red light over deep, bluish clouds: Uranus, Neptune.
    (45., [0.22, 0.38, 0.8], [0.42, 0.62, 0.92], [0.9, 0.95, 1.]),
    (
        72.,
        [0.32, 0.55, 0.82],
        [0.55, 0.78, 0.92],
        [0.9, 0.95, 0.98],
    ),
    // Ammonia, browned by sunlight where it sinks: Jupiter, Saturn.
    (
        92.,
        [0.68, 0.53, 0.34],
        [0.93, 0.85, 0.66],
        [0.96, 0.92, 0.84],
    ),
    (
        130.,
        [0.6, 0.38, 0.23],
        [0.93, 0.88, 0.79],
        [0.97, 0.94, 0.88],
    ),
    // White clouds of water.
    (
        210.,
        [0.62, 0.69, 0.76],
        [0.96, 0.97, 0.97],
        [0.99, 0.99, 0.99],
    ),
    (
        330.,
        [0.48, 0.6, 0.73],
        [0.9, 0.93, 0.96],
        [0.98, 0.98, 0.99],
    ),
    // Too warm for any cloud: clear, deep and blue.
    (480., [0.1, 0.2, 0.42], [0.2, 0.36, 0.62], [0.5, 0.63, 0.78]),
    // Sodium and potassium swallow nearly all light.
    (
        1000.,
        [0.13, 0.1, 0.14],
        [0.27, 0.21, 0.24],
        [0.38, 0.3, 0.3],
    ),
    // Clouds of rock and iron.
    (
        1600.,
        [0.4, 0.28, 0.22],
        [0.64, 0.53, 0.45],
        [0.7, 0.61, 0.54],
    ),
];

/// From the numbers of a picture to shares of light.
fn light(picture: V) -> V {
    picture.map(|v| v.powf(2.2))
}

fn clouds(k: f64) -> [V; 3] {
    let i = CLOUDS.iter().rposition(|c| c.0 <= k).unwrap_or(0);
    let (a, b) = (CLOUDS[i], CLOUDS[(i + 1).min(CLOUDS.len() - 1)]);
    let t = if b.0 > a.0 {
        ((k - a.0) / (b.0 - a.0)).clamp(0., 1.)
    } else {
        0.
    };
    // Each kind of cloud forms within a narrow range.
    let t = t * t * (3. - 2. * t);
    [(a.1, b.1), (a.2, b.2), (a.3, b.3)]
        .map(|(a, b)| light(std::array::from_fn(|c| a[c] + (b[c] - a[c]) * t)))
}

impl Made {
    /// The clouds of a planet without ground.
    pub fn giant(&self, body: &Body) -> Result<Giant, String> {
        if body.kind.has_ground() {
            return Err(format!("{} has ground", body.name));
        }
        let mut dice = chance(self.settings.seed, body.id, "clouds");
        let earths = body.mass_kg / super::EARTH_KG;
        let big = body.radius_m / 6.99e7;
        // Heat left from the start. What knocks a planet over also stirs it, and
        // it has given its heat away early: Uranus.
        let knocked = (60. ..120.).contains(&body.tilt_deg);
        let below_w_m2 = 6. * (earths / JUPITER_EARTHS).powf(1.4) / (big * big)
            * (4.5 / self.star.age_gy.max(0.05)).powf(1.25)
            * if knocked { 0.06 } else { 1. };
        let light_w_m2 = STEFAN * body.place.bare_k.powi(4) * (1. - body.albedo);
        let out_w_m2 = light_w_m2 + below_w_m2;
        let top_k = (out_w_m2 / STEFAN).powf(0.25);

        // Less heat, less friction, faster winds. Close to a star they are driven
        // by the day side instead.
        let near = body.spin == Spin::Locked;
        let wind_m_s = if near {
            (900. * top_k / 1000.).clamp(100., 3000.)
        } else {
            (40. * (13.6 / out_w_m2).powf(0.7)).clamp(25., 300.)
        };
        // Streams are as wide as the spin lets eddies grow (Rhines, 1975).
        let turn = std::f64::consts::TAU / body.spin_s.abs();
        let wide_m = std::f64::consts::PI * (wind_m_s * body.radius_m / (2. * turn)).sqrt();
        let bands = (std::f64::consts::PI * body.radius_m / wide_m).clamp(3., 40.);

        // Some have more to brown in the sunlight than others.
        let tar = dice.gen_range(0.0..1.);
        // Haze gathers where the air is deep and light, and burns off in heat.
        let deep = top_k / body.gravity_m_s2;
        let cold = 1. - ((top_k - 160.) / 100.).clamp(0., 1.);
        let still = 1. / (1. + below_w_m2);
        let veil = cold
            * (((deep - 4.5) / 6.).clamp(0., 1.) * (0.35 + 0.35 * tar)
                + 1.3 * (still - 0.6).max(0.));
        let boil = below_w_m2 / (below_w_m2 + 1.);
        let hot = ((top_k - 700.) / 600.).clamp(0., 1.);
        let [mut belt, zone, storm] = clouds(top_k);
        let half = |a: V, b: V, t: f64| std::array::from_fn(|c| a[c] + (b[c] - a[c]) * t);
        if (85. ..170.).contains(&top_k) {
            belt = half(belt, light([0.5, 0.2, 0.1]), 0.55 * tar);
        }
        // Sulfur makes a yellow haze where it is too warm for water clouds and too
        // cool to break it up.
        let sulfur = ((top_k - 230.) / 60.).clamp(0., 1.) * ((750. - top_k) / 100.).clamp(0., 1.);
        let sulfur = if dice.gen_bool(0.4) {
            sulfur * dice.gen_range(0.3..0.75)
        } else {
            0.
        };
        let methane = 1. - ((top_k - 74.) / 14.).clamp(0., 1.);

        let stir = (0.25 + 0.75 * boil).max(0.6 * hot);
        let great = dice
            .gen_bool((0.25 + 0.6 * boil) * (1. - 0.8 * hot))
            .then(|| {
                let band = std::f64::consts::PI / bands;
                // Between two streams, away from the equator and the poles.
                let row = (dice.gen_range(0.3..0.6) / band).round().max(1.);
                let side = if dice.gen_bool(0.5) { 1. } else { -1. };
                let size = (band * dice.gen_range(0.45..0.75)).min(0.16);
                // It digs up what the sun turns red, or a hole into the blue.
                let colour = if methane > 0.5 {
                    half(belt, light([0.1, 0.18, 0.5]), 0.7)
                } else if top_k < 170. {
                    half(belt, light([0.8, 0.42, 0.28]), 0.85)
                } else {
                    storm
                };
                Great {
                    latitude: side * row * band,
                    longitude: dice.gen_range(0.0..std::f64::consts::TAU),
                    size,
                    colour,
                }
            });
        let quick = body.spin_s.abs() < 16. * 3600.;
        let (day_k, night_k) = if near {
            // The hotter, the less the wind evens out.
            let even = (1. - (top_k - 800.) / 2500.).clamp(0.35, 0.9);
            (1.17 * top_k, top_k * even)
        } else {
            (top_k, top_k)
        };
        let made = Giant {
            seed: dice.r#gen(),
            bands,
            zone,
            belt,
            pole: half(belt, light([0.5, 0.56, 0.62]), 0.5 * cold),
            haze: if sulfur > 0. {
                light([0.85, 0.78, 0.42])
            } else {
                half(
                    light([0.94 - 0.04 * tar, 0.87 - 0.1 * tar, 0.72 - 0.22 * tar]),
                    light([0.7, 0.89, 0.91]),
                    methane,
                )
            },
            veil: veil.max(sulfur).min(0.9),
            contrast: (0.35 + 0.65 * boil).max(0.7 * hot),
            stir,
            storms: 0.4 * boil * (1. - hot),
            storm,
            great,
            corners: if quick && body.kind == Kind::GasGiant && dice.gen_bool(0.6) {
                dice.gen_range(5..=9)
            } else {
                0
            },
            day_k,
            night_k,
            // Winds outrun the heat by a third of a quarter turn: HD 189733 b.
            carried: if near { 0.5 } else { 0. },
        };
        made.validate()?;
        Ok(made)
    }
}
