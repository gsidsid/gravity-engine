use super::{
    DELAY_US, Ground, Track,
    frame::{Anchor, State},
    terrain::{Cache, Cover},
};
use gravity_contact::{Contact, Island, Placed, Wrench};
use gravity_coupling::{Physical, Resolution, Resolved};
use gravity_dynamics::Body;
use gravity_spatial::{Motion, Vec3, rotation};
use rapier3d_f64::prelude::{Isometry, MassProperties, SharedShape};
use std::collections::{BTreeMap, BTreeSet};

const SITE: u64 = 28;
const GROUND: u64 = 0;
const QUIET_M_S: f64 = 0.02;
type Fact = (u64, &'static str, f64);

struct Craft {
    id: u64,
    initial: State,
    body: Body,
    shape: SharedShape,
    inertia: MassProperties,
    radius: f64,
    thrust: Vec3,
    sweep: f64,
    guard: bool,
    owned: bool,
    sleeping: bool,
}

impl Ground {
    pub(super) fn advance(
        &mut self,
        space: &Physical,
        to: i64,
        facts: &mut Vec<Fact>,
    ) -> Result<Resolved, String> {
        let from = space.now();
        let us = to
            .checked_sub(from)
            .filter(|v| (1..=16667).contains(v))
            .ok_or("invalid landing interval")?;
        let dt = us as f64 * 1e-6;
        let mut next = Resolved::default();
        let frame = self.frame();
        let start = frame.at(from);
        let end = frame.at(to);
        let spec = self.planet.definition();
        let g = space.reference.mu / spec.radius_m.powi(2);
        let mut fleet = Vec::new();
        for (&id, rig) in &space.rigs {
            if space.is_grounded(id) {
                continue;
            }
            let ship = &space.fleet.ships[&id].vehicle;
            let body = ship.state()?;
            let load = ship.delivery(to)?;
            let wet = (load.start_kg + load.end_kg) * 0.5;
            let (shape, inertia, radius) = space.hull(id, wet)?;
            let drive =
                ship.engine.exhaust_m_s * ship.engine.flow_mg_s as f64 / (1e6 * ship.dry_kg);
            let sweep = 0.5 * (g + drive) * dt * dt;
            // Use exactly the physical host's lower guard, widened by the
            // planet's *upper* bound. Always acquire before loss at datum.
            let guard = body.r_m.norm() - radius - body.v_m_s.norm() * dt - sweep
                <= spec.radius_m + spec.relief_m + 0.025;
            let previous = self.tracks.get(&id);
            let owned = guard || previous.is_some_and(|t| t.clear_us + us < DELAY_US);
            let parked = previous.and_then(|t| t.parked);
            let initial = parked
                .map(Anchor::still)
                .unwrap_or_else(|| frame.lower(start, body, rig.orientation, rig.spin));
            let sleeping = parked.is_some() && load.force_n == Vec3::zeros();
            fleet.push(Craft {
                id,
                body,
                initial,
                shape,
                inertia,
                radius,
                thrust: load.force_n / wet,
                sweep,
                guard,
                owned,
                sleeping,
            });
        }
        let mut cache = Cache::default();
        let mut tracks = BTreeMap::new();
        for group in groups(&fleet, dt) {
            if group.iter().all(|c| c.sleeping) {
                for c in group {
                    next.motion.insert(c.id, frame.lift(end, c.initial));
                    tracks.insert(c.id, self.tracks[&c.id]);
                }
                continue;
            }
            let result = self.solve(space, &group, to, &mut cache);
            // Geometry or numerical failures quarantine the affected ship.
            // Retry the other members without invalid placements. A broken
            // ground step can never cancel an unrelated ship's world tick.
            let sites = match result {
                Ok(r) => vec![r],
                Err(_) if group.len() > 1 => group
                    .iter()
                    .filter_map(|&c| match self.solve(space, &[c], to, &mut cache) {
                        Ok(r) => Some(r),
                        Err(_) => {
                            next.motion.insert(c.id, Resolution::Lost);
                            None
                        }
                    })
                    .collect(),
                Err(_) => {
                    next.motion.insert(group[0].id, Resolution::Lost);
                    continue;
                }
            };
            for site in sites {
                let mut damaged = BTreeSet::new();
                for (&ids, &push) in &site.pushes {
                    for id in ids {
                        if id != GROUND
                            && push >= space.definitions[&space.rigs[&id].hardware].impulse_limit_ns
                        {
                            damaged.insert(id);
                        }
                    }
                    next.contacts.push(Contact {
                        ids,
                        impulse_ns: push,
                    });
                }
                for (c, mut state) in site.bodies {
                    let id = c.id;
                    if damaged.contains(&id) {
                        next.motion.insert(id, Resolution::Lost);
                        continue;
                    }
                    let before = self.tracks.get(&id).copied().unwrap_or_default();
                    let mut track = Track::default();
                    if !c.guard && group.len() == 1 {
                        track.clear_us = before.clear_us + us;
                    }
                    let push = site.pushes.get(&[GROUND, id]).copied().unwrap_or(0.);
                    track.supported = push > 0.;
                    if track.supported && !before.supported {
                        facts.push((id, "TOUCHDOWN", push))
                    }
                    if track.supported
                        && state.v.norm() + state.w.norm() * c.radius < QUIET_M_S
                        && c.thrust == Vec3::zeros()
                    {
                        track.quiet_us = (before.quiet_us + us).min(DELAY_US);
                        if track.quiet_us == DELAY_US {
                            let anchor = Anchor {
                                position: state.p,
                                attitude: state.q,
                            };
                            track.parked = Some(anchor);
                            state = anchor.still();
                            if before.parked.is_none() {
                                facts.push((id, "PARKED", 0.));
                            }
                        }
                    } else if before.supported && !track.supported && state.v.dot(&state.p) > 0. {
                        facts.push((id, "LIFTOFF", 0.))
                    }
                    next.motion.insert(id, frame.lift(end, state));
                    tracks.insert(id, track);
                }
            }
        }
        self.cache = cache;
        self.tracks = tracks;
        Ok(next)
    }
}

/// Take complete swept encounter components, including neighbours above
/// the ceiling. Sleeping groups enter a solver only on thrust or approach.
fn groups(fleet: &[Craft], dt: f64) -> Vec<Vec<&Craft>> {
    let mut roots: Vec<_> = (0..fleet.len()).collect();
    let mut out = Vec::new();
    for (i, a) in fleet.iter().enumerate() {
        for (j, b) in fleet.iter().enumerate().skip(i + 1) {
            if roots[i] == roots[j] {
                continue;
            }
            let pad = a.radius + b.radius + a.sweep + b.sweep + 2.;
            let drift = (a.body.v_m_s - b.body.v_m_s).norm() * dt;
            if (a.body.r_m - b.body.r_m).norm() <= pad + drift {
                let old = roots[j];
                let new = roots[i];
                roots
                    .iter_mut()
                    .filter(|key| **key == old)
                    .for_each(|key| *key = new);
            }
        }
    }
    let mut by_root = BTreeMap::<usize, Vec<_>>::new();
    for (i, &root) in roots.iter().enumerate() {
        by_root.entry(root).or_default().push(&fleet[i]);
    }
    for group in by_root.into_values() {
        if group.iter().any(|c| c.owned) {
            out.push(group)
        }
    }
    out
}

struct Solved<'a> {
    bodies: Vec<(&'a Craft, State)>,
    pushes: BTreeMap<[u64; 2], f64>,
}

impl Ground {
    fn solve<'a>(
        &self,
        space: &Physical,
        ships: &[&'a Craft],
        to: i64,
        cache: &mut Cache,
    ) -> Result<Solved<'a>, String> {
        let frame = self.frame();
        let from = space.now();
        let us = to - from;
        let dt = us as f64 * 1e-6;
        let d = self.planet.definition();
        let mu = space.reference.mu;
        let mut cover = Cover::new(&self.planet);
        let mut fast = 0.0_f64;
        let mut group_reach = 0.0_f64;
        for c in ships {
            let p = c.initial.p;
            let speed = c.initial.v.norm() + c.initial.w.norm() * c.radius;
            fast = fast.max(speed);
            let w = d.spin_rad_s.abs();
            let pad = c.sweep + 0.5 * dt * dt * (w * w * p.norm() + 2. * w * speed);
            if !(speed.is_finite() && p.norm() + c.radius >= d.radius_m && pad.is_finite()) {
                return Err("unsupported surface state".into());
            }
            let path = c.initial.v * dt;
            let count = (path.norm() / 6.).ceil().max(1.);
            if count > 96. {
                return Err("surface sweep exceeds tile budget".into());
            }
            let margin = c.radius + pad + 0.05 + 0.5 * path.norm() / count;
            for k in 0..=count as usize {
                cover.add(p + path * (k as f64 / count), margin)?;
            }
            group_reach = group_reach.max(c.radius + pad + speed * dt);
        }
        let mesh = cover.mesh(&self.planet, &self.cache, cache)?;
        let mut island = Island::new(SITE, from);
        island.fixed(GROUND, Isometry::identity(), mesh.geometry.clone(), 1)?;
        for c in ships {
            let s = c.initial;
            island.insert(
                c.id,
                Placed {
                    center: Motion {
                        frame: SITE,
                        at_us: from,
                        position_m: (s.p - mesh.origin).into(),
                        velocity_m_s: s.v,
                    },
                    spin: s.w,
                    attitude: s.q,
                    inertia: c.inertia,
                    shape: c.shape.clone(),
                    layers: 1,
                    sensor: false,
                },
            )?;
        }
        let near = ships
            .iter()
            .any(|c| c.initial.p.norm() - group_reach <= d.radius_m + d.relief_m + 0.01);
        let mut pushes = BTreeMap::<[u64; 2], f64>::new();
        let mut bodies: Vec<_> = ships.iter().map(|&c| (c, c.initial)).collect();
        let parts = if near {
            ((dt * fast / 0.05).ceil() as i64)
                .max((us + 999) / 1000)
                .min(us.min(96))
        } else {
            1
        };
        let omega = frame.omega();
        let mut loads = BTreeMap::new();
        for i in 0..parts {
            let a = from + us * i / parts;
            let b = from + us * (i + 1) / parts;
            let inv = frame.at(a + (b - a) / 2).inverse();
            for (c, s) in &bodies {
                let acc = s.p * (-mu / s.p.norm().powi(3))
                    - omega.cross(&omega.cross(&s.p))
                    - 2. * omega.cross(&s.v)
                    + inv * c.thrust;
                loads.insert(
                    c.id,
                    Wrench {
                        force_n: acc * c.inertia.mass(),
                        torque_nm: Vec3::zeros(),
                    },
                );
            }
            // Damage uses the whole push of each CCD interval. Manifolds
            // alone omit contact that ended before its final substep.
            for hit in island.step(b - a, &loads)? {
                if !hit.impulse_ns.is_finite() || hit.impulse_ns < 0. {
                    return Err("invalid ground push".into());
                }
                let peak = pushes.entry(hit.ids).or_default();
                *peak = peak.max(hit.impulse_ns);
            }
            for (c, s) in &mut bodies {
                let b = island.observe(c.id)?;
                *s = State {
                    p: b.motion.position_m.coords + mesh.origin,
                    v: b.motion.velocity_m_s,
                    q: rotation(b.orientation_xyzw)?,
                    w: b.omega_rad_s,
                };
                if !(s.p.norm() >= d.radius_m - c.radius
                    && s.p.norm().is_finite()
                    && s.v.norm().is_finite()
                    && s.w.norm().is_finite())
                {
                    return Err("invalid ground integration".into());
                }
            }
        }
        Ok(Solved { bodies, pushes })
    }
}
