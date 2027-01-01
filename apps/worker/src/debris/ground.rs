//! Ground contact beneath a tumbling assembly, including the rotating
//! planet, water surface and landing decks of the active station.
use super::*;

struct Sample {
    clearance: f64,
    normal: Vec3,
    arm: Vec3,
    velocity: Vec3,
    water: bool,
}

impl Shape {
    /// Point in the supporting face closest to the projected mass centre.
    /// Under a flat part the force acts under its mass, not at an arbitrary
    /// corner. Off an edge the same reaction naturally tips the part over.
    fn underside(&self, up: Vec3) -> Vec3 {
        self.support(up, 0.003).0
    }

    fn support(&self, up: Vec3, band: f64) -> (Vec3, f64) {
        let vertices = &self.hull.vertices;
        let mut arm = vertices[0];
        for &p in &vertices[1..] {
            if p.dot(&up) < arm.dot(&up) {
                arm = p;
            }
        }
        let bottom = arm.dot(&up);
        // Search in the cached dry frame, under the current wet centre.
        let height = bottom + up.dot(&self.offset);
        let target = up * height - self.offset;
        // Project onto the convex contact patch by successively moving
        // along the chord to its most helpful vertex. The patch is thin
        // enough to ignore only millimetres of surface roughness.
        for _ in 0..10 {
            let residual = arm - target;
            let mut step = Vec3::zeros();
            for &p in vertices {
                if p.dot(&up) <= bottom + band && (p - arm).dot(&residual) < step.dot(&residual) {
                    step = p - arm;
                }
            }
            if step.norm_squared() < 1e-14 {
                break;
            }
            arm += step * (-step.dot(&residual) / step.norm_squared()).min(1.);
        }
        (arm + self.offset, height)
    }
}

impl Scene<'_> {
    fn sample(&self, shape: &Shape, pose: Isometry<f64>, time: f64) -> Result<Sample, String> {
        let p = pose.translation.vector;
        let up = p.normalize();
        let (height, normal, speed, water) = if let Some(w) = &self.world {
            let g = w.debris_floor(p, time, shape.radius)?;
            (g.height, g.normal, g.speed, g.water)
        } else {
            (0., up, 0., false)
        };
        let arm = pose.rotation * shape.underside(pose.rotation.inverse_transform_vector(&normal));
        let clearance = (p.norm() - self.pull.r - height) * normal.dot(&up) + normal.dot(&arm);
        let velocity = self.pull.turn().cross(&(p + arm)) + up * speed;
        Ok(Sample {
            clearance,
            normal,
            arm,
            velocity,
            water,
        })
    }

    pub(super) fn floor(
        &self,
        group: &Group,
        path: &Path,
        time: f64,
        dt: f64,
    ) -> Result<Option<(strike::Touch, Vec3, bool)>, String> {
        let shape = &group.shape;
        let p = path.from.translation.vector;
        let q = path.to.translation.vector;
        let sample = |f| self.sample(shape, path.at(f), time + dt * f);
        let a = sample(0.)?;
        let b = sample(1.)?;
        let (f, g) = if a.clearance <= 0. {
            (0., a)
        } else if b.clearance <= 0. {
            let f = a.clearance / (a.clearance - b.clearance);
            (f, sample(f)?)
        } else {
            // Both endpoints can clear the same ridge. Ask the flight
            // terrain sweep about the intervening chord on long passes.
            let step = q - p;
            let relative = step - self.pull.turn().cross(&p) * dt;
            let Some(w) = self.world.as_ref().filter(|w| {
                relative.norm_squared() > 1.
                    && w.surveyed(p, time, shape.radius + 1.)
                    && w.surveyed(q, time + dt, shape.radius + 1.)
            }) else {
                return Ok(None);
            };
            let support = |r: Vec3| {
                let up = path.from.rotation.inverse_transform_vector(&r.normalize());
                -shape.underside(up).dot(&up)
            };
            let slope = if w.sea.is_some() { 1. } else { 0. };
            let Some((_, f)) = w.sweep_floor(
                [p, q],
                [step; 2],
                time,
                dt,
                slope,
                (1e-4, shape.radius, support),
            )?
            else {
                return Ok(None);
            };
            let g = sample(f)?;
            if g.clearance > GAP_M {
                return Ok(None);
            }
            (f, g)
        };
        let relative = path.velocity(f) + path.spin.cross(&g.arm) - g.velocity;
        let speed_m_s = -relative.dot(&g.normal);
        if speed_m_s <= 1e-6 {
            return Ok(None);
        }
        let hit = strike::Touch {
            fraction: f,
            part: group.row.parts[0],
            obstacle: 0,
            point: Point::from(path.at(f).translation.vector + g.arm),
            normal: g.normal,
            depth_m: (-g.clearance).max(0.),
            speed_m_s,
        };
        Ok(Some((hit, g.velocity, g.water)))
    }

    /// A wall cast resolves the first closing point. On a flat roof the
    /// other corners of a thin panel can still sink during the same leg.
    /// Verify the surface below the centre of mass before treating it as
    /// a support patch. Do not reach up to an overpass, or across a gap.
    fn roof_support(
        &self,
        shape: &Shape,
        pose: Isometry<f64>,
        time: f64,
    ) -> Result<Option<Sample>, String> {
        let p = pose.translation.vector;
        let Some(w) = self.world.as_ref().filter(|w| w.surveyed(p, time, 0.)) else {
            return Ok(None);
        };
        let g = w.support_for(p, time, 0.)?;
        let height = p.norm() - self.pull.r - g.height;
        if !g.obstruction || !(0. ..=shape.radius + GAP_M).contains(&height) {
            return Ok(None);
        }
        let normal = p.normalize();
        let up = pose.rotation.inverse_transform_vector(&normal);
        // The contact impulse saw only the first corner. Reconcile the
        // other corners within contact slop, using the actual lowest
        // point for clearance so no part of the patch sinks into the slab.
        let (support, bottom) = shape.support(up, GAP_M);
        let arm = pose.rotation * support;
        let clearance = height + bottom;
        if !(-2. * GAP_M..GAP_M).contains(&clearance) {
            return Ok(None);
        }
        Ok(Some(Sample {
            clearance,
            normal,
            arm,
            velocity: self.pull.turn().cross(&(p + arm)),
            water: false,
        }))
    }

    pub(super) fn finish(
        &self,
        group: &mut Group,
        leg: &Leg,
        time: f64,
        dt: f64,
    ) -> Result<(), String> {
        let row = &mut group.row;
        let shape = &group.shape;
        let pose = leg.path.to;
        row.at_m = pose.translation.vector;
        row.turn = canonical(&pose.rotation);
        row.velocity_m_s = leg.path.velocity[1];
        row.spin_rad_s = pose.rotation.inverse_transform_vector(&leg.spin_end);
        row.resting = leg.resting;
        if row.resting {
            return Ok(());
        }
        let spin = self.pull.turn();
        let mut supported = leg.supported;
        let mut balanced = false;
        let mut fluid = false;
        let near = self.world.as_ref().map_or_else(
            || row.at_m.norm() <= self.pull.r + shape.radius + GAP_M,
            |w| !w.clear_segment(row.at_m, time, 0., shape.radius + GAP_M),
        );
        if near {
            let mut sample = self.sample(shape, pose, time)?;
            if leg.supported
                && sample.clearance >= GAP_M
                && (row.velocity_m_s - spin.cross(&row.at_m)).norm_squared() < 4.
                && let Some(roof) = self.roof_support(shape, pose, time)?
            {
                sample = roof;
            }
            if sample.clearance < 0. {
                // Project only the residual rotation/curvature error. No
                // extra normal velocity from the depth of penetration.
                row.at_m -= sample.normal * sample.clearance;
            }
            if sample.clearance < GAP_M && sample.normal.dot(&row.at_m.normalize()) > 0.75 {
                supported = true;
                fluid = sample.water;
                // Apply the remainder of gravity at the support point.
                // A centre-only correction would let a wing balance on
                // its tip and go to sleep while still tilted in the air.
                let arm = pose
                    .rotation
                    .inverse_transform_vector(&sample.arm.cross(&sample.normal));
                let response = shape.inverse * arm;
                let relative = row.velocity_m_s + leg.spin_end.cross(&sample.arm) - sample.velocity;
                let push = (-relative.dot(&sample.normal)).max(0.) / (1. + arm.dot(&response));
                row.velocity_m_s += sample.normal * push;
                row.spin_rad_s += response * push;
                balanced = fluid || arm.norm() < 0.08 * shape.radius;
            }
        }
        if supported && !row.powered() {
            let velocity = spin.cross(&row.at_m);
            let omega = pose.rotation.inverse_transform_vector(&spin);
            let mut v = row.velocity_m_s - velocity;
            let mut w = row.spin_rad_s - omega;
            // A finite contact patch dissipates rocking. On a solid, the
            // Coulomb limit also bounds the rolling/sliding deceleration.
            let resistance = (self.pull.mu / row.at_m.norm_squared()) * FRICTION * dt;
            v *= (1. - resistance / v.norm().max(1e-12)).max(0.);
            w *= (-dt * 4.).exp();
            if fluid {
                v *= (-dt * 4.).exp();
                w *= (-dt * 6.).exp();
            }
            row.resting = balanced && v.norm() + w.norm() * shape.radius < 0.22;
            row.velocity_m_s = if row.resting { velocity } else { velocity + v };
            row.spin_rad_s = if row.resting { omega } else { omega + w };
        }
        if !row.at_m.norm().is_finite()
            || !row.velocity_m_s.norm().is_finite()
            || !row.spin_rad_s.norm().is_finite()
        {
            return Err("nonfinite detached motion".into());
        }
        Ok(())
    }
}
