//! Kinematic stations on prescribed inertial orbits. A berth only accepts a
//! consenting pilot at a settled, low-speed cut. Fly-bys never imply docking.
use super::*;
use gravity_dynamics::Body;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Layout {
    pub frame: String,
    #[serde(with = "gravity_runtime::instant")]
    pub epoch_us: i64,
    pub mu_m3_s2: f64,
    pub primary_radius_m: f64,
    pub stations: BTreeMap<Id, Station>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Station {
    pub position_m: Vector,
    pub velocity_m_s: Vector,
    /// Center-of-mass corridor for a single external capture socket.
    pub capture_m: f64,
    pub max_closing_m_s: f64,
    pub max_spin_rad_s: f64,
    /// Separate shielded internal bays. A berth is not a colliding world body.
    pub bays: u16,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Approach {
    pub site: Id,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub offset_m: Vector,
    pub drift_m_s: Vector,
    pub spin_rad_s: f64,
    pub within_corridor: bool,
}

impl Layout {
    pub fn validate(&self) -> Result<(), String> {
        if !gravity_flight::identifier(&self.frame)
            || !(1.0..=1e14).contains(&self.primary_radius_m)
            || !(1e-6..=1e30).contains(&self.mu_m3_s2)
            || !(1..=128).contains(&self.stations.len())
        {
            return Err("invalid berth frame or primary".into());
        }
        for (site, s) in &self.stations {
            let r = s.position_m;
            let v = s.velocity_m_s;
            if site.0 == 0
                || !(1..=128).contains(&s.bays)
                || !(1e-5..=1_000.).contains(&s.capture_m)
                || !(1e-6..=100.).contains(&s.max_closing_m_s)
                || !(0.0..=10.0).contains(&s.max_spin_rad_s)
                || !(1.0..=1e17).contains(&r.norm())
                || !(1e-8..=1e9).contains(&v.norm())
            {
                return Err("invalid berth data".into());
            }
            // Elliptical rails only. Check the whole orbit, including the far side.
            let rail = Body {
                r_m: r,
                v_m_s: v,
                mass_kg: 1.0,
            };
            let axes =
                gravity_dynamics::basis(&rail, self.mu_m3_s2).ok_or("degenerate station orbit")?;
            if v.norm_squared() >= 2.0 * self.mu_m3_s2 / r.norm()
                || axes.periapsis_m <= self.primary_radius_m + s.capture_m
            {
                return Err("station orbit intersects an exclusion or is unbound".into());
            }
            self.at(*site, self.epoch_us)?;
        }
        Ok(())
    }
    pub fn at(&self, site: Id, at_us: i64) -> Result<Body, String> {
        let s = self.stations.get(&site).ok_or("unknown station")?;
        Reference {
            epoch: self.epoch_us,
            mu: self.mu_m3_s2,
            orbit: Body {
                r_m: s.position_m,
                v_m_s: s.velocity_m_s,
                mass_kg: 1.0,
            },
        }
        .at(at_us)
    }
    pub fn approach(&self, site: Id, vehicle: &Vehicle, spin: Vector) -> Result<Approach, String> {
        if vehicle.frame != self.frame
            || vehicle.mu_m3_s2 != self.mu_m3_s2
            || !spin.norm().is_finite()
        {
            return Err("incompatible approach frame".into());
        }
        let at_us = vehicle.now();
        let berth = self.at(site, at_us)?;
        let body = vehicle.state()?;
        let s = &self.stations[&site];
        let offset_m = body.r_m - berth.r_m;
        let drift_m_s = body.v_m_s - berth.v_m_s;
        let spin_rad_s = spin.norm();
        let within_corridor = offset_m.norm() <= s.capture_m
            && drift_m_s.norm() <= s.max_closing_m_s
            && spin_rad_s <= s.max_spin_rad_s;
        Ok(Approach {
            site,
            at_us,
            offset_m,
            drift_m_s,
            spin_rad_s,
            within_corridor,
        })
    }
}

/// Reaction on the kinematic support. Energy includes the change in potential
/// when the capture mechanism brings the center to its anchor. Positive work
/// is supplied by the station. The spin state is retained by a gimballed bay.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq)]
pub struct Support {
    pub captures: u64,
    pub reaction_ns: Vector,
    pub angular_reaction_nms: Vector,
    pub heat_j: f64,
    pub work_j: f64,
    /// Co-moving services. These are opposite to changes aboard the craft.
    pub transferred_mg: i64,
    pub parcel_momentum_ns: Vector,
    pub parcel_angular_nms: Vector,
}
impl Support {
    pub(super) fn check(&self) -> Result<(), String> {
        if self.heat_j < 0.0
            || ![
                self.heat_j,
                self.work_j,
                self.reaction_ns.norm(),
                self.angular_reaction_nms.norm(),
                self.parcel_momentum_ns.norm(),
                self.parcel_angular_nms.norm(),
            ]
            .iter()
            .all(|n| n.is_finite())
        {
            return Err("invalid reaction record".into());
        }
        Ok(())
    }
    pub(super) fn capture(&mut self, mu: f64, incoming: Body, socket: Body) -> Result<(), String> {
        let kg = incoming.mass_kg;
        let dv = incoming.v_m_s - socket.v_m_s;
        let dr = incoming.r_m - socket.r_m;
        self.reaction_ns += dv * kg;
        self.angular_reaction_nms += (dr.cross(&incoming.v_m_s) + socket.r_m.cross(&dv)) * kg;
        self.heat_j += 0.5 * kg * dv.norm_squared();
        let work =
            -socket.v_m_s.dot(&dv) + mu * (incoming.r_m.norm().recip() - socket.r_m.norm().recip());
        self.work_j += kg * work;
        self.captures = self
            .captures
            .checked_add(1)
            .ok_or("capture count overflow")?;
        self.check()
    }
    pub(super) fn exchange(&mut self, socket: Body, removed_mg: i64) -> Result<(), String> {
        self.transferred_mg = self
            .transferred_mg
            .checked_add(removed_mg)
            .ok_or("station service overflow")?;
        let p = socket.v_m_s * (removed_mg as f64 / 1e6);
        self.parcel_momentum_ns += p;
        self.parcel_angular_nms += socket.r_m.cross(&p);
        self.check()
    }
}
