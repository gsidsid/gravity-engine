use gravity_assembly::{Cluster, Part, Port, Pose, Socket};
use gravity_environment::Thermal;
use gravity_networks::{Demand, Network};
use gravity_runtime::Id;
use gravity_spatial::{Point, Rotation, Vec3};
use rapier3d_f64::prelude::{MassProperties, SharedShape};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Serialize, Deserialize)]
pub struct Hardware {
    pub dry: Cluster,
    pub heat: Thermal,
    pub failure_k: f64,
    pub impulse_limit_ns: f64,
    pub tank_radius_m: f64,
    pub bus: Network,
    pub source: Id,
    pub controllers: Id,
    pub standby_mw: u64,
    pub engine_heat_w_per_n: f64,
    /// Fractions in stable ascending member ID order.
    pub engine_heat_fraction: Vec<f64>,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Rig {
    pub hardware: u64,
    pub orientation: Rotation,
    pub spin: Vec3,
    pub cells: Vec<Thermal>,
    pub bus: Network,
    pub consumed_mj: u64,
    pub remainder: u64,
    pub failed: bool,
    pub powered: bool,
    pub last_hit_us: Option<i64>,
    pub hold: bool,
    pub clear_us: i64,
}
#[derive(Clone)]
pub(crate) struct Compiled {
    pub shape: SharedShape,
    pub dry: MassProperties,
    pub bound_m: f64,
}
/// Contact shape of a welded hull. Boxes that share a whole face become one box,
/// so the solver has fewer pairs to visit. The outline and the mass stay the same.
fn joined(members: Vec<(Pose, SharedShape)>) -> SharedShape {
    let mut boxes = Vec::<(Pose, Vec3)>::new();
    let mut shapes = Vec::new();
    for (pose, shape) in members {
        match shape.as_cuboid() {
            Some(cuboid) => boxes.push((pose, cuboid.half_extents)),
            None => shapes.push((pose, shape)),
        }
    }
    let mut i = 0;
    while i < boxes.len() {
        let found = (i + 1..boxes.len()).find_map(|j| Some((j, join(&boxes[i], &boxes[j])?)));
        if let Some((j, both)) = found {
            boxes[i] = both;
            boxes.remove(j);
            // The larger box may now match one that was passed over.
            i = 0;
        } else {
            i += 1;
        }
    }
    shapes.extend(
        boxes
            .into_iter()
            .map(|(pose, h)| (pose, SharedShape::cuboid(h.x, h.y, h.z))),
    );
    SharedShape::compound(shapes)
}
/// One box that fills exactly the space of two, if there is one.
fn join(a: &(Pose, Vec3), b: &(Pose, Vec3)) -> Option<(Pose, Vec3)> {
    const SAME: f64 = 1e-9;
    let near = |x: f64, y: f64| (x - y).abs() <= SAME * (1. + x.abs().max(y.abs()));
    if a.0.rotation.angle_to(&b.0.rotation) > SAME {
        return None;
    }
    let gap = a.0.inverse_transform_point(&b.0.translation.vector.into());
    let axis = (0..3).find(|&k| near(gap[k].abs(), a.1[k] + b.1[k]))?;
    if (0..3).any(|k| k != axis && !(near(gap[k], 0.) && near(a.1[k], b.1[k]))) {
        return None;
    }
    let mut half = a.1;
    half[axis] += b.1[axis];
    let mut shift = Vec3::zeros();
    shift[axis] = b.1[axis].copysign(gap[axis]);
    let center = a.0 * Point::from(shift);
    Some((Pose::from_parts(center.coords.into(), a.0.rotation), half))
}
/// Equal in every bit.
fn same(a: &Thermal, b: &Thermal) -> bool {
    let bits = |t: &Thermal| {
        [
            t.skin_k,
            t.core_k,
            t.skin_j_k,
            t.core_j_k,
            t.conductance_w_k,
            t.radiating_m2,
        ]
        .map(f64::to_bits)
    };
    bits(a) == bits(b)
}
impl Hardware {
    pub fn install(&self, hardware: u64, hold: bool) -> Result<Rig, String> {
        self.validate()?;
        Ok(Rig {
            hardware,
            orientation: Rotation::identity(),
            spin: Vec3::zeros(),
            cells: vec![self.heat; self.dry.parts().len()],
            bus: self.bus.clone(),
            consumed_mj: 0,
            remainder: 0,
            failed: false,
            powered: true,
            last_hit_us: None,
            hold,
            clear_us: 0,
        })
    }
    pub fn validate(&self) -> Result<(), String> {
        if self.dry.parts().is_empty()
            || self.engine_heat_fraction.len() != self.dry.parts().len()
            || self
                .engine_heat_fraction
                .iter()
                .any(|x| !(0.0..=1.).contains(x))
            || (self.engine_heat_fraction.iter().sum::<f64>() - 1.).abs() > 1e-10
            || !(1.0..=1e12).contains(&self.impulse_limit_ns)
            || !(1.0..=1e6).contains(&self.failure_k)
            || !(1e-4..=1e4).contains(&self.tank_radius_m)
            || !(0.0..=1e6).contains(&self.engine_heat_w_per_n)
            || self.standby_mw > 1_000_000_000
            || self.source == self.controllers
            || self
                .bus
                .ports
                .get(&self.source)
                .is_none_or(|p| p.dimension != "mJ")
            || self
                .bus
                .ports
                .get(&self.controllers)
                .is_none_or(|p| p.dimension != "mJ" || p.units != 0)
        {
            return Err("invalid thermal, electrical or tank definition".into());
        }
        self.bus.clone().step(1, &[])?;
        if {
            let mut test = self.heat;
            test.advance(1, 0., self.failure_k)?
        }
        .is_some()
        {
            return Err("thermal limit at creation".into());
        }
        Ok(())
    }
    pub(crate) fn compile(&self) -> Result<Compiled, String> {
        self.validate()?;
        // The bound comes from the members, so joining them cannot change which craft wake.
        let bounds = self.dry.compound()?.compute_local_bounding_sphere();
        let members = self.dry.parts().values();
        let members = members.map(|p| Ok((p.pose, self.dry.shape(p)?)));
        let shape = joined(members.collect::<Result<_, String>>()?);
        let dry = self.dry.mass_properties()?;
        let bound_m = bounds.radius + (bounds.center - dry.local_com).norm();
        Ok(Compiled {
            shape,
            dry,
            bound_m,
        })
    }
    pub(crate) fn inertia(
        &self,
        dry: MassProperties,
        total: f64,
    ) -> Result<MassProperties, String> {
        let load = total - dry.mass();
        if load < -1e-8 {
            return Err("wet mass smaller than dry assembly".into());
        }
        if load <= 1e-10 {
            return Ok(dry);
        }
        // Centered spherical fluid reservoir. Its shape is part of the dry hull.
        Ok(dry
            + MassProperties::new(
                dry.local_com,
                load,
                Vec3::repeat(0.4 * load * self.tank_radius_m.powi(2)),
            ))
    }
}
impl Rig {
    pub fn validate(&self, def: &Hardware) -> Result<(), String> {
        let supply = self
            .bus
            .ports
            .get(&def.source)
            .ok_or("missing electrical supply")?;
        if self.cells.len() != def.dry.parts().len()
            || self.cells.len() != def.engine_heat_fraction.len()
            || self.remainder >= 1_000_000
            || supply.units.checked_add(self.consumed_mj) != Some(def.bus.ports[&def.source].units)
            || self.cells.iter().any(|t| {
                !t.skin_k.is_finite() || !t.core_k.is_finite() || t.skin_k <= 0. || t.core_k <= 0.
            })
            || !(0.0..1e-9).contains(&(self.orientation.norm() - 1.).abs())
            || !self.spin.norm().is_finite()
        {
            return Err("component continuity or electrical balance".into());
        }
        Ok(())
    }
    pub fn core_peak(&self) -> f64 {
        self.cells.iter().map(|c| c.core_k).fold(0., f64::max)
    }
    /// First whole microsecond containing electrical exhaustion. Standby is
    /// milliwatts, inventory is millijoules. The residual is a millionth of a
    /// millijoule already allocated to the previous interval.
    pub fn next_power_edge(&self, def: &Hardware, max_us: i64) -> Result<i64, String> {
        if max_us <= 0 || self.remainder >= 1_000_000 || def.standby_mw > 1_000_000_000 {
            return Err("invalid power horizon or rate".into());
        }
        if def.standby_mw == 0 || !self.powered {
            return Ok(max_us);
        }
        let stock = self
            .bus
            .ports
            .get(&def.source)
            .ok_or("missing electrical supply")?
            .units;
        let remaining = (u128::from(stock) * 1_000_000)
            .checked_sub(u128::from(self.remainder))
            .ok_or("unfunded fractional power")?;
        Ok(remaining
            .div_ceil(u128::from(def.standby_mw))
            .clamp(1, max_us as u128) as i64)
    }

    pub fn advance(
        &mut self,
        def: &Hardware,
        us: i64,
        thrust_n: f64,
    ) -> Result<Option<&'static str>, String> {
        let mut burnt = vec![];
        let power = self.advance_parts(def, us, thrust_n, |_| false, &mut burnt)?;
        // Heat is the later of the two, and one hot part loses a plain ship.
        Ok(if burnt.is_empty() {
            power
        } else {
            Some("OVERHEAT")
        })
    }
    /// The same interval for a ship whose parts fail one by one. `spent` parts
    /// have no temperature limit left. `burnt` lists parts that reach theirs now.
    pub(crate) fn advance_parts(
        &mut self,
        def: &Hardware,
        us: i64,
        thrust_n: f64,
        spent: impl Fn(usize) -> bool,
        burnt: &mut Vec<usize>,
    ) -> Result<Option<&'static str>, String> {
        let mut next = self.clone();
        let failure = next.apply_interval(def, us, thrust_n, spent, burnt)?;
        *self = next;
        Ok(failure)
    }
    fn apply_interval(
        &mut self,
        def: &Hardware,
        us: i64,
        thrust_n: f64,
        spent: impl Fn(usize) -> bool,
        burnt: &mut Vec<usize>,
    ) -> Result<Option<&'static str>, String> {
        if !(1..=1_000_000).contains(&us)
            || !thrust_n.is_finite()
            || thrust_n < 0.
            || self.cells.is_empty()
            || self.cells.len() != def.engine_heat_fraction.len()
        {
            return Err("invalid interval, thrust or thermal model".into());
        }
        if self.next_power_edge(def, us)? < us {
            return Err("unresolved power edge".into());
        }
        let available = self
            .bus
            .ports
            .get(&def.source)
            .ok_or("missing electrical supply")?
            .units;
        let amount = self.remainder + def.standby_mw * us as u64;
        let mj = (amount / 1_000_000).min(available);
        self.remainder = if mj == available {
            0
        } else {
            amount % 1_000_000
        };
        let mut failure = None;
        let mut dissipated = 0.;
        if mj > 0 {
            let work = Demand {
                id: def.controllers,
                priority: 0,
                inputs: [(def.controllers, mj)].into(),
            };
            let a = self.bus.step(us as u64, &[work])?;
            self.powered = a.served == [def.controllers];
            if self.powered {
                self.consumed_mj = self
                    .consumed_mj
                    .checked_add(mj)
                    .ok_or("power ledger overflow")?;
                dissipated = mj as f64 * 1000. / us as f64;
            } else {
                failure = Some("POWER_LOST")
            }
        }
        if def.standby_mw > 0 && self.bus.ports[&def.source].units == 0 && self.powered {
            self.powered = false;
            failure = Some("POWER_LOST");
        }
        let each = dissipated / self.cells.len() as f64;
        // Most parts of a cool ship are in exactly the same state and get the same
        // heat, so the result of one is the result of the next.
        let mut last: Option<(Thermal, f64, bool, Thermal, i64)> = None;
        for (index, cell) in self.cells.iter_mut().enumerate() {
            let power = each + def.engine_heat_fraction[index] * def.engine_heat_w_per_n * thrust_n;
            let limited = !self.failed && !spent(index);
            if let Some((before, heat, limit, after, dt)) = last
                && limit == limited
                && heat.to_bits() == power.to_bits()
                && same(&before, cell)
            {
                *cell = after;
                if dt >= 0 {
                    burnt.push(index);
                }
                continue;
            }
            let before = *cell;
            let mut crossed = -1;
            let mut left = us;
            if limited && let Some(dt) = cell.advance(us, power, def.failure_k)? {
                if dt < us && dt > 0 {
                    return Err("unresolved interior heat crossing".into());
                }
                burnt.push(index);
                crossed = dt;
                left -= dt;
            } else if limited {
                left = 0
            }
            if left > 0 && cell.advance(left, power, 1e9)?.is_some() {
                return Err("heat domain".into());
            }
            last = Some((before, power, limited, *cell, crossed));
        }
        Ok(failure)
    }
}

/// Data-oriented test fixture. Part keys are local to a stable assembly ID.
pub fn beam(members: u32, dry_kg: f64) -> Result<Hardware, String> {
    if !(1..=256).contains(&members) {
        return Err("member count".into());
    }
    let half = 2. / members as f64;
    let mut parts = vec![];
    let mut links = vec![];
    for k in 1..=members as u64 {
        let mut sockets = BTreeMap::new();
        for (id, direction) in [(1, -1.), (2, 1.)] {
            sockets.insert(
                id,
                Socket {
                    kind: "flange".into(),
                    outward: Vec3::x() * direction,
                    offset_m: Point::new(direction * half, 0., 0.),
                },
            );
        }
        parts.push(Part {
            id: k,
            pose: Pose::translation((2. * k as f64 - 1. - members as f64) * half, 0., 0.),
            mass_kg: dry_kg / members as f64,
            half_extents_m: Vec3::new(half, 0.25, 0.25),
            sockets,
            damage_j: 0.,
            last_contact: None,
        });
        if k > 1 {
            links.push([Port(k - 1, 2), Port(k, 1)])
        }
    }
    let mut bus = Network::default();
    for (id, units) in [(Id(1), 100_000_000_000), (Id(2), 0)] {
        bus.ports.insert(
            id,
            gravity_networks::Port {
                dimension: "mJ".into(),
                capacity: 100_000_000_000,
                units,
            },
        );
    }
    bus.links.insert(
        Id(3),
        gravity_networks::Link {
            from: Id(1),
            to: Id(2),
            per_sec: 100_000_000,
            enabled: true,
            residual: 0,
        },
    );
    Ok(Hardware {
        dry: Cluster::compile(parts, links, Vec3::zeros(), Vec3::zeros())?,
        heat: Thermal {
            skin_k: 290.,
            core_k: 290.,
            skin_j_k: 4_000.,
            core_j_k: 12_000.,
            conductance_w_k: 25.,
            radiating_m2: 0.01,
        },
        failure_k: 820.,
        impulse_limit_ns: 2_000.,
        tank_radius_m: 0.2,
        bus,
        source: Id(1),
        controllers: Id(2),
        standby_mw: 20_000,
        engine_heat_w_per_n: 5.,
        engine_heat_fraction: (0..members).map(|i| if i == 0 { 1. } else { 0. }).collect(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Joins boxes given by centre and half extents, checks that the hull still fills
    /// exactly the same space, and returns how many shapes are left.
    fn left(boxes: &[([f64; 3], [f64; 3])], others: &[(Pose, SharedShape)]) -> usize {
        // Any pose will do, but not one lined up with the axes.
        let turned = Pose::new(Vec3::new(3., -2., 1.), Vec3::new(0.3, 0.8, -1.1));
        let mut members: Vec<_> = boxes
            .iter()
            .map(|&(at, h)| {
                let pose = turned * Pose::translation(at[0], at[1], at[2]);
                (pose, SharedShape::cuboid(h[0], h[1], h[2]))
            })
            .collect();
        members.extend(others.iter().map(|(p, s)| (turned * p, s.clone())));
        let hull = joined(members.clone());
        let steps = || (0..30).map(|i| -3.03 + 0.2 * f64::from(i));
        for (x, y, z) in
            steps().flat_map(|x| steps().flat_map(move |y| steps().map(move |z| (x, y, z))))
        {
            let at = turned * Point::new(x, y, z);
            let before = members.iter().any(|(p, s)| s.contains_point(p, &at));
            assert_eq!(hull.contains_point(&Pose::identity(), &at), before, "{at}");
        }
        hull.as_compound().unwrap().shapes().len()
    }
    #[test]
    fn boxes_that_share_a_face_become_one() {
        let half = [0.5; 3];
        let row = [0., 1., 2., -1.].map(|x| ([x, 0., 0.], half));
        assert_eq!(left(&row, &[]), 1);
        // Two rows of two join into bars, and the bars into a plate.
        let plate = [[0., 0.], [1., 1.], [1., 0.], [0., 1.]].map(|[x, y]| ([x, y, 0.], half));
        assert_eq!(left(&plate, &[]), 1);
        // Lengths may differ along the row.
        assert_eq!(
            left(&[([0.; 3], half), ([1.5, 0., 0.], [1., 0.5, 0.5])], &[]),
            1
        );
    }
    #[test]
    fn other_hulls_keep_their_outline() {
        let half = [0.5; 3];
        let corner = [([0.; 3], half), ([1., 0., 0.], half), ([0., 1., 0.], half)];
        assert_eq!(left(&corner, &[]), 2);
        // Apart, overlapping, shifted along the face, and of another width.
        for (at, h) in [
            ([1.1, 0., 0.], half),
            ([0.9, 0., 0.], half),
            ([1., 0.1, 0.], half),
            ([1., 0., 0.], [0.5, 0.5, 0.4]),
        ] {
            assert_eq!(left(&[([0.; 3], half), (at, h)], &[]), 2, "{at:?}");
        }
        let turned = (
            Pose::new(Vec3::x(), Vec3::x() * 0.2),
            SharedShape::cuboid(0.5, 0.5, 0.5),
        );
        let tank = (Pose::translation(0., 0., 1.), SharedShape::ball(0.5));
        assert_eq!(left(&[([0.; 3], half)], &[turned, tank]), 3);
    }
}
