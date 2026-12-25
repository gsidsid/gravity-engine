//! Shadow of one sphere lit by another, and the instants at which a path crosses it.
//! Light travels in straight lines at infinite speed. There is no atmosphere.
use super::Vec3;
use crate::perturbations::Motion;

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Phase {
    Sunlit,
    /// Part of the sun is covered at its edge.
    Penumbra,
    /// The sun is fully covered.
    Umbra,
    /// The body is in front of the sun and too small to cover it.
    Annular,
    /// Below the surface of the body, where it is dark.
    Inside,
}
#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Light {
    pub phase: Phase,
    /// Visible share of the sun's disc, by solid angle.
    pub fraction: f64,
}
#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Crossing {
    /// First representable time in the new phase.
    pub t_s: f64,
    pub from: Phase,
    pub to: Phase,
}
#[derive(Clone, Copy, Debug)]
pub struct Search {
    /// Upper bound on the speed of the path against the shadow. For a sun that moves
    /// slowly, that is a little more than the speed relative to the body.
    pub speed_m_s: f64,
    /// Every phase that lasts longer than this is found.
    pub resolution_s: f64,
    /// Most positions to examine before giving up.
    pub samples: u32,
}

#[derive(Clone, Copy)]
pub struct Shadow<'a> {
    sun: &'a dyn Motion,
    sun_radius_m: f64,
    body: &'a dyn Motion,
    radius_m: f64,
}

/// Signed distances to the phase boundaries, negative inside. With both bodies at rest
/// none of them changes faster than the observer moves.
struct Margins {
    surface: f64,
    penumbra: f64,
    umbra: f64,
    annular: f64,
    /// Expected size of rounding errors.
    noise: f64,
}
impl Margins {
    fn phase(&self) -> Phase {
        if self.surface < 0. {
            Phase::Inside
        } else if self.penumbra >= 0. {
            Phase::Sunlit
        } else if self.umbra <= 0. {
            Phase::Umbra
        } else if self.annular <= 0. {
            Phase::Annular
        } else {
            Phase::Penumbra
        }
    }
    fn all(&self) -> [f64; 4] {
        [self.surface, self.penumbra, self.umbra, self.annular]
    }
    fn nearest(&self) -> f64 {
        self.all()
            .into_iter()
            .fold(f64::INFINITY, |a, m| a.min(m.abs()))
    }
}

impl<'a> Shadow<'a> {
    pub fn new(
        sun: &'a dyn Motion,
        sun_radius_m: f64,
        body: &'a dyn Motion,
        radius_m: f64,
    ) -> Result<Self, String> {
        if [sun_radius_m, radius_m]
            .iter()
            .any(|r| !(r.is_finite() && *r > 0.))
        {
            return Err("invalid sun or body radius".into());
        }
        Ok(Self {
            sun,
            sun_radius_m,
            body,
            radius_m,
        })
    }
    fn margins(&self, t_s: f64, r_m: Vec3) -> Result<Margins, String> {
        let body = self.body.position_m(t_s);
        let axis = body - self.sun.position_m(t_s);
        let apart = axis.norm();
        let d = r_m - body;
        if !(d.norm().is_finite() && apart.is_finite() && apart > self.sun_radius_m + self.radius_m)
        {
            return Err("undefined shadow geometry".into());
        }
        let axis = axis / apart;
        let behind = d.dot(&axis);
        let aside = d.cross(&axis).norm();
        let r = self.radius_m;
        // Each cone touches both spheres. It starts where it touches the body, so the
        // lit side never counts.
        let cone = |sine: f64| {
            let cosine = (1. - sine * sine).sqrt();
            let edge = aside * cosine - r + behind * sine;
            (edge, r * sine - behind)
        };
        let (outer, start) = cone(-(self.sun_radius_m + r) / apart);
        let penumbra = outer.max(start);
        let sine = (self.sun_radius_m - r) / apart;
        let (inner, start) = cone(sine);
        let umbra = inner.max(start);
        // Beyond the tip of the umbra the same cone opens again.
        let annular = (aside * (1. - sine * sine).sqrt() - behind * sine + r).max(start);
        Ok(Margins {
            surface: d.norm() - r,
            penumbra,
            umbra,
            annular,
            noise: 1e-12 * (apart + d.norm() + body.norm()),
        })
    }
    /// Phase and visible share of the sun at one place and time.
    pub fn light(&self, t_s: f64, r_m: Vec3) -> Result<Light, String> {
        let phase = self.margins(t_s, r_m)?.phase();
        let fraction = match phase {
            Phase::Sunlit => 1.,
            Phase::Umbra | Phase::Inside => 0.,
            Phase::Penumbra | Phase::Annular => {
                let sun = self.sun.position_m(t_s) - r_m;
                let body = self.body.position_m(t_s) - r_m;
                let a = (self.sun_radius_m / sun.norm()).min(1.).asin();
                let b = (self.radius_m / body.norm()).min(1.).asin();
                let covered = if phase == Phase::Annular {
                    cap(b)
                } else {
                    overlap(a, b, sun.cross(&body).norm().atan2(sun.dot(&body)))
                };
                (1. - covered / cap(a)).clamp(0., 1.)
            }
        };
        Ok(Light { phase, fraction })
    }
    /// Every change of phase along a path in `(from_s, to_s]`, in order.
    ///
    /// The search steps by the distance to the nearest boundary divided by the speed
    /// bound, so it cannot jump over a boundary unless the phase beyond it lasts less
    /// than `resolution_s`. Each change is then bisected to adjacent times.
    pub fn crossings(
        &self,
        path: &dyn Motion,
        from_s: f64,
        to_s: f64,
        search: Search,
    ) -> Result<Vec<Crossing>, String> {
        let Search {
            speed_m_s,
            resolution_s,
            mut samples,
        } = search;
        if !(from_s.is_finite()
            && to_s.is_finite()
            && from_s < to_s
            && [speed_m_s, resolution_s]
                .iter()
                .all(|x| x.is_finite() && *x > 0.))
        {
            return Err("invalid shadow search".into());
        }
        let mut probe = |t: f64| {
            samples = samples.checked_sub(1).ok_or("shadow search budget")?;
            self.margins(t, path.position_m(t))
        };
        let mut found = vec![];
        let mut t = from_s;
        let mut here = probe(t)?;
        while t < to_s {
            let step = (here.nearest() / speed_m_s).max(resolution_s);
            let next = (t + step).min(to_s);
            if next <= t {
                return Err("shadow search resolution".into());
            }
            let there = probe(next)?;
            let allowed = speed_m_s * (next - t) + here.noise + there.noise;
            if here
                .all()
                .iter()
                .zip(there.all())
                .any(|(a, b)| (a - b).abs() > allowed)
            {
                return Err("the path is faster than the stated speed".into());
            }
            // More than one change can hide in a short step.
            while here.phase() != there.phase() {
                let from = here.phase();
                let (mut low, mut high) = (t, next);
                let mut after = None;
                loop {
                    let middle = low + (high - low) / 2.;
                    if middle <= low || middle >= high {
                        break;
                    }
                    let m = probe(middle)?;
                    if m.phase() == from {
                        low = middle;
                    } else {
                        high = middle;
                        after = Some(m);
                    }
                }
                t = high;
                let Some(m) = after else {
                    found.push(Crossing {
                        t_s: next,
                        from,
                        to: there.phase(),
                    });
                    break;
                };
                found.push(Crossing {
                    t_s: high,
                    from,
                    to: m.phase(),
                });
                here = m;
            }
            t = next;
            here = there;
        }
        Ok(found)
    }
}

/// Solid angle of a cap divided by 2 pi.
fn cap(angle: f64) -> f64 {
    2. * (angle / 2.).sin().powi(2)
}
/// Solid angle shared by two caps, `c` apart, that partly overlap, divided by 2 pi.
/// Two sectors minus the two spherical triangles between them.
fn overlap(a: f64, b: f64, c: f64) -> f64 {
    let s = (a + b + c) / 2.;
    // Zero or slightly negative at first and last contact.
    let (sa, sb, sc) = ((s - a).max(0.), (s - b).max(0.), (s - c).max(0.));
    let half =
        |x: f64, y: f64, z: f64| (x.sin() * y.sin()).sqrt().atan2((s.sin() * z.sin()).sqrt());
    let at_sun = 2. * half(sa, sc, sb);
    let at_body = 2. * half(sb, sc, sa);
    let excess = 4.
        * ((s / 2.).tan() * (sa / 2.).tan() * (sb / 2.).tan() * (sc / 2.).tan())
            .max(0.)
            .sqrt()
            .atan();
    (at_sun * cap(a) + at_body * cap(b) - excess) / std::f64::consts::PI
}
