//! Authored SI data. The compiled shapes and lookup tables are caches. They
//! are rebuilt and validated on restore. No material constants live here.
use crate::{
    Control, VERSION, Wheel,
    hull::{Block, Hinge, Hull},
    terrain::{Ground, Patch},
};
use gravity_assembly::{Cluster, Form, Part, Port, Pose, Socket};
use gravity_dynamics::{
    Body, Field, PointMass,
    attractor::{Attractor, Since},
    irregular::Irregular,
};
use gravity_environment::{
    Air, Atmosphere,
    column::{Column, Stratified},
    facets::Facet,
    planet::{Definition, Planet as World},
    wing::Wing,
};
use gravity_flight::{Engine, Vehicle};
use gravity_spatial::{Point, Vec3, rotation};
use nalgebra::Matrix3;
use rapier3d_f64::prelude::{MassProperties, SharedShape};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Model {
    pub version: u32,
    #[serde(with = "gravity_runtime::instant")]
    pub epoch_us: i64,
    pub cadence_hz: u32,
    /// Declared bound on smooth instantaneous acceleration. Failed samples
    /// invalidate a step. Impulses are handled only by the contact backend.
    pub acceleration_bound_m_s2: f64,
    pub planet: Planet,
    pub craft: Craft,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Planet {
    pub frame: String,
    pub mu_m3_s2: f64,
    pub radius_m: f64,
    pub omega_rad_s: Vec3,
    pub air: Column,
    pub radiation_sink_k: f64,
    #[serde(default)]
    pub terrain: Option<Patch>,
    /// Ground and gravity of a body that is not round. Its pull and spin must match the
    /// fields above. `radius_m` is then only the reference for air heights and for the
    /// two-body apsides, somewhere between the inner and outer radius of the shape.
    #[serde(default)]
    pub body: Option<Irregular>,
    /// A generated world that supplies wind and weather. Its radius and spin
    /// must match. `air` may be empty and is then taken from the world. Like
    /// `terrain`, the world is at its zero rotation at the model epoch.
    #[serde(default)]
    pub world: Option<Definition>,
}

/// Built-in gravity. Field time starts at the model epoch.
pub(crate) enum Gravity<'a> {
    Point(PointMass),
    Shape(Since<'a, Irregular>),
}
impl Field for Gravity<'_> {
    fn acceleration(&self, t_s: f64, body: &Body) -> Vec3 {
        match self {
            Self::Point(f) => f.acceleration(t_s, body),
            Self::Shape(f) => f.acceleration(t_s, body),
        }
    }
}

impl Planet {
    fn check_body(&self, shape: &Irregular, epoch_us: i64) -> Result<(), String> {
        let q = shape.attitude(epoch_us, 0.);
        let omega = shape.omega_rad_s(&q);
        let spin = &shape.definition().spin;
        // The contact solver turns the ground at a constant rate about a fixed axis.
        if spin.precession_rad_s.cross(&omega).norm() > 1e-12 * omega.norm_squared() {
            return Err("ground contact needs a steady spin".into());
        }
        if shape.mu_m3_s2() != self.mu_m3_s2
            || (omega - self.omega_rad_s).norm() > 1e-12 * omega.norm()
            || !(shape.shape().inner_radius_m()..=shape.outer_radius_m()).contains(&self.radius_m)
        {
            return Err("the planet and its body differ in pull, spin or radius".into());
        }
        if self.terrain.is_some() {
            return Err("a body has its own ground and takes no raised patch".into());
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Member {
    pub id: u32,
    pub dry_kg: f64,
    pub half_extents_m: Vec3,
    #[serde(default)]
    pub center_m: Vec3,
    #[serde(default)]
    pub orientation_xyzw: Option<[f64; 4]>,
    #[serde(default)]
    pub sockets: BTreeMap<u32, Socket>,
    #[serde(default)]
    pub form: Option<Form>,
    /// A wing or fin. Its lift and drag at low speed come from its outline,
    /// so do not list it under `Craft.wings` as well.
    #[serde(default)]
    pub lifting: bool,
    /// Turns the member as a control surface that the stick drives. Hinged
    /// members stand after `Craft.wings` in the order of their IDs, and both
    /// together take at most 16 places.
    #[serde(default)]
    pub hinge: Option<Hinge>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Craft {
    pub members: Vec<Member>,
    #[serde(default)]
    pub welds: Vec<[Port; 2]>,
    pub engine: Engine,
    /// Measured from the dry center, in body axes. The thrust line is
    /// along +X at neutral gimbal.
    pub thrust_offset_m: Vec3,
    #[serde(default)]
    pub jets: Vec<crate::Jet>,
    /// Lifting and control surfaces. A craft without any still has drag.
    #[serde(default)]
    pub wings: Vec<Wing>,
    pub tank_radius_m: f64,
    pub gimbal_limit_rad: f64,
    pub gimbal_rate_rad_s: f64,
    #[serde(default)]
    pub wheel: Option<Wheel>,
    pub cells: Vec<Cell>,
    #[serde(default)]
    pub thermal_links: Vec<ThermalLink>,
    /// Actual summed normal impulse in one contact interval.
    pub impact_limit_ns: f64,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ThermalLink {
    pub cells: [u32; 2],
    pub conductance_w_k: f64,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Coating {
    pub mass_kg: f64,
    pub activation_k: f64,
    pub latent_j_kg: f64,
    /// Equivalent radius of a thin, mass-symmetric shell at the center.
    pub inertia_radius_m: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Failure {
    Record,
    DisconnectFeed,
    DisconnectJet(u8),
    LoseWheel,
    LoseFacet,
    IsolateActuators,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Cell {
    pub id: u32,
    pub member: u32,
    #[serde(default)]
    pub facet: Option<Facet>,
    #[serde(default)]
    pub coating: Option<Coating>,
    pub skin_j_k: f64,
    pub core_j_k: f64,
    pub conductance_w_k: f64,
    /// Product of emitting area and emissivity.
    pub radiating_m2: f64,
    pub skin_limit_k: f64,
    pub core_limit_k: f64,
    pub failure: Failure,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Initial {
    pub position_m: Vec3,
    pub velocity_m_s: Vec3,
    pub attitude_xyzw: [f64; 4],
    #[serde(default)]
    pub spin_rad_s: Vec3,
    pub fuel_mg: u64,
    pub temperature_k: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Segment {
    #[serde(with = "gravity_runtime::instant")]
    pub duration_us: i64,
    pub control: Control,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scenario {
    pub model: Model,
    pub initial: Initial,
    pub segments: Vec<Segment>,
    pub trace_every_ticks: u32,
}

pub(crate) struct Compiled {
    pub ground: Ground,
    pub hull: SharedShape,
    pub dry_kg: f64,
    pub dry_center: Point,
    pub dry_inertia: Matrix3<f64>,
    pub hull_radius_m: f64,
    pub links: Vec<(usize, usize, f64)>,
    pub thermal_step_us: i64,
    pub world: Option<World>,
    /// Air on a craft that lists no exposed facet, worked out from its parts.
    pub skin: Option<Hull>,
}

/// Air of the authored column, or of the world when there is one.
pub(crate) enum Sky<'a> {
    Column(Stratified<'a>),
    World(&'a World, i64),
}

impl Atmosphere for Sky<'_> {
    fn sample(&self, p: Vec3, at_us: i64) -> Result<Air, String> {
        match self {
            Sky::Column(c) => c.sample(p, at_us),
            Sky::World(w, epoch) => {
                let t = at_us.checked_sub(*epoch).ok_or("weather time overflow")?;
                let air = w.sample(p, t)?;
                Ok(Air {
                    until_us: air.until_us.saturating_add(*epoch),
                    ..air
                })
            }
        }
    }
}

impl Compiled {
    pub fn props(&self, total: f64, added_inertia: f64) -> MassProperties {
        MassProperties::with_inertia_matrix(
            self.dry_center,
            total,
            self.dry_inertia + Matrix3::identity() * added_inertia,
        )
    }
}

impl Member {
    fn block(&self) -> Result<Block, String> {
        let part = self.part()?;
        Ok(Block {
            id: self.id,
            pose: part.pose,
            half_extents_m: self.half_extents_m,
            form: self.form.clone(),
            lifting: self.lifting,
            hinge: self.hinge,
        })
    }
    fn part(&self) -> Result<Part, String> {
        if self.id == 0 || self.sockets.len() > 64 {
            return Err("member ID or socket limit".into());
        }
        let q = rotation(self.orientation_xyzw.unwrap_or([0., 0., 0., 1.]))?;
        Ok(Part {
            id: self.id.into(),
            pose: Pose::from_parts(self.center_m.into(), q),
            half_extents_m: self.half_extents_m,
            mass_kg: self.dry_kg,
            sockets: self.sockets.clone(),
            damage_j: 0.,
            last_contact: None,
        })
    }
}

impl Cell {
    fn validate(&self, cluster: &Cluster) -> Result<(), String> {
        if self.id == 0
            || !cluster.parts().contains_key(&u64::from(self.member))
            || !(1.0..=1e13).contains(&self.skin_j_k)
            || !(1.0..=1e13).contains(&self.core_j_k)
            || !(0.0..=1e10).contains(&self.conductance_w_k)
            || !(0.0..=1e6).contains(&self.radiating_m2)
            || !(1.0..=1e5).contains(&self.skin_limit_k)
            || !(1.0..=1e5).contains(&self.core_limit_k)
            || (self.failure == Failure::LoseFacet && self.facet.is_none())
        {
            return Err(format!(
                "invalid thermal parameters or missing member for cell {}",
                self.id
            ));
        }
        if let Some(p) = &self.facet {
            p.validate().map_err(|e| format!("cell {}: {e}", self.id))?;
        }
        if let Some(f) = self.coating
            && (!(1e-9..=1e8).contains(&f.mass_kg)
                || !(1.0..=1e5).contains(&f.activation_k)
                || !(1.0..=1e10).contains(&f.latent_j_kg)
                || !(1e-6..=1e4).contains(&f.inertia_radius_m))
        {
            return Err(format!("invalid coating for cell {}", self.id));
        }
        Ok(())
    }
    pub(crate) fn shell_inertia(&self) -> f64 {
        self.coating
            .map_or(0., |m| 2. * m.inertia_radius_m.powi(2) / 3.)
    }
}

impl Model {
    /// Sort authored IDs before any reduction. Public compilation goes through
    /// the same Cluster and Parry validation used for standalone assemblies.
    pub(crate) fn compile(&mut self) -> Result<Compiled, String> {
        let p = &mut self.planet;
        let world = match &p.world {
            Some(d) => {
                if p.body.is_some() {
                    return Err("generated worlds are round and do not fit a body".into());
                }
                if d.radius_m != p.radius_m || p.omega_rad_s != Vec3::z() * d.spin_rad_s {
                    return Err("the world and the planet differ in radius or spin".into());
                }
                if p.air.layers.is_empty() {
                    p.air = d.air.clone();
                }
                if p.air != d.air {
                    return Err("the world and the planet have different air".into());
                }
                Some(d.clone().build()?)
            }
            None => None,
        };
        let p = &self.planet;
        // Smallest radius, strongest pull and size of the primary.
        let (least, pull, size) = match &p.body {
            Some(shape) => {
                p.check_body(shape, self.epoch_us)?;
                (1., shape.strongest_m_s2(0.), shape.outer_radius_m())
            }
            None => (1000., p.mu_m3_s2 / p.radius_m.powi(2), p.radius_m),
        };
        let c = &mut self.craft;
        if self.version != VERSION {
            return Err(format!(
                "unsupported gravity.surface version {}",
                self.version
            ));
        }
        if !(60..=1000).contains(&self.cadence_hz)
            || !(1.0..=1e7).contains(&self.acceleration_bound_m_s2)
            || !(least..=1e8).contains(&p.radius_m)
            || !(1.0..=1e25).contains(&p.mu_m3_s2)
            || pull > self.acceleration_bound_m_s2
            || !(0.0..=0.1).contains(&p.omega_rad_s.norm())
            || !(0.0..=1e4).contains(&p.radiation_sink_k)
            || !gravity_flight::identifier(&p.frame)
        {
            return Err("invalid cadence, acceleration bound, reference frame or primary".into());
        }
        p.air.validate()?;
        if !(1..=128).contains(&c.members.len())
            || c.welds.len() > 256
            || c.cells.len() > 64
            || c.thermal_links.len() > 256
            || !(1e-4..=1e4).contains(&c.tank_radius_m)
            || !(0.0..=1e4).contains(&c.thrust_offset_m.norm())
            || !(0.0..=1.55).contains(&c.gimbal_limit_rad)
            || !(0.0..=100.).contains(&c.gimbal_rate_rad_s)
            || (c.gimbal_limit_rad > 0.) != (c.gimbal_rate_rad_s > 0.)
            || !(0.01..=1e18).contains(&c.impact_limit_ns)
        {
            return Err("invalid geometry, control or load limits".into());
        }
        if c.jets.len() > crate::JET_SLOTS {
            return Err("reaction jet count exceeds profile".into());
        }
        c.jets.sort_by_key(|j| j.slot);
        for (i, j) in c.jets.iter().enumerate() {
            if i > 0 && j.slot == c.jets[i - 1].slot {
                return Err(format!("duplicate reaction jet slot {}", j.slot));
            }
            j.validate()?;
        }
        if c.wings.len() + c.hinges().count() > crate::WING_SLOTS {
            return Err("wing and hinge count exceeds profile".into());
        }
        for (i, w) in c.wings.iter().enumerate() {
            w.validate().map_err(|e| format!("wing {i}: {e}"))?;
        }
        c.members.sort_by_key(|m| m.id);
        let cluster = Cluster::compile_shaped(
            c.members
                .iter()
                .map(Member::part)
                .collect::<Result<_, _>>()?,
            c.welds.clone(),
            c.members
                .iter()
                .filter_map(|m| Some((u64::from(m.id), m.form.clone()?)))
                .collect(),
            Vec3::zeros(),
            Vec3::zeros(),
        )?;
        let dry = cluster.properties()?;
        let hull = cluster.compound()?;
        let sphere = hull.compute_local_bounding_sphere();
        let hull_radius_m = sphere.radius + (sphere.center - dry.center_m).norm();
        if !(0.001..=1e10).contains(&dry.mass_kg)
            || !(0.001..=size * 0.1).contains(&hull_radius_m)
            || dry.inertia_kg_m2.cholesky().is_none()
        {
            return Err("dry mass, inertia or assembly extent beyond flight profile".into());
        }
        c.cells.sort_by_key(|k| k.id);
        let mut ids = BTreeMap::new();
        let mut core_rates = vec![0.; c.cells.len()];
        let mut fastest_rate: f64 = 0.;
        for (i, k) in c.cells.iter().enumerate() {
            k.validate(&cluster)?;
            if let Failure::DisconnectJet(slot) = k.failure
                && !c.jets.iter().any(|j| j.slot == slot)
            {
                return Err(format!("cell {} references a missing jet", k.id));
            }
            if ids.insert(k.id, i).is_some() {
                return Err(format!("duplicate cell {}", k.id));
            }
            if let Some(face) = &k.facet
                && c.cells[..i]
                    .iter()
                    .filter_map(|s| s.facet.as_ref())
                    .any(|prior| {
                        (prior.offset_m - face.offset_m).norm() < 1e-9
                            && prior.normal.dot(&face.normal) > 1. - 1e-9
                    })
            {
                return Err(format!(
                    "duplicate oriented exposure sample at cell {}",
                    k.id
                ));
            }
            fastest_rate = fastest_rate.max(k.conductance_w_k / k.skin_j_k);
            core_rates[i] = k.conductance_w_k;
        }
        if let Some(w) = &c.wheel {
            w.validate()?;
            if !ids.contains_key(&w.heat_cell) {
                return Err("wheel references a missing thermal cell".into());
            }
        }
        for link in &mut c.thermal_links {
            link.cells.sort();
        }
        c.thermal_links.sort_by_key(|e| e.cells);
        let mut seen = BTreeSet::new();
        let mut links = vec![];
        for e in &c.thermal_links {
            let [a, b] = e.cells;
            if a == b || !seen.insert(e.cells) || !(1e-12..=1e10).contains(&e.conductance_w_k) {
                return Err("invalid or duplicate thermal edge".into());
            }
            let i = *ids.get(&a).ok_or("invalid thermal edge source")?;
            let j = *ids.get(&b).ok_or("invalid thermal edge target")?;
            core_rates[i] += e.conductance_w_k;
            core_rates[j] += e.conductance_w_k;
            links.push((i, j, e.conductance_w_k));
        }
        for (r, k) in core_rates.iter().zip(&c.cells) {
            fastest_rate = fastest_rate.max(*r / k.core_j_k);
        }
        // Conservative explicit step against the largest local conductance.
        // A further nonlinear radiation limit is evaluated at the current skin.
        let thermal_step_us = (100_000. / fastest_rate).min(16667.) as i64;
        if thermal_step_us < 1 {
            return Err("thermal stiffness exceeds the microsecond domain".into());
        }
        let skin = if c.cells.iter().any(|k| k.facet.is_some()) {
            if c.members.iter().any(|m| m.lifting || m.hinge.is_some()) {
                return Err(
                    "lifting and hinged members need a craft without authored facets".into(),
                );
            }
            None
        } else {
            let blocks = c.members.iter().map(Member::block);
            let skin = Hull::compile(blocks.collect::<Result<_, _>>()?)?;
            let hinges = c.members.iter_mut().filter_map(|m| m.hinge.as_mut());
            for (h, mix) in hinges.zip(skin.mixes(dry.center_m.coords)?) {
                h.mix.get_or_insert(mix);
            }
            Some(skin)
        };
        Ok(Compiled {
            world,
            skin,
            ground: Ground::compile(p, self.epoch_us)?,
            hull,
            dry_kg: dry.mass_kg,
            dry_center: dry.center_m,
            dry_inertia: dry.inertia_kg_m2,
            hull_radius_m,
            links,
            thermal_step_us,
        })
    }

    pub(crate) fn gravity(&self) -> Gravity<'_> {
        match &self.planet.body {
            Some(shape) => Gravity::Shape(Since(shape, self.epoch_us)),
            None => Gravity::Point(PointMass(self.planet.mu_m3_s2)),
        }
    }

    pub(crate) fn sky<'a>(&'a self, cfg: &'a Compiled) -> Result<Sky<'a>, String> {
        let p = &self.planet;
        Ok(match &cfg.world {
            Some(w) => Sky::World(w, self.epoch_us),
            None => Sky::Column(
                p.air
                    .bind(p.radius_m, p.omega_rad_s, self.epoch_us, i64::MAX)?,
            ),
        })
    }

    pub(crate) fn fuel_inertia(&self) -> f64 {
        0.4 * self.craft.tank_radius_m.powi(2)
    }

    pub(crate) fn check_flight(&self, v: &Vehicle) -> Result<(), String> {
        v.validate()?;
        if v.engine != self.craft.engine
            || v.frame != self.planet.frame
            || v.mu_m3_s2 != self.planet.mu_m3_s2
            || v.cargo_mg != 0
            || v.scheduled()
        {
            return Err("flight handoff has incompatible propulsion, frame, load or plan".into());
        }
        Ok(())
    }
}
