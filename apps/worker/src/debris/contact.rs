//! Swept dynamic and fixed contacts. A cast is valid only until the
//! earliest impulse. Recast the remaining time from the changed poses.
use super::*;
use strike::Touch;

mod recheck;
use recheck::Contacts;

const BOUNCE: f64 = 0.08;

#[derive(Clone, Copy)]
enum Target {
    Fragment(usize),
    Wall(Vec3),
    Floor { surface_m_s: Vec3, water: bool },
}

#[derive(Clone, Copy)]
struct Event {
    a: usize,
    hit: Touch,
    target: Target,
}
impl Event {
    fn other(self) -> Option<usize> {
        match self.target {
            Target::Fragment(i) => Some(i),
            _ => None,
        }
    }

    fn sooner(self, best: &mut Option<Self>) {
        if best.is_none_or(|e| self.hit.fraction < e.hit.fraction) {
            *best = Some(self);
        }
    }
}

/// A roundoff tail at a short-leg boundary must not deliver a final
/// impulse at the same pose for a nearly zero duration.
fn duration(step: f64, left: f64, bound: f64) -> f64 {
    if left - bound <= step * (64. * f64::EPSILON) {
        left
    } else {
        bound
    }
}

#[derive(Clone, Copy)]
struct Arm {
    r: Vec3,
    inv_kg: f64,
    inv_inertia: Matrix3<f64>,
}
impl Arm {
    fn delta(self, j: Vec3) -> (Vec3, Vec3) {
        (j * self.inv_kg, self.inv_inertia * self.r.cross(&j))
    }
    fn speed(self, j: Vec3) -> Vec3 {
        let (linear, angular) = self.delta(j);
        linear + angular.cross(&self.r)
    }
}

impl Leg {
    fn trim(&mut self, f: f64) {
        self.path.from = self.path.at(f);
        self.path.velocity[0] = self.path.velocity(f);
    }
    fn velocity(&self, point: Point) -> Vec3 {
        self.path.velocity[0]
            + self
                .path
                .spin
                .cross(&(point.coords - self.path.from.translation.vector))
    }
    fn arm(&self, point: Point) -> Arm {
        let r = self.path.from.rotation.to_rotation_matrix();
        Arm {
            r: point.coords - self.path.from.translation.vector,
            inv_kg: self.inverse_kg,
            inv_inertia: r * self.inverse_inertia * r.inverse(),
        }
    }
    fn push(&mut self, (dv, dw): (Vec3, Vec3), shift: Vec3, dt: f64) {
        self.path.from.translation.vector += shift;
        self.path.velocity[0] += dv;
        self.path.to.translation.vector += dv * dt + shift;
        self.path.velocity[1] += dv;
        self.path.spin += dw;
        self.path.to.rotation = Rotation::from_scaled_axis(dw * dt) * self.path.to.rotation;
        self.spin_end += dw;
        self.resting = false;
    }
}

/// Full two-body effective mass at the contact point. First remove
/// normal motion, then oppose the remaining slip within the friction
/// cone. Work is measured in the relative frame, including both spins.
fn transfer(
    a: Arm,
    b: Option<Arm>,
    relative: Vec3,
    normal: Vec3,
    bounce: f64,
    cap: Option<f64>,
) -> (Vec3, f64) {
    let change = |j: Vec3| a.speed(j) + b.map_or(Vec3::zeros(), |arm| arm.speed(j));
    let impulse = |axis: Vec3, speed: f64| speed / axis.dot(&change(axis));
    let push = impulse(normal, (-relative.dot(&normal)).max(0.) * (1. + bounce));
    let mut j = normal * push;
    let moving = relative + change(j);
    let slip = moving - normal * moving.dot(&normal);
    if let Some(tangent) = slip.try_normalize(1e-8) {
        j -= tangent * impulse(tangent, slip.norm()).min(FRICTION * push);
    }
    let work = -relative.dot(&j);
    let kinetic = 0.5 * j.dot(&change(j));
    let lost = (work - kinetic).max(0.);
    if let Some(cap) = cap
        && lost > cap
    {
        // Only this much work can cross a failing joint. The rest stays
        // in relative motion, with equal and opposite changes to momentum.
        let scale = 2. * cap / (work + (work * work - 4. * kinetic * cap).max(0.).sqrt());
        return (j * scale, cap);
    }
    (j, lost)
}

fn close(a: &Path, b: &Path, radius: f64) -> bool {
    let start = a.from.translation.vector - b.from.translation.vector;
    let step = a.to.translation.vector - b.to.translation.vector - start;
    let t = (-start.dot(&step) / step.norm_squared().max(1e-16)).clamp(0., 1.);
    (start + step * t).norm_squared() <= (radius + GAP_M).powi(2)
}

/// The entire group must first clear its parent. The convex proxies
/// for adjacent parts can overlap near a root. Charging that overlap
/// against another nearby panel would count the same blow twice.
fn pair(
    a: (&[Part], &Path),
    b: (&[Part], &Path),
    armed: &mut bool,
) -> Result<Option<Touch>, String> {
    if !*armed {
        if !strike::separated((a.0, &a.1.from), (b.0, &b.1.from), GAP_M)? {
            return Ok(None);
        }
        *armed = true;
    }
    strike::encounter(a, b)
}

impl Ship {
    fn record(&mut self, mut hit: Hit) {
        if self.site.is_some()
            && let Some(last) = self.hits.last()
        {
            // The chart measures time left and the fragment path measures
            // elapsed time. Keep their exact ties ordered through rounding.
            debug_assert!(hit.fraction + 1e-12 >= last.fraction);
            hit.fraction = hit.fraction.max(last.fraction);
        }
        self.joints.apply(&hit, &mut self.parts);
        self.hits.push(hit);
    }

    /// With a local survey both casts use the same straight chord and
    /// short rotation. Split that path only after applying an impulse to
    /// the entire remainder. Rotating about an offset mass centre on two
    /// different time spans would put the two casts on different tracks.
    fn chord(&self, dt: f64, left: f64) -> Path {
        let mut path = self.path;
        if dt < left {
            let f = dt / left;
            path.to = self.path.at(f);
            path.velocity[1] = self.path.velocity(f);
        }
        path
    }

    fn recast(&mut self, leg: &mut Path, impulse: (Vec3, Vec3), shift: Vec3, dt: f64, left: f64) {
        if self.site.is_some() {
            self.path.from = leg.from;
            self.path.velocity[0] = leg.velocity[0];
            self.motion.apply(&mut self.path, impulse, left, shift);
            *leg = self.chord(dt, left);
        } else {
            self.motion.apply(leg, impulse, dt, shift);
            self.motion.apply(&mut self.path, impulse, left, shift);
        }
    }

    /// Follow the actual accepted endpoints. On long coasts recover the
    /// intervening orbital arc instead of cutting through it on a chord.
    fn leg(&self, scene: &Scene, dt: f64, left: f64) -> Result<Leg, String> {
        let mut path = self.chord(dt, left);
        if dt < left && left > 0.5 && self.site.is_none() {
            let f = dt / left;
            let p = path.from.translation.vector;
            let v = path.velocity[0];
            let coast = |s| gravity_dynamics::coast(scene.pull.mu, p.into(), v.into(), s);
            let (end, last) = coast(left)?;
            let (at, velocity) = coast(dt)?;
            path.to.translation.vector =
                Vec3::from(at) + (self.path.to.translation.vector - Vec3::from(end)) * f * f;
            path.velocity[1] =
                Vec3::from(velocity) + (self.path.velocity[1] - Vec3::from(last)) * f;
        }
        // A parked ship transmits the impulse into the ground. It
        // presents the same moving target and its joints can still fail.
        let (inverse_kg, inverse_inertia) = if scene.q.grounded {
            (0., Matrix3::zeros())
        } else {
            let moments = scene
                .q
                .balance
                .map_or(Vec3::repeat(scene.q.inertia_kg_m2), |b| b.rotational);
            (
                1. / scene.q.mass_kg,
                Matrix3::from_diagonal(&moments.map(|i| 1. / i)),
            )
        };
        Ok(Leg {
            path,
            spin_end: path.spin,
            inverse_kg,
            inverse_inertia,
            resting: false,
            supported: false,
        })
    }
}

impl Scene<'_> {
    fn first(
        &self,
        ship: Option<&Ship>,
        groups: &mut [Group],
        legs: &[Leg],
        time: f64,
        dt: f64,
        contacts: &mut Contacts,
    ) -> Result<Option<Event>, String> {
        let mut best = None;
        let n = groups.len();
        for i in 0..n {
            // There is no earlier hit than this. In a pile of wreckage
            // several contacts can already be touching at the start of
            // a leg. Preserve the same tie order as Event::sooner.
            if best.is_some_and(|e: Event| e.hit.fraction == 0.) {
                break;
            }
            let (before, tail) = groups.split_at_mut(i);
            let group = &mut tail[0];
            let leg = &legs[i];
            let path = &leg.path;
            let radius = group.shape.radius;
            let cast = group.shape.hull_path(leg);
            let b = (
                group.shape.hull.parts.as_slice(),
                cast.as_ref().unwrap_or(path),
            );
            if let Some(ship) = ship
                && contacts.done[i] & (1 << n) == 0
            {
                let a = (ship.parts.as_slice(), &legs[n].path);
                if !close(a.1, path, ship.radius + radius) {
                    group.row.armed = true;
                } else if let Some(hit) = pair(a, b, &mut group.row.armed)? {
                    Event {
                        a: n,
                        hit,
                        target: Target::Fragment(i),
                    }
                    .sooner(&mut best);
                }
            }
            for (j, other) in before.iter().enumerate() {
                if contacts.done[i] & (1 << j) != 0
                    || leg.resting && legs[j].resting
                    || !close(&legs[j].path, path, other.shape.radius + radius)
                {
                    continue;
                }
                let mut clear = group.row.armed && other.row.armed;
                let cast = other.shape.hull_path(&legs[j]);
                let a = (
                    other.shape.hull.parts.as_slice(),
                    cast.as_ref().unwrap_or(&legs[j].path),
                );
                if let Some(hit) = pair(a, b, &mut clear)? {
                    Event {
                        a: j,
                        hit,
                        target: Target::Fragment(i),
                    }
                    .sooner(&mut best);
                } else if clear && contacts.available(dt) {
                    // A chart or frame cut can start while the first
                    // corner is still sliding away. Only extend an
                    // actual contact between already separated groups.
                    let speed = (a.1.velocity[0] - b.1.velocity[0]).norm()
                        + other.shape.radius * a.1.spin.norm()
                        + radius * b.1.spin.norm();
                    if speed * recheck::RECHECK_S > GAP_M
                        && !strike::separated((a.0, &a.1.from), (b.0, &b.1.from), GAP_M)?
                    {
                        contacts.note(j, i, dt, speed);
                    }
                }
            }
            if leg.resting || contacts.done[i] & (1 << i) != 0 {
                continue;
            }
            if let Some(w) = &self.world {
                let start = path.from.translation.vector;
                let reach = (path.to.translation.vector - start).norm() + radius;
                if w.clear_segment(start, time, dt, reach) {
                    continue;
                }
                // A spinning panel can start this leg opening off one
                // corner, hiding a second face about to rotate into
                // the same wall. Recheck large turns only inside the
                // surveyed city height bound and the shared cast budget.
                if contacts.available(dt)
                    && self.q.world.is_some_and(|key| key.port)
                    && path.spin.norm_squared() * dt * dt > 0.12 * 0.12
                {
                    contacts.note(i, i, dt, path.spin.norm() * radius);
                }
                if let Some(hit) = w.debris_walls(b.0, b.1, time, dt, radius)? {
                    let surface_m_s = self.pull.turn().cross(&hit.point.coords);
                    Event {
                        a: i,
                        hit,
                        target: Target::Wall(surface_m_s),
                    }
                    .sooner(&mut best);
                }
            }
            if let Some((hit, surface_m_s, water)) = self.floor(group, path, time, dt)? {
                Event {
                    a: i,
                    hit,
                    target: Target::Floor { surface_m_s, water },
                }
                .sooner(&mut best);
            }
        }
        Ok(best)
    }

    /// Return the relative speed used to qualify a further cast.
    /// Sliding along a flat wall is common, so only a firm normal blow
    /// starts that series. Two tumbling pieces use their full relative speed.
    fn respond(
        &self,
        ship: Option<&mut Ship>,
        groups: &[Group],
        legs: &mut [Leg],
        event: Event,
        elapsed: f64,
        left: f64,
    ) -> f64 {
        let Event { a, hit: t, target } = event;
        let b = event.other();
        let n = groups.len();
        let ship = ship.filter(|_| a == n);
        let mut arm = legs[a].arm(t.point);
        // The point velocity already includes rotation about the design
        // origin. Only the impulse lever starts at the new mass centre.
        let local_arm = arm.r;
        if ship.is_some()
            && let Some(balance) = self.q.balance
        {
            arm.r -= legs[a].path.from.rotation * balance.center;
        }
        let other = b.map(|i| legs[i].arm(t.point));
        let against = match target {
            Target::Fragment(i) => legs[i].velocity(t.point),
            Target::Wall(v) | Target::Floor { surface_m_s: v, .. } => v,
        };
        let relative = legs[a].velocity(t.point) - against;
        let water = matches!(target, Target::Floor { water: true, .. });
        let body = legs[a].path.from.rotation.inverse();
        let normal = body * t.normal;
        let cap = ship.as_ref().and_then(|s| s.joints.limit(t.part, normal));
        let bounce = if water || t.speed_m_s < 2. {
            0.
        } else {
            BOUNCE
        };
        let (impulse, lost) = transfer(arm, other, relative, t.normal, bounce, cap);
        let (dv, dw) = arm.delta(impulse);
        let shift = if b.is_some() {
            Vec3::zeros()
        } else {
            t.normal * t.depth_m.min(0.3)
        };
        if ship.is_none() {
            legs[a].push((dv, dw), shift, left);
        }
        if let (Some(i), Some(other)) = (b, other) {
            legs[i].push(other.delta(-impulse), Vec3::zeros(), left);
        } else {
            let up = t.point.coords.normalize();
            if t.normal.dot(&up) > 0.75 {
                legs[a].supported = true;
            }
        }
        if let Some(ship) = ship {
            let rest = (self.q.step_s - elapsed).max(0.);
            let hit = Hit {
                fraction: (elapsed / self.q.step_s).clamp(0., 1.),
                part: t.part,
                at_m: body * local_arm,
                normal,
                speed_m_s: t.speed_m_s,
                energy_j: lost,
                width_m: groups[b.unwrap()]
                    .shape
                    .hull
                    .parts
                    .iter()
                    .find(|p| p.id == t.obstacle)
                    .map_or(0.1, |p| p.shape.compute_local_aabb().extents().min()),
                kind: "debris",
            };
            ship.record(hit);
            if !self.q.grounded {
                if let Some(site) = &mut ship.site {
                    site.redirect(dv, dw, rest);
                }
                ship.recast(&mut legs[a].path, (dv, dw), shift, left, rest);
            }
        }
        if b.is_some() {
            relative.norm()
        } else {
            t.speed_m_s
        }
    }

    pub(super) fn advance(
        &self,
        mut ship: Option<&mut Ship>,
        groups: &mut [Group],
        mut elapsed: f64,
    ) -> Result<(), String> {
        let n = groups.len();
        let mut legs = Vec::with_capacity(n + 1);
        let mut contacts = Contacts::new(n);
        while elapsed < self.q.step_s {
            let time = self.q.time_s + elapsed;
            let left = self.q.step_s - elapsed;
            let mut limit = left;
            // Full orbital coasts for remote bodies. Near a possible
            // contact, resolve the intervening curvature and tumbling.
            for (i, g) in groups.iter().enumerate() {
                let r = &g.row;
                let mut near = false;
                if let Some(s) = &ship {
                    let distance = (s.path.from.translation.vector - r.at_m).norm();
                    near = distance
                        <= s.radius
                            + g.shape.radius
                            + 1.
                            + (s.path.velocity[0] - r.velocity_m_s).norm() * left;
                }
                if !near {
                    near = groups[..i].iter().any(|other| {
                        let d = &other.row;
                        !(d.resting && r.resting)
                            && (d.at_m - r.at_m).norm()
                                <= g.shape.radius
                                    + other.shape.radius
                                    + 1.
                                    + (d.velocity_m_s - r.velocity_m_s).norm() * left
                    });
                }
                let force = !r.resting
                    && (r.powered() || self.world.is_some() && r.at_m.norm() - self.pull.r < AIR_M);
                // A sheared panel can still be sliding along the obstacle
                // that broke its joint. One wall impulse per video frame
                // then sends it back across the ship at some frame rates.
                // Resolve repeated contacts until the panel clears its
                // parent. Distant pieces and orbital coasts keep long legs.
                // A terminal hull is another loose body. Its fragments
                // have no pilot to arm against, so that flag would cap
                // every fragment at 240 Hz forever. They still use the
                // swept pair test, spin bound and intervening terrain.
                if force && !r.armed && self.world.is_some() && !self.q.orphaned {
                    limit = limit.min(1. / 240.);
                }
                if near || force {
                    limit = limit
                        .min(0.4 / r.spin_rad_s.norm().max(0.01))
                        .min(if force { 0.025 } else { 1. });
                }
                if !force && !r.resting && self.world.is_some() {
                    // A long coast can end below the air boundary. Switch
                    // to atmospheric substeps on the crossing itself.
                    let coast = vacuum_seconds(self.pull, r.at_m, r.velocity_m_s, 0.);
                    limit = limit.min(coast.max(0.025));
                }
            }
            let dt = if self.q.orphaned && self.world.is_some() {
                // Keep short turns uniform over a missed display frame.
                // Tiny tails after the spin bound waste a full set of
                // weather, contact and aerodynamic evaluations.
                let bound = limit.min(1. / 60.);
                let count = (left / bound - 1e-9).ceil().max(1.);
                (left / count).max(self.q.step_s / 128.).min(left)
            } else {
                limit.max(self.q.step_s / 128.).min(left)
            };
            let dt = duration(self.q.step_s, left, dt);
            legs.clear();
            for g in groups.iter_mut() {
                legs.push(self.predict(g, time, dt)?);
            }
            if let Some(s) = &ship {
                legs.push(s.leg(self, dt, left)?);
            }
            let mut remaining = dt;
            contacts.reset();
            // The first impulse per pair uses this leg's budget. Sliding
            // contacts and surveyed strikes have separate step-wide caps.
            let mut pairs = (n * 3).min(24);
            loop {
                let mut event = if pairs > 0 {
                    self.first(
                        ship.as_deref(),
                        groups,
                        &legs,
                        time + dt - remaining,
                        remaining,
                        &mut contacts,
                    )?
                } else {
                    None
                };
                // Static wins exact ties, including a hit on the leg
                // boundary. Recast both paths from the surviving hull.
                let end = elapsed + dt;
                contacts.consider(self, groups, &legs, time + dt, remaining, &mut event)?;
                let until = end - remaining * event.map_or(0., |e| 1. - e.hit.fraction);
                if let Some(s) = ship.as_deref_mut()
                    && let Some(site) = &mut s.site
                    && let Some(at) = site.next(&s.parts)?
                    && at <= until + 8. * f64::EPSILON * self.q.step_s
                {
                    let after = (end - at).clamp(0., remaining);
                    let fraction = if remaining == 0. {
                        0.
                    } else {
                        1. - after / remaining
                    };
                    for leg in &mut legs {
                        leg.trim(fraction);
                    }
                    remaining = after;
                    let impact = site.accept(Some(&s.joints));
                    s.record(impact.hit);
                    s.recast(
                        &mut legs[n].path,
                        impact.impulse,
                        impact.shift,
                        remaining,
                        (self.q.step_s - at).max(0.),
                    );
                    // A simultaneous return can still be closing on a
                    // different part, even at the endpoint of this leg.
                    if remaining < 1e-10 && event.is_none() {
                        pairs = 0;
                    }
                    continue;
                }
                let Some(event) = event else {
                    break;
                };
                let fraction = event.hit.fraction;
                for leg in &mut legs {
                    leg.trim(fraction);
                }
                remaining *= 1. - fraction;
                let speed = self.respond(
                    ship.as_deref_mut(),
                    groups,
                    &mut legs,
                    event,
                    elapsed + dt - remaining,
                    remaining,
                );
                if contacts.record(event, remaining, speed) {
                    pairs = pairs.saturating_sub(1);
                }
                if remaining < 1e-10 {
                    pairs = 0;
                }
            }
            for (g, leg) in groups.iter_mut().zip(&legs) {
                self.finish(g, leg, time + dt, dt)?;
                if g.shape.located_kg > 0. {
                    g.rebase(self.q.dry_kg)?;
                }
            }
            if let Some(s) = &mut ship {
                s.path.from = legs[n].path.to;
                s.path.velocity[0] = legs[n].path.velocity[1];
            }
            elapsed = if dt == left {
                self.q.step_s
            } else {
                elapsed + dt
            };
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_extra_ulp_does_not_create_another_wall_impulse() {
        let leg = 1.0_f64 / 240.;
        let step = (2. * leg).next_up();
        let left = step - leg;
        assert!(left > leg);
        assert_eq!(duration(step, left, leg), left);
        assert_eq!(duration(step + 1e-8, left + 1e-8, leg), leg);
    }
}
