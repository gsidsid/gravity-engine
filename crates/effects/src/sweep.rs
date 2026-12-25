use super::*;
use gravity_contact::query::sweep;
use rapier3d_f64::parry::query::{NonlinearRigidMotion, contact};

/// A verified contact on uninflated geometry. The integer instant and sub-µs
/// fraction are kept together. A witness borrows the exact hull it validated.
pub struct Witness<'a> {
    pub(crate) hull: &'a Hull,
    pub(crate) frame: u64,
    pub(crate) time_us: i64,
    pub(crate) fraction_us: f64,
    pub(crate) revisions: [Revision; 2],
    pub(crate) member: u64,
    pub(crate) point_m: Point,
    pub(crate) normal: Vec3,
    pub(crate) ball: Body,
    pub(crate) body: Body,
    pub(crate) radius_m: f64,
    pub(crate) attitude: Rotation,
    pub(crate) spin: Vec3,
}
impl Witness<'_> {
    pub fn instant(&self) -> (i64, f64) {
        (self.time_us, self.fraction_us)
    }
    pub fn member(&self) -> u64 {
        self.member
    }
    pub fn point(&self) -> Point {
        self.point_m
    }
    pub fn normal(&self) -> Vec3 {
        self.normal
    }
    pub fn current(&self, versions: [Revision; 2]) -> bool {
        self.revisions == versions
    }
}

fn charge(work: &mut usize) -> Result<(), String> {
    *work = work
        .checked_sub(1)
        .ok_or("physical sweep budget exhausted")?;
    Ok(())
}

struct Pair<'a> {
    a: Segment,
    b: PoseArc,
    hull: &'a Hull,
    acceleration: f64,
}
impl<'a> Pair<'a> {
    fn relative(&self, t: f64) -> Result<Vec3, String> {
        Ok(self.a.at(t)?.r_m - self.b.center.at(t)?.r_m)
    }
    fn member_pose(&self, m: &Member, t: f64) -> Pose {
        let r = self.b.attitude_at(t);
        Pose::from_parts((-(r * self.hull.inertia.local_com.coords)).into(), r) * m.pose
    }
    fn verify(&self, m: &Member, t: f64) -> Result<Option<Witness<'a>>, String> {
        let ball = self.a.at(t)?;
        let body = self.b.center.at(t)?;
        let radius_m = self.a.track.extent_m;
        let p = Pose::from_parts((ball.r_m - body.r_m).into(), Rotation::identity());
        let pose = self.member_pose(m, t);
        let sphere = SharedShape::ball(radius_m);
        let Some(hit) = contact(&p, sphere.as_ref(), &pose, m.shape.as_ref(), 0.)
            .map_err(|_| "unsupported contact geometry")?
        else {
            return Ok(None);
        };
        if hit.dist > 0. {
            return Ok(None);
        }
        let normal = hit.normal2.into_inner();
        if !hit.dist.is_finite()
            || !hit.point2.coords.norm().is_finite()
            || (normal.norm_squared() - 1.).abs() > 1e-8
            || !normal.norm().is_finite()
            || hit.dist < -0.01 * radius_m
        {
            return Err("unresolved penetration or normal".into());
        }
        let us = 1e6 * t;
        Ok(Some(Witness {
            hull: self.hull,
            frame: self.a.frame,
            time_us: self
                .a
                .at_us
                .checked_add(us.floor() as i64)
                .ok_or("contact time overflow")?,
            fraction_us: us.fract(),
            member: m.id,
            point_m: hit.point2 + body.r_m,
            normal,
            ball,
            body,
            radius_m,
            attitude: self.b.attitude_at(t),
            spin: self.b.spin_rad_s,
            revisions: [self.a.track.into(), self.b.center.track.into()],
        }))
    }
    fn member(
        &self,
        m: &Member,
        seconds: f64,
        work: &mut usize,
    ) -> Result<Option<Witness<'a>>, String> {
        let mut stack = vec![(0., seconds, self.relative(0.)?, self.relative(seconds)?)];
        let mut ambiguous = None;
        let speed_ceiling = (self.a.track.start.v_m_s - self.b.center.track.start.v_m_s).norm()
            + self.acceleration * seconds
            + self.b.spin_rad_s.norm() * self.hull.bound_m;
        let tolerance = 1e-8_f64.min(0.001 * self.a.track.extent_m / speed_ceiling.max(1.));
        while let Some((lo, hi, start, end)) = stack.pop() {
            charge(work)?;
            let h = hi - lo;
            // Short angular intervals avoid aliasing a complete turn.
            if h * self.b.spin_rad_s.norm() > std::f64::consts::FRAC_PI_2 {
                let mid = lo + 0.5 * h;
                let center = self.relative(mid)?;
                stack.push((mid, hi, center, end));
                stack.push((lo, mid, start, center));
                continue;
            }
            if lo + 0.5 * h == lo || lo + 0.5 * h == hi {
                return Err("contact time resolution exhausted".into());
            }
            let speed = (end - start) / h;
            let pad = self.acceleration * h * h / 8.
                + 64. * f64::EPSILON * (self.hull.bound_m + start.norm() + end.norm() + 1.);
            // Relative chord translation, exact angular motion about the true
            // local COM. Only this conservative test uses an inflated sphere.
            let motion = NonlinearRigidMotion::new(
                Pose::from_parts(start.into(), Rotation::identity()),
                Point::origin(),
                speed,
                Vec3::zeros(),
            );
            let target = NonlinearRigidMotion::new(
                self.member_pose(m, lo),
                m.pose.inverse_transform_point(&self.hull.inertia.local_com),
                Vec3::zeros(),
                self.b.spin_rad_s,
            );
            let shape = SharedShape::ball(self.a.track.extent_m + pad);
            let Some(hit) = sweep((&motion, &shape), (&target, &m.shape), h)? else {
                continue;
            };
            if h <= tolerance {
                let mut samples = [lo, (lo + hit.time_s).min(hi), lo + 0.5 * h, hi];
                samples.sort_by(f64::total_cmp);
                for t in samples {
                    charge(work)?;
                    if let Some(w) = self.verify(m, t)? {
                        if ambiguous.is_some_and(|first| t - first > 2. * tolerance) {
                            return Err("unresolved earlier approach".into());
                        }
                        return Ok(Some(w));
                    }
                }
                ambiguous.get_or_insert(lo);
                continue;
            }
            let mid = lo + 0.5 * h;
            let center = self.relative(mid)?;
            stack.push((mid, hi, center, end));
            stack.push((lo, mid, start, center));
        }
        if ambiguous.is_some() {
            return Err("unresolved grazing interval".into());
        }
        Ok(None)
    }
}

/// Find the earliest contact for a spherical body against a moving assembly.
/// A work limit, stale epoch, uncertain tangent, or unsupported arc fails closed.
/// The caller splits the interval at every control, rate and topology edge.
pub fn first_contact<'a>(
    a: Segment,
    b: PoseArc,
    hull: &'a Hull,
    duration_us: i64,
    work: &mut usize,
) -> Result<Option<Witness<'a>>, String> {
    charge(work)?;
    if a.frame != b.center.frame
        || a.at_us != b.center.at_us
        || a.track.id == b.center.track.id
        || !(1..=30_000_000).contains(&duration_us)
        || a.at_us.checked_add(duration_us).is_none()
        || !(1e-5..=1e4).contains(&a.track.extent_m)
        || !(0.0..=1e4).contains(&b.spin_rad_s.norm())
        || !(0.0..=1e-9).contains(&(b.attitude.quaternion().norm() - 1.).abs())
    {
        return Err("incompatible sweep, frame, or duration".into());
    }
    let seconds = duration_us as f64 / 1e6;
    let acceleration = a.acceleration_bound(seconds)? + b.center.acceleration_bound(seconds)?;
    hull.mass(b.center.track.start.mass_kg)?;
    let relative = a.track.start.r_m - b.center.track.start.r_m;
    let travel = (a.track.start.v_m_s - b.center.track.start.v_m_s).norm() * seconds
        + 0.5 * acceleration * seconds * seconds;
    if relative.norm()
        > hull.bound_m + a.track.extent_m + travel + a.track.error_m + b.center.track.error_m
    {
        return Ok(None);
    }
    let pair = Pair {
        a,
        b,
        hull,
        acceleration,
    };
    let mut hits = Vec::new();
    for part in &hull.members {
        if let Some(hit) = pair.member(part, seconds, work)? {
            hits.push(hit);
        }
    }
    hits.sort_by(|a, b| {
        a.time_us
            .cmp(&b.time_us)
            .then(a.fraction_us.total_cmp(&b.fraction_us))
    });
    if hits.len() >= 2 && hits[0].time_us.abs_diff(hits[1].time_us) <= 1 {
        return Err("simultaneous member contact needs a coupled solve".into());
    }
    Ok(hits.into_iter().next())
}
