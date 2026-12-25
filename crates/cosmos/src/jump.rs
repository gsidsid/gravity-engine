//! A ticket carries a frozen, versioned inertial transform. It never installs a
//! second copy of a body. The caller owns custody, charging, maturity and retries.
use gravity_dynamics::{
    Body,
    encounters::{Path, Track, guard},
};
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

/// Destination and source use parallel inertial axes. The gate supplies the
/// translation and an explicitly priced change in ordinary velocity.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Jump {
    pub version: u16,
    pub source: String,
    pub destination: String,
    pub source_mu: f64,
    pub destination_mu: f64,
    /// Center of the primary to the first allowed point on the hull, in metres.
    pub departure_min_m: f64,
    pub arrival_min_m: f64,
    pub arrival_max_m: f64,
    pub exit_m: Vec3,
    pub delta_v_m_s: Vec3,
    pub radius_m: f64,
    pub max_mass_kg: f64,
    pub spool_us: i64,
    pub transit_us: i64,
    pub base_mj: u64,
    pub mj_per_kg: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Exclusion {
    pub center_m: Vec3,
    pub radius_m: f64,
}

/// Private anchor committed *once*, including the departure cost. It is never
/// advanced speculatively across retries. Heat and other clocks remain on T.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Arrival {
    pub at_us: i64,
    pub body: Body,
    pub cost_mj: u64,
}

const MAX_INTERVAL: i64 = 604_800_000_000;
fn finite(body: &Body) -> bool {
    (1e-3..=1e12).contains(&body.mass_kg)
        && (1.0..=1e16).contains(&body.r_m.norm())
        && (0.0..=1e7).contains(&body.v_m_s.norm())
}

impl Jump {
    pub fn validate(&self) -> Result<(), String> {
        let name = |s: &str| {
            (1..=64).contains(&s.len())
                && s.bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"_.-".contains(&b))
        };
        if self.version != 1
            || !name(&self.source)
            || !name(&self.destination)
            || self.source == self.destination
            || ![self.source_mu, self.destination_mu]
                .iter()
                .all(|v| (1.0..=1e27).contains(v))
            || ![self.departure_min_m, self.arrival_min_m, self.arrival_max_m]
                .iter()
                .all(|r| (1.0..=1e16).contains(r))
            || !(0.0..=1e7).contains(&self.delta_v_m_s.norm())
            || !(1e-3..=1e8).contains(&self.radius_m)
            || !(1e-3..=1e12).contains(&self.max_mass_kg)
            || !(1..=MAX_INTERVAL).contains(&self.spool_us)
            || !(1..=MAX_INTERVAL).contains(&self.transit_us)
            || self.base_mj == 0
            || self.mj_per_kg == 0
            || !self.in_envelope(self.exit_m)
        {
            return Err("invalid jump law or destination envelope".into());
        }
        Ok(())
    }
    fn in_envelope(&self, r: Vec3) -> bool {
        let d = r.norm();
        d > self.arrival_min_m + self.radius_m && d + self.radius_m <= self.arrival_max_m
    }
    fn price(&self, mass: f64) -> Result<u64, String> {
        let bill = (mass * (self.mj_per_kg as f64 + 500. * self.delta_v_m_s.norm_squared())).ceil();
        if !mass.is_finite()
            || mass <= 0.
            || mass > self.max_mass_kg
            || !(1.0..=9_007_199_254_740_991.).contains(&bill)
        {
            return Err("jump mass or charge outside limits".into());
        }
        self.base_mj
            .checked_add(bill as u64)
            .ok_or("jump charge overflow".into())
    }
    /// `prepared_us` is uninterrupted elapsed readiness, verified by the source.
    pub fn depart(
        &self,
        source: &str,
        mu: f64,
        start: Body,
        at_us: i64,
        prepared_us: i64,
    ) -> Result<Arrival, String> {
        self.validate()?;
        if source != self.source
            || mu != self.source_mu
            || !finite(&start)
            || start.r_m.norm() <= self.departure_min_m + self.radius_m
            || prepared_us < self.spool_us
        {
            return Err("jump departure unavailable".into());
        }
        let body = Body {
            r_m: self.exit_m,
            v_m_s: start.v_m_s + self.delta_v_m_s,
            ..start
        };
        if !finite(&body) {
            return Err("arrival velocity outside limits".into());
        }
        Ok(Arrival {
            at_us: at_us
                .checked_add(self.transit_us)
                .ok_or("jump maturity overflow")?,
            body,
            cost_mj: self.price(start.mass_kg)?,
        })
    }
    /// Hold a delayed admission in an isolated destination-primary coast after
    /// maturity. A possible atmosphere crossing requires an explicit disposition.
    /// Other manifests and moving exclusion spheres are checked at *actual* admission.
    pub fn admit(
        &self,
        arrival: &Arrival,
        actual_us: i64,
        exclusions: &[Exclusion],
    ) -> Result<Body, String> {
        self.validate()?;
        let elapsed = actual_us
            .checked_sub(arrival.at_us)
            .filter(|d| (0..=MAX_INTERVAL).contains(d))
            .ok_or("jump not mature or quarantine horizon exceeded")?;
        if !finite(&arrival.body)
            || arrival.body.r_m != self.exit_m
            || arrival.cost_mj != self.price(arrival.body.mass_kg)?
            || exclusions.len() > 8192
        {
            return Err("invalid arrival anchor or exclusion budget".into());
        }
        let body = if elapsed == 0 {
            arrival.body
        } else {
            let t = elapsed as f64 / 1e6;
            let craft = Track {
                id: 1,
                revision: 1,
                start: arrival.body,
                path: Path::Conic {
                    mu: self.destination_mu,
                    rate: 1.,
                },
                extent_m: self.radius_m,
                error_m: 0.001,
            };
            let primary = Track {
                id: 2,
                revision: 1,
                start: Body {
                    r_m: Vec3::zeros(),
                    v_m_s: Vec3::zeros(),
                    mass_kg: 1.,
                },
                path: Path::Line,
                extent_m: self.arrival_min_m,
                error_m: 0.,
            };
            if guard(&craft, &primary, t, &mut 8192)?.is_some() {
                return Err("quarantine approaches exclusion".into());
            }
            craft.at(t)?
        };
        if !finite(&body)
            || !self.in_envelope(body.r_m)
            || exclusions.iter().any(|s| {
                !(0.0..=1e16).contains(&s.center_m.norm())
                    || !(0.0..=1e16).contains(&s.radius_m)
                    || (s.center_m - body.r_m).norm() <= self.radius_m + s.radius_m
            })
        {
            return Err("arrival unavailable".into());
        }
        Ok(body)
    }
}
