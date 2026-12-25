//! Restricted test-particle flight in a prescribed, hierarchical ephemeris.
//! Translated frames change numerical conditioning only. All sources continue
//! contributing on both sides of a transition.
use crate::Definition;
use gravity_dynamics::{Body, Field, integrate};
use gravity_regions::Occluder;
use gravity_spatial::{Frame, Motion, Rotation, Vec3};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Probe {
    pub frame: u16,
    #[serde(with = "gravity_runtime::instant")]
    pub at_us: i64,
    pub local: Body,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Switch {
    pub before: Probe,
    pub after: Probe,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Passage {
    pub end: Probe,
    pub changes: Vec<Switch>,
    /// A possible physical boundary, requiring a contact or atmosphere model.
    /// This query stops *before* uncertainty becomes overlap. It awards no hit.
    pub exclusion: Option<u16>,
    pub steps: u32,
}

#[derive(Clone, Copy)]
struct Rail {
    parent: usize,
    omega: f64,
    phase: f64,
    x: Vec3,
    y: Vec3,
}
#[derive(Clone, Copy, Default)]
struct Pose {
    r: Vec3,
    v: Vec3,
    a: Vec3,
}
#[derive(Clone)]
pub struct System {
    def: Definition,
    rails: Vec<Rail>,
    max_accel: f64,
}
impl System {
    pub fn new(def: Definition) -> Result<Self, String> {
        def.validate()?;
        let mut rails = Vec::with_capacity(def.worlds.len());
        let mut max_accel = 0.;
        for w in &def.worlds {
            max_accel += w.mu_m3_s2 / w.exclusion_m().powi(2);
            let rail = if let Some(o) = w.orbit {
                let parent = def
                    .worlds
                    .binary_search_by_key(&o.parent, |w| w.id)
                    .map_err(|_| "unknown parent")?;
                let rotation = Rotation::from_euler_angles(o.inclination_rad, 0., o.node_rad);
                let omega = (def.worlds[parent].mu_m3_s2 / o.radius_m.powi(3)).sqrt();
                max_accel += omega.powi(2) * o.radius_m;
                Rail {
                    parent,
                    omega,
                    phase: o.phase_rad,
                    x: rotation * Vec3::x() * o.radius_m,
                    y: rotation * Vec3::y() * o.radius_m,
                }
            } else {
                Rail {
                    parent: 0,
                    omega: 0.,
                    phase: 0.,
                    x: Vec3::zeros(),
                    y: Vec3::zeros(),
                }
            };
            rails.push(rail);
        }
        Ok(Self {
            def,
            rails,
            max_accel,
        })
    }
    pub fn definition(&self) -> &Definition {
        &self.def
    }
    fn index(&self, id: u16) -> Result<usize, String> {
        self.def
            .worlds
            .binary_search_by_key(&id, |w| w.id)
            .map_err(|_| "unknown body frame".into())
    }
    fn elapsed(&self, at: i64) -> Result<f64, String> {
        if !(self.def.epoch_us..=self.def.valid_until_us).contains(&at) {
            return Err("ephemeris horizon".into());
        }
        Ok((at - self.def.epoch_us) as f64 / 1e6)
    }
    fn poses(&self, seconds: f64) -> Vec<Pose> {
        let mut poses = Vec::with_capacity(self.rails.len());
        poses.push(Pose::default());
        for rail in &self.rails[1..] {
            let (s, c) = (rail.phase + rail.omega * seconds).sin_cos();
            let parent = poses[rail.parent];
            let radius = rail.x * c + rail.y * s;
            poses.push(Pose {
                r: parent.r + radius,
                v: parent.v + (rail.y * c - rail.x * s) * rail.omega,
                a: parent.a - radius * rail.omega.powi(2),
            });
        }
        poses
    }
    /// Parent is always the system inertial frame 0, including for nested moons.
    pub fn frame(&self, id: u16, at_us: i64) -> Result<Frame, String> {
        let i = self.index(id)?;
        let p = self.poses(self.elapsed(at_us)?)[i];
        Ok(Frame {
            id: id.into(),
            origin: Motion {
                frame: 0,
                at_us,
                position_m: p.r.into(),
                velocity_m_s: p.v,
            },
            child_to_parent: Rotation::identity(),
            omega_rad_s: Vec3::zeros(),
            acceleration_m_s2: p.a,
        })
    }
    pub fn occluders(&self, at_us: i64) -> Result<Vec<Occluder>, String> {
        Ok(self
            .poses(self.elapsed(at_us)?)
            .into_iter()
            .zip(&self.def.worlds)
            .map(|(pose, b)| Occluder {
                center_m: pose.r,
                radius_m: b.radius_m,
            })
            .collect())
    }
    pub fn inertial(&self, p: Probe) -> Result<Body, String> {
        check(p.local)?;
        let motion = self.frame(p.frame, p.at_us)?.lift(Motion {
            frame: p.frame.into(),
            at_us: p.at_us,
            position_m: p.local.r_m.into(),
            velocity_m_s: p.local.v_m_s,
        })?;
        Ok(Body {
            r_m: motion.position_m.coords,
            v_m_s: motion.velocity_m_s,
            ..p.local
        })
    }
    fn lower(&self, frame: u16, at_us: i64, state: Body) -> Result<Probe, String> {
        let local = self.frame(frame, at_us)?.lower(Motion {
            at_us,
            frame: 0,
            position_m: state.r_m.into(),
            velocity_m_s: state.v_m_s,
        })?;
        Ok(Probe {
            frame,
            at_us,
            local: Body {
                r_m: local.position_m.coords,
                v_m_s: local.velocity_m_s,
                ..state
            },
        })
    }
    /// Select the deepest enclosing reference sphere for a new physical body.
    pub fn enter(&self, at_us: i64, inertial: Body) -> Result<Probe, String> {
        check(inertial)?;
        let mut frame = self.def.worlds[0].id;
        for (p, w) in self
            .poses(self.elapsed(at_us)?)
            .iter()
            .zip(&self.def.worlds)
        {
            let range = (p.r - inertial.r_m).norm();
            if range <= w.exclusion_m() {
                return Err("inside physical exclusion".into());
            }
            if range < w.reference_m {
                frame = w.id;
            }
        }
        self.lower(frame, at_us, inertial)
    }
    /// Position and velocity translation at a common instant, without an impulse.
    pub fn rebase(&self, p: Probe, to: u16) -> Result<Probe, String> {
        self.lower(to, p.at_us, self.inertial(p)?)
    }
    pub fn local_acceleration(&self, p: Probe) -> Result<Vec3, String> {
        check(p.local)?;
        let field = Gravity {
            system: self,
            index: self.index(p.frame)?,
            since: self.elapsed(p.at_us)?,
        };
        let a = field.acceleration(0., &p.local);
        if !a.norm().is_finite() {
            return Err("singular field".into());
        }
        Ok(a)
    }
    /// Bounded conservative advancement. Until an atmosphere or body is reached,
    /// every relative acceleration is bounded by the sum of surface gravities
    /// and rail accelerations. For each boundary solve d = |v| h + A h²/2.
    /// Rounding h down prevents a fast fly-through between samples. At the last
    /// microsecond, an early coordinate change is safe. A contact needs refinement.
    pub fn advance(&self, start: Probe, until_us: i64, budget: u32) -> Result<Passage, String> {
        self.elapsed(start.at_us)?;
        self.elapsed(until_us)?;
        check(start.local)?;
        self.index(start.frame)?;
        if !(1..=65_536).contains(&budget)
            || !(0..=604_800_000_000).contains(&(until_us - start.at_us))
        {
            return Err("invalid passage bounds".into());
        }
        let mut path = Passage {
            end: start,
            changes: Vec::new(),
            steps: 0,
            exclusion: None,
        };
        while path.end.at_us < until_us {
            if path.steps >= budget {
                return Err("passage work exhausted".into());
            }
            path.steps += 1;
            let p = path.end;
            let since = self.elapsed(p.at_us)?;
            let idx = self.index(p.frame)?;
            let centers = self.poses(since);
            let mut step = (until_us - p.at_us).min(120_000_000);
            let mut change = None;
            for (i, (center, w)) in centers.iter().zip(&self.def.worlds).enumerate() {
                let r = (centers[idx].r - center.r) + p.local.r_m;
                let v = (centers[idx].v - center.v) + p.local.v_m_s;
                let pad = 0.001
                    + 64.
                        * f64::EPSILON
                        * (centers[idx].r.norm() + center.r.norm() + p.local.r_m.norm());
                let distance = r.norm();
                let safe_us = |margin: f64| -> i64 {
                    let d = margin - pad;
                    if d <= 0. {
                        return 0;
                    }
                    (2e6 * d / (v.norm() + (v.norm_squared() + 2. * self.max_accel * d).sqrt()))
                        .floor() as i64
                };
                let clearance = safe_us(distance - w.exclusion_m());
                if clearance == 0 {
                    path.exclusion = Some(w.id);
                    return Ok(path);
                }
                step = step.min(clearance);
                let boundary = if i == idx && i != 0 {
                    Some((
                        safe_us(w.exit_m() - distance),
                        self.def.worlds[self.rails[idx].parent].id,
                    ))
                } else if i != 0 && self.rails[i].parent == idx {
                    Some((safe_us(distance - w.reference_m), w.id))
                } else {
                    None
                };
                if let Some((duration, to)) = boundary {
                    if duration == 0 {
                        change = Some(to);
                    } else {
                        step = step.min(duration);
                    }
                }
            }
            if let Some(to) = change {
                path.end = self.rebase(p, to)?;
                path.changes.push(Switch {
                    before: p,
                    after: path.end,
                });
                continue;
            }
            let field = Gravity {
                system: self,
                index: idx,
                since,
            };
            path.end.local = integrate(p.local, &field, step as f64 / 1e6, None, 60)?;
            check(path.end.local)?;
            path.end.at_us += step;
        }
        Ok(path)
    }
}
fn check(s: Body) -> Result<(), String> {
    if !(1e-6..=1e15).contains(&s.mass_kg)
        || !(0.0..=1e14).contains(&s.r_m.norm())
        || !(0.0..=1e7).contains(&s.v_m_s.norm())
    {
        return Err("invalid test particle".into());
    }
    Ok(())
}

struct Gravity<'a> {
    system: &'a System,
    index: usize,
    since: f64,
}
impl Field for Gravity<'_> {
    fn acceleration(&self, t: f64, s: &Body) -> Vec3 {
        let centers = self.system.poses(self.since + t);
        let origin = centers[self.index];
        let mut relative = Vec3::zeros();
        let mut bias = -origin.a;
        let x = s.r_m;
        for (i, (p, w)) in centers.iter().zip(&self.system.def.worlds).enumerate() {
            let d = p.r - origin.r;
            let r = d - x;
            if i != self.index && 4. * x.norm_squared() < d.norm_squared() {
                // Evaluate g(d-x)-g(d) without subtracting nearly equal vectors.
                // Rails are prescribed, so retain the difference between g(d)
                // and the *actual* acceleration of the translated origin.
                let u = (x.norm_squared() - 2. * d.dot(&x)) / d.norm_squared();
                let diff = (-1.5 * u.ln_1p()).exp_m1();
                let scale = w.mu_m3_s2 / d.norm().powi(3);
                bias += d * scale;
                relative += (d * diff - x * (1. + diff)) * scale;
            } else {
                relative += r * (w.mu_m3_s2 / r.norm().powi(3));
            }
        }
        relative + bias
    }
}
