//! Optional forces on top of point-mass gravity. Each is a `Field` that adds only its
//! own acceleration, so `Fields` can combine any of them. See docs/perturbations.md.
use super::{Body, Field, Vec3};
use crate::eclipse::Shadow;

pub const LIGHT_M_S: f64 = 299_792_458.;

/// Position of a source against field time, in the same frame as the spacecraft.
pub trait Motion {
    fn position_m(&self, t_s: f64) -> Vec3;
}
impl<F: Fn(f64) -> Vec3> Motion for F {
    fn position_m(&self, t_s: f64) -> Vec3 {
        self(t_s)
    }
}
#[derive(Clone, Copy, Debug)]
pub struct Fixed(pub Vec3);
impl Motion for Fixed {
    fn position_m(&self, _: f64) -> Vec3 {
        self.0
    }
}
/// Uniform circular motion about the frame origin.
#[derive(Clone, Copy, Debug)]
pub struct Circle {
    start_m: Vec3,
    ahead_m: Vec3,
    rate_rad_s: f64,
}
impl Circle {
    /// `normal` sets the plane and the direction of motion for a positive rate.
    pub fn new(start_m: Vec3, normal: Vec3, rate_rad_s: f64) -> Result<Self, String> {
        let normal = unit(normal).ok_or("invalid orbit normal")?;
        let radius = start_m.norm();
        if !(radius.is_finite()
            && radius > 0.
            && rate_rad_s.is_finite()
            && normal.dot(&start_m).abs() <= 1e-9 * radius)
        {
            return Err("invalid circular motion".into());
        }
        Ok(Self {
            start_m,
            ahead_m: normal.cross(&start_m),
            rate_rad_s,
        })
    }
}
impl Motion for Circle {
    fn position_m(&self, t_s: f64) -> Vec3 {
        let (sin, cos) = (self.rate_rad_s * t_s).sin_cos();
        self.start_m * cos + self.ahead_m * sin
    }
}
fn unit(v: Vec3) -> Option<Vec3> {
    let n = v.norm();
    (n.is_finite() && n > 0.).then(|| v / n)
}
fn positive(x: f64) -> bool {
    x.is_finite() && x > 0.
}

/// Second zonal harmonic of a body centered on the origin. Add `PointMass` for the
/// main term. Not valid below the reference radius.
#[derive(Clone, Copy, Debug)]
pub struct Oblate {
    strength: f64,
    pole: Vec3,
}
impl Oblate {
    /// `j2` is unnormalized and belongs to `radius_m`. It is positive for a flattened
    /// body. The pole is fixed in the frame.
    pub fn new(mu_m3_s2: f64, radius_m: f64, j2: f64, pole: Vec3) -> Result<Self, String> {
        if !(positive(mu_m3_s2) && positive(radius_m) && j2.is_finite() && j2.abs() < 1.) {
            return Err("invalid oblate body".into());
        }
        Ok(Self {
            strength: 1.5 * j2 * mu_m3_s2 * radius_m * radius_m,
            pole: unit(pole).ok_or("invalid pole")?,
        })
    }
}
impl Field for Oblate {
    fn acceleration(&self, _: f64, s: &Body) -> Vec3 {
        let r = s.r_m.norm();
        let up = s.r_m / r;
        let sine = up.dot(&self.pole);
        ((5. * sine * sine - 1.) * up - 2. * sine * self.pole) * (self.strength / r.powi(4))
    }
}

/// Pull of a distant body as felt in a frame that falls with the central one: the
/// attraction of the spacecraft minus the attraction of the origin.
#[derive(Clone, Copy, Debug)]
pub struct ThirdBody<T> {
    mu_m3_s2: f64,
    motion: T,
}
impl<T: Motion> ThirdBody<T> {
    /// The motion is relative to the central body.
    pub fn new(mu_m3_s2: f64, motion: T) -> Result<Self, String> {
        if !positive(mu_m3_s2) {
            return Err("invalid third body".into());
        }
        Ok(Self { mu_m3_s2, motion })
    }
}
impl<T: Motion> Field for ThirdBody<T> {
    fn acceleration(&self, t_s: f64, s: &Body) -> Vec3 {
        let source = self.motion.position_m(t_s);
        // Battin's form. The plain difference loses the tide to rounding far away.
        let q = s.r_m.dot(&(s.r_m - 2. * source)) / source.norm_squared();
        let f = q * (3. + 3. * q + q * q) / (1. + (1. + q).powf(1.5));
        -(s.r_m + f * source) * (self.mu_m3_s2 / (source - s.r_m).norm().powi(3))
    }
}

/// Radiation pressure on a sphere, or on a plate that always faces the sun.
pub struct Sunlight<'a> {
    luminosity_w: f64,
    /// Area times the pressure coefficient.
    effective_m2: f64,
    sun: &'a dyn Motion,
    shadows: Vec<Shadow<'a>>,
}
impl<'a> Sunlight<'a> {
    /// The coefficient is 1 for full absorption and 2 for full reflection straight back.
    pub fn new(
        luminosity_w: f64,
        sun: &'a dyn Motion,
        area_m2: f64,
        coefficient: f64,
    ) -> Result<Self, String> {
        if !(positive(luminosity_w) && positive(area_m2) && (1.0..=2.).contains(&coefficient)) {
            return Err("invalid sunlight".into());
        }
        Ok(Self {
            luminosity_w,
            effective_m2: area_m2 * coefficient,
            sun,
            shadows: vec![],
        })
    }
    /// Losses from several bodies add up. That is exact unless their discs overlap in
    /// front of the sun, where the result is too dark.
    pub fn shaded_by(mut self, shadow: Shadow<'a>) -> Self {
        self.shadows.push(shadow);
        self
    }
    /// Visible share of the sun, from 0 to 1.
    pub fn fraction(&self, t_s: f64, r_m: Vec3) -> Result<f64, String> {
        let mut lost = vec![];
        for shadow in &self.shadows {
            lost.push(1. - shadow.light(t_s, r_m)?.fraction);
        }
        Ok((1. - ordered(&mut lost)).max(0.))
    }
    /// Power per square metre facing the sun, for solar panels and heating.
    pub fn irradiance_w_m2(&self, t_s: f64, r_m: Vec3) -> Result<f64, String> {
        let square = (r_m - self.sun.position_m(t_s)).norm_squared();
        let flux = self.luminosity_w / (4. * std::f64::consts::PI * square);
        if !flux.is_finite() {
            return Err("invalid distance to the sun".into());
        }
        Ok(flux * self.fraction(t_s, r_m)?)
    }
}
impl Field for Sunlight<'_> {
    fn acceleration(&self, t_s: f64, s: &Body) -> Vec3 {
        // An undefined shadow becomes a nonfinite state, which `integrate` refuses.
        let flux = self.irradiance_w_m2(t_s, s.r_m).unwrap_or(f64::NAN);
        let away = (s.r_m - self.sun.position_m(t_s)).normalize();
        away * (flux / LIGHT_M_S * self.effective_m2 / s.mass_kg)
    }
}

/// Sum of any fields. The result has the same bits in whatever order they are listed.
pub struct Fields<'a>(pub Vec<&'a dyn Field>);
impl Field for Fields<'_> {
    fn acceleration(&self, t_s: f64, s: &Body) -> Vec3 {
        let parts: Vec<Vec3> = self.0.iter().map(|f| f.acceleration(t_s, s)).collect();
        let mut terms = Vec::with_capacity(parts.len());
        Vec3::from_fn(|k, _| {
            terms.clear();
            terms.extend(parts.iter().map(|p| p[k]));
            ordered(&mut terms)
        })
    }
}
/// Add small terms first, which also makes the order of the input irrelevant.
fn ordered(terms: &mut [f64]) -> f64 {
    terms.sort_unstable_by(|a, b| a.abs().total_cmp(&b.abs()).then(a.total_cmp(b)));
    terms.iter().sum()
}
