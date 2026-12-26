//! What the moons of one planet do to each other. Two of them that meet again
//! and again at the same places keep each other's orbits long, and the planet
//! then kneads them warm: most of what makes one moon unlike the next.
use super::{Body, BodySettings, EARTH_KG, EARTH_M, G, Kind};

/// Turns of the inner moon for turns of the outer one, where orbits lock.
const LOCKS: [f64; 4] = [2., 1.5, 3., 5. / 3.];
/// How near to a lock its trace is still there. Orbits widen slowly, so a pair
/// close to one has often been in it.
const NEAR: f64 = 0.025;
/// How long an orbit gets in a lock.
const STRETCHED: f64 = 0.01;
/// Smaller balls lose their heat as fast as tides make it.
const LEAST_M: f64 = 225e3;
/// The heat that splits a crust of ice.
const SPLITS_W_M2: f64 = 0.03;

#[derive(Clone, Copy, Debug, Default)]
pub(super) struct Kin {
    /// How far tides in an earlier or present lock went to split the crust, 0 to 1.
    pub kneaded: f64,
    /// Fresh snow from the geysers of a sister, 0 to 1.
    pub snow: f64,
}

/// Heat through the ground of a moon from the tides of its planet. The 0.015 is
/// k2 / Q of a soft, half molten moon like Io.
pub(super) fn heat_w_m2(orbit_s: f64, radius_m: f64, eccentricity: f64) -> f64 {
    if radius_m < LEAST_M {
        return 0.;
    }
    let turn = std::f64::consts::TAU;
    10.5 * 0.015 / G * (turn / orbit_s).powi(5) * radius_m.powi(3) * eccentricity.powi(2)
        / (2. * turn)
}

impl Kin {
    pub(super) fn of(moons: &[BodySettings], own: usize, planet: &Body) -> Self {
        let orbit_s = |m: &BodySettings| {
            let d = m.orbit.distance_km * 1e3;
            let mass = planet.mass_kg + m.mass_earth * EARTH_KG;
            std::f64::consts::TAU * (d.powi(3) / (G * mass)).sqrt()
        };
        let radius_m = |m: &BodySettings| {
            m.radius_km.map_or_else(
                || EARTH_M * Kind::Ice.radius(m.mass_earth, planet.place.bare_k),
                |km| km * 1e3,
            )
        };
        let this = &moons[own];
        let others = || moons.iter().enumerate().filter(|(i, _)| *i != own);
        let locked = others().any(|(_, m)| {
            let (a, b) = (orbit_s(this), orbit_s(m));
            let turns = a.max(b) / a.min(b);
            // Two orbits tilted against each other lock by their tilt and stay
            // round: Mimas and Tethys.
            let tilted = |m: &BodySettings| m.orbit.inclination_deg.abs() > 1.;
            LOCKS.iter().any(|lock| {
                (turns / lock - 1.).abs() < NEAR && !(*lock == 2. && tilted(this) && tilted(m))
            })
        });
        let kneaded = if locked {
            let heat = heat_w_m2(orbit_s(this), radius_m(this), STRETCHED);
            heat / (heat + SPLITS_W_M2)
        } else {
            0.
        };
        // Geysers of a warm small moon fill a wide ring with snow and cover the moon
        // itself and its sisters: Enceladus.
        let snow = moons
            .iter()
            .filter(|m| {
                planet.place.bare_k < 150.
                    && radius_m(m) < 600e3
                    && heat_w_m2(orbit_s(m), radius_m(m), m.orbit.eccentricity) > 0.01
            })
            .map(|m| {
                let far = this.orbit.distance_km / m.orbit.distance_km;
                let far = far.max(1. / far) - 1.;
                1. / (1. + (far / 1.6).powi(2))
            })
            .fold(0., f64::max);
        Self { kneaded, snow }
    }
}
