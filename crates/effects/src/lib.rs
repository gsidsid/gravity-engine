//! Physical effects at verified, localized contact points. Conservative sweeps
//! may request work, but only converged geometry can enter the contact island.
//! No health, actor policy, target selection, or equipment names live here.
use gravity_assembly::{Cluster, Pose};
use gravity_dynamics::{
    Body, PointMass, Thrust, basis,
    encounters::{Path, Track},
    integrate,
};
use gravity_spatial::{Point, Rotation, Vec3};
use rapier3d_f64::prelude::{MassProperties, SharedShape};
use serde::{Deserialize, Serialize};
mod deposition;
mod sweep;
pub use deposition::{Cell, Consequence, Deposition, Exposure, Failure, Resolution};
pub use sweep::{Witness, first_contact};

/// A smooth segment cut at every control or topology edge. A nonzero thrust
/// requires a single bounded finite-flight substep and a supplied lower radius.
#[derive(Clone, Copy, Debug)]
pub struct Segment {
    pub track: Track,
    pub at_us: i64,
    pub frame: u64,
    pub drive: Option<Thrust>,
    pub lower_radius_m: f64,
}
impl Segment {
    fn acceleration_bound(self, seconds: f64) -> Result<f64, String> {
        let t = self.track;
        if t.id == 0
            || t.revision == 0
            || !(1e-6..=1e12).contains(&t.start.mass_kg)
            || !(0.0..=1e12).contains(&t.start.r_m.norm())
            || !(0.0..=1e7).contains(&t.start.v_m_s.norm())
            || !(0.0..=1e6).contains(&t.error_m)
        {
            return Err("invalid segment".into());
        }
        let mu = match t.path {
            Path::Line => 0.,
            Path::Conic { mu, rate } if rate == 1. && (1.0..=1e27).contains(&mu) => mu,
            _ => return Err("contact requires ordinary motion".into()),
        };
        if let Some(load) = self.drive {
            if seconds > 0.016667
                || !(1.0..=1e7).contains(&load.exhaust_m_s)
                || !(0.0..=1e15).contains(&load.force_n.norm())
                || !(1.0..=1e12).contains(&self.lower_radius_m)
            {
                return Err("invalid powered sweep".into());
            }
            let end = t.start.mass_kg - seconds * load.force_n.norm() / load.exhaust_m_s;
            if end < 1e-6 {
                return Err("unresolved mass boundary".into());
            }
            let bound = mu / self.lower_radius_m.powi(2) + load.force_n.norm() / end;
            if mu > 0.
                && t.start.r_m.norm()
                    - t.start.v_m_s.norm() * seconds
                    - 0.5 * bound * seconds * seconds
                    <= self.lower_radius_m
            {
                return Err("uncertain powered clearance".into());
            }
            return Ok(bound);
        }
        if mu == 0. {
            return Ok(0.);
        }
        let peri = basis(&t.start, mu)
            .ok_or("no conic lower radius")?
            .periapsis_m;
        if peri < 1. {
            return Err("unresolved conic radius".into());
        }
        Ok(mu / peri.powi(2))
    }
    fn at(self, seconds: f64) -> Result<Body, String> {
        if seconds == 0. {
            return Ok(self.track.start);
        }
        if let Some(load) = self.drive {
            let mu = match self.track.path {
                Path::Line => 0.,
                Path::Conic { mu, .. } => mu,
            };
            integrate(self.track.start, &PointMass(mu), seconds, Some(load), 60)
        } else {
            self.track.at(seconds)
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct PoseArc {
    pub center: Segment,
    pub attitude: Rotation,
    /// A prescribed constant twist over this smooth interval only.
    pub spin_rad_s: Vec3,
}
impl PoseArc {
    fn attitude_at(&self, t: f64) -> Rotation {
        Rotation::from_scaled_axis(self.spin_rad_s * t) * self.attitude
    }
}

struct Member {
    id: u64,
    shape: SharedShape,
    pose: Pose,
}
/// Compiled local geometry. Projection and the terminal solver share identical
/// datum poses, member shapes, and center of mass.
pub struct Hull {
    members: Vec<Member>,
    shape: SharedShape,
    inertia: MassProperties,
    bound_m: f64,
    load_radius_m: f64,
}
impl Hull {
    pub fn compile(cluster: &Cluster, load_radius_m: f64) -> Result<Self, String> {
        if !(1e-5..=1e4).contains(&load_radius_m) || !(1..=512).contains(&cluster.parts().len()) {
            return Err("invalid load radius or member count".into());
        }
        let mut members = Vec::new();
        for p in cluster.parts().values() {
            members.push(Member {
                id: p.id,
                pose: p.pose,
                shape: cluster.shape(p)?,
            });
        }
        let shape = cluster.compound()?;
        let inertia = cluster.mass_properties()?;
        let sphere = shape.compute_local_bounding_sphere();
        let bound_m = sphere.radius + (sphere.center - inertia.local_com).norm();
        Ok(Self {
            members,
            shape,
            inertia,
            bound_m,
            load_radius_m,
        })
    }
    pub fn bound_m(&self) -> f64 {
        self.bound_m
    }
    /// Payload and propellant are a centered spherical inertial contribution.
    /// Callers with a moving center must recompile their actual geometry.
    fn mass(&self, total: f64) -> Result<MassProperties, String> {
        let extra = total - self.inertia.mass();
        if !extra.is_finite() || extra < -1e-8 {
            return Err("mass below dry configuration".into());
        }
        if extra <= 1e-10 {
            return Ok(self.inertia);
        }
        Ok(self.inertia
            + MassProperties::new(
                self.inertia.local_com,
                extra,
                Vec3::repeat(0.4 * extra * self.load_radius_m.powi(2)),
            ))
    }
}
/// A control or topology change must invalidate the corresponding witness.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Revision {
    pub body: u64,
    pub version: u64,
}
impl From<Track> for Revision {
    fn from(t: Track) -> Self {
        Self {
            body: t.id,
            version: t.revision,
        }
    }
}
