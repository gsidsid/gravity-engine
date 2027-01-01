//! Free flight of one connected group. Inertial state persists across
//! landing charts. Use the same two-body coast, moving air and exposed
//! faces as the flight worker.
use super::*;

impl Shape {
    /// Split torque-free rotation into a rotation about fixed angular
    /// momentum and two about principal axes. A symmetric top is exact.
    /// Each sub-flow preserves the inertial momentum even in long coasts.
    pub(super) fn turn(&self, mut turn: Rotation, spin: Vec3, dt: f64) -> (Rotation, Vec3) {
        let momentum = turn * (self.inertia * spin);
        let [lo, mid, hi] = self.principal;
        turn = Rotation::from_scaled_axis(momentum * (dt * mid.0)) * turn;
        let steps = (dt * spin.norm() / 0.4).ceil().clamp(1., 32.) as u32;
        let h = dt / f64::from(steps);
        for _ in 0..steps {
            for ((rate, axis), t) in [(lo, h * 0.5), (hi, h), (lo, h * 0.5)] {
                let angle = (rate - mid.0) * momentum.dot(&(turn * axis)) * t;
                turn *= Rotation::from_scaled_axis(axis * angle);
            }
        }
        turn.renormalize();
        let spin = self.inverse * turn.inverse_transform_vector(&momentum);
        (turn, spin)
    }
}

impl Debris {
    pub(super) fn powered(&self) -> bool {
        self.outlets
            .iter()
            .any(|o| o.fuel_kg > 0. && o.force_n.norm_squared() > 0.)
    }

    /// One tank share per lit outlet. A final partial interval applies
    /// thrust for exactly the time the remaining fuel can support.
    fn burn(&mut self, dt: f64) -> (Vec3, Vec3, Vec3, f64) {
        let (mut impulse, mut angular, mut travel) = (Vec3::zeros(), Vec3::zeros(), Vec3::zeros());
        let mut used = 0.;
        for o in &mut self.outlets {
            let rate = o.force_n.norm() / o.exhaust_m_s;
            if rate == 0. || o.fuel_kg == 0. {
                continue;
            }
            let mass = (rate * dt).min(o.fuel_kg);
            let duration = mass / rate;
            let j = o.force_n * duration;
            impulse += j;
            angular += (o.at_m - self.center_m).cross(&j);
            travel += j * (dt - 0.5 * duration);
            o.fuel_kg -= mass;
            used += mass;
        }
        self.outlets.retain(|o| o.fuel_kg > 0.);
        (impulse, angular, travel, used)
    }
}

impl Scene<'_> {
    /// No mesh lookup or air sampling while attached to the turning
    /// surface. Keep the actual velocity for a subsequent encounter.
    fn rest(&self, at: Vec3, turn: Rotation, dt: f64) -> Path {
        let spin = self.pull.turn();
        let drift = Rotation::from_scaled_axis(spin * dt);
        let end = drift * at;
        Path {
            from: Isometry::from_parts(at.into(), turn),
            to: Isometry::from_parts(end.into(), drift * turn),
            velocity: [spin.cross(&at), spin.cross(&end)],
            spin,
        }
    }

    pub(super) fn predict(&self, group: &mut Group, time: f64, dt: f64) -> Result<Leg, String> {
        let shape = &group.shape;
        let row = &mut group.row;
        let mass = self.q.dry_kg * shape.share + row.outlets.iter().map(|o| o.fuel_kg).sum::<f64>();
        let (p, v, spin, turn) = (
            row.at_m,
            row.velocity_m_s,
            row.spin_rad_s,
            rotation(row.turn)?,
        );
        if row.resting && !row.powered() {
            return Ok(Leg {
                path: self.rest(p, turn, dt),
                spin_end: self.pull.turn(),
                inverse_kg: 1. / mass,
                inverse_inertia: shape.inverse / mass,
                resting: true,
                supported: false,
            });
        }

        let (thrust, twist, travel, used) = row.burn(dt);
        let average = mass - 0.5 * used;
        let mut linear = Vec3::zeros();
        let mut angular = Vec3::zeros();
        if let Some(w) = &self.world
            && p.norm() - self.pull.r < AIR_M
        {
            let (air, _) = self.q.weather.observe(w, p, (time * 1e6).round() as i64)?;
            if air.density_kg_m3 > 0. {
                let wind = turn.inverse_transform_vector(&(v - air.velocity_m_s));
                let (force, torque) =
                    self.design
                        .detached_load(&row.parts, shape.center, air, wind, spin)?;
                linear = force * (dt / average);
                angular = shape.inverse * torque * (dt / average);
                // Limit explicit aerodynamic work to the kinetic energy
                // available in the local air frame. A very light flap must
                // not accelerate through rest on a coarse step.
                let work = -(wind.dot(&linear) + spin.dot(&(shape.inertia * angular)));
                let cost = linear.norm_squared() + angular.dot(&(shape.inertia * angular));
                if cost > work && cost > 1e-20 {
                    let f = (work / cost).clamp(0., 1.);
                    linear *= f;
                    angular *= f;
                }
            }
        }
        angular += shape.inverse * twist / average;
        let (end_turn, end_spin) = shape.turn(turn, spin + angular * 0.5, dt);
        let end_spin = end_spin + angular * 0.5;
        let mid = turn.try_slerp(&end_turn, 0.5, 1e-12).unwrap_or(turn);
        let impulse = turn * linear + mid * (thrust / average);
        let (end, velocity) =
            if (self.world.is_none() || p.norm() - self.pull.r >= AIR_M) && used == 0. {
                let (r, v) = gravity_dynamics::coast(self.pull.mu, p.into(), v.into(), dt)?;
                (Vec3::from(r), Vec3::from(v))
            } else {
                // Kick-drift-kick, with the thrust centroid at the middle
                // of each reservoir's actual burn.
                let gravity = |r: Vec3| r * (-self.pull.mu / r.norm().powi(3));
                let g = gravity(p);
                let end = p + (v + 0.5 * (g * dt + turn * linear)) * dt + mid * (travel / average);
                (end, v + impulse + (g + gravity(end)) * (dt * 0.5))
            };
        let inverse_kg = 1. / (mass - used);
        Ok(Leg {
            path: Path {
                from: Isometry::from_parts(p.into(), turn),
                to: Isometry::from_parts(end.into(), end_turn),
                velocity: [v, velocity],
                spin: turn * spin,
            },
            spin_end: end_turn * end_spin,
            inverse_kg,
            inverse_inertia: shape.inverse * inverse_kg,
            resting: false,
            supported: false,
        })
    }
}
