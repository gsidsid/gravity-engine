use gravity_dynamics::Body;
use gravity_spatial::Vec3;
use gravity_travel::*;
pub const R: f64 = 20_000_000.;
pub const V: f64 = 12_000.;
pub const MU: f64 = R * V * V;
pub const S: i64 = 1_000_000;
pub const EPOCH: i64 = 9_007_199_254_740_993;
pub fn profile() -> Profile {
    Profile {
        version: 1,
        law: Law::FixedPrimary { mu: MU },
        solid_m: 1e6,
        excluded_m: 5e6,
        spool_us: 20 * S,
        cooldown_us: 30 * S,
        aggression_us: 60 * S,
        spool_mw: 1_000,
        mw_per_kg_extra: 1,
        max_mw: 200_000,
        heat_ppm: 100_000,
        cooling_mw: 0,
        heat_limit_mj: 100_000_000,
        signature_w: 800.,
        stress_100: false,
    }
}
pub fn circle(seconds: f64, sign: f64) -> Body {
    let (s, c) = (V * seconds / R).sin_cos();
    Body {
        r_m: Vec3::new(R * c, sign * R * s, 0.),
        v_m_s: Vec3::new(-V * s, sign * V * c, 0.),
        mass_kg: 1000.,
    }
}
pub fn ship(id: u64, offset: f64, sign: f64, extent: f64) -> Craft {
    Craft::new(id, circle(offset - 20., sign), extent, 1_000_000_000, 0)
}
