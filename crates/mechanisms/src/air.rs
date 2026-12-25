//! Optional adapter for gravity-environment's disk quadrature. Transform
//! each installed site with its current rigid owner. All member data stay
//! in the model frame during exposure tests, including detached neighbors.
use crate::{FieldLoad, FieldSample, Simulation};
use gravity_environment::{Air, Atmosphere, facets::Facet};
use gravity_spatial::{Motion, Point, Rotation, Vec3};
use serde::{Deserialize, Serialize};
use std::{cell::Cell, collections::BTreeMap};

/// Facet coordinates are relative to the member datum, in member axes.
/// The shadow range bounds the local interaction around each such datum.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Airframe {
    pub facets: BTreeMap<u64, Vec<Facet>>,
    pub shadow_range_m: f64,
}

/// Diagnostic readings retain full precision. Only the integrated thermal
/// input is quantized, once per member, after summing all its panels.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Site {
    pub member: u64,
    pub index: usize,
    pub exposed: bool,
    pub shadowed: bool,
    pub heat_w: f64,
    pub pressure_pa: f64,
    pub mach: f64,
}

struct SampledAir<'a> {
    provider: &'a dyn Atmosphere,
    until_us: Cell<i64>,
}
impl Atmosphere for SampledAir<'_> {
    fn sample(&self, point_m: Vec3, at_us: i64) -> Result<Air, String> {
        let air = self.provider.sample(point_m, at_us)?;
        self.until_us.set(self.until_us.get().min(air.until_us));
        Ok(air)
    }
}

impl Airframe {
    /// Evaluate the current load and upstream shadow of every site. Occlusion
    /// uses disk samples, including those on detached neighbors in range.
    /// A failed member still intercepts flow while physically present.
    pub fn evaluate(
        &self,
        sim: &Simulation,
        atmosphere: &dyn Atmosphere,
    ) -> Result<(FieldSample, Vec<Site>), String> {
        if !(1e-5..=1e4).contains(&self.shadow_range_m)
            || self.facets.len() > sim.members.len()
            || self.facets.values().map(Vec::len).sum::<usize>() > 256
        {
            return Err("invalid airframe radius or sample count".into());
        }

        let air = SampledAir {
            provider: atmosphere,
            until_us: Cell::new(i64::MAX),
        };
        let mut members = Vec::new();
        let mut points = Vec::new();
        let mut sites = Vec::new();
        for (&id, facets) in &self.facets {
            let root = sim.body_of(id).ok_or("unknown aerodynamic member")?;
            let owner = sim.island.observe(root)?;
            let datum = sim.island.datum(root)? * sim.bodies[&root].local.parts()[&id].pose;
            let position = Point::from(datum.translation.vector);
            let center = Motion {
                frame: sim.spec.frame,
                at_us: sim.now(),
                position_m: position,
                velocity_m_s: owner.motion.velocity_m_s
                    + owner
                        .omega_rad_s
                        .cross(&(position - owner.motion.position_m)),
            };
            let first = sites.len();
            for source in facets {
                source.validate()?;
                if source.offset_m.norm() > self.shadow_range_m {
                    return Err("member panel outside its declared shadow range".into());
                }
                let mut facet = source.clone();
                facet.normal = datum.rotation * source.normal;
                points.push(datum * Point::from(source.offset_m));
                sites.push(facet);
            }
            members.push((id, center, owner.omega_rad_s, first..sites.len()));
        }

        let mut loads = Vec::with_capacity(members.len());
        let mut readings = Vec::with_capacity(sites.len());
        for (member, center, spin, range) in members {
            // Move all occluder coordinates to the same member datum. Both
            // position differences and the angular velocity use model axes.
            for (p, facet) in points.iter().zip(&mut sites) {
                facet.offset_m = p - center.position_m;
            }
            let mut force_n = Vec3::zeros();
            let mut torque_nm = Vec3::zeros();
            let mut heat_w = 0.;
            for (index, i) in range.enumerate() {
                let local = sites
                    .iter()
                    .filter(|f| f.offset_m.norm() <= self.shadow_range_m);
                let reading = sites[i].sample(&air, &center, Rotation::identity(), spin, local)?;
                let ex = reading.exchange;
                force_n += ex.load.force_n;
                torque_nm += ex.load.torque_nm;
                heat_w += ex.heat_w;
                readings.push(Site {
                    member,
                    index,
                    exposed: reading.exposed,
                    shadowed: reading.shadowed,
                    heat_w: ex.heat_w,
                    pressure_pa: ex.dynamic_pressure_pa,
                    mach: reading.mach,
                });
            }
            let heat_mw = (heat_w * 1e3).round();
            if !(0.0..=1e12).contains(&heat_mw) {
                return Err(format!(
                    "air heating outside meter range on member {member}"
                ));
            }
            loads.push(FieldLoad {
                member,
                point_m: Point::origin(),
                force_n,
                torque_nm,
                heat_mw: heat_mw as u64,
            });
        }
        let fields = FieldSample {
            frame: sim.spec.frame,
            revision: sim.revision(),
            at_us: sim.now(),
            valid_until_us: air.until_us.get(),
            loads,
        };
        fields.check(sim)?;
        Ok((fields, readings))
    }
}
