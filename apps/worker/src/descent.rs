//! Interactive descent in an Earth-centred inertial frame. One equivalent
//! drag panel and two thermal nodes follow the pilot's inertial nose vector.
//! The atmosphere and ground share the same rigid rotation about +Z.
//!
//! Without `pad` the ground is a smooth sphere. With `pad`, a direction fixed
//! to the ground that is inertial at time zero, contact follows the hills of
//! the drawn landing range around it. The level apron and hollows near the pad
//! are drawn up to 1.4 m below the deck, but contact there stays on the sphere,
//! because other parts of the sandbox refuse positions below it. Buildings
//! have no contact. `on_pad` says if the craft is above the 40 m deck.
//!
//! A seeded world replaces that legacy range with physical survey tiles,
//! local weather and time-varying fluids. Both cannot be supplied together.
//!
//! Touchdown requires 5 m/s or less and a locked landing axis within 15°
//! of the ground normal. Missions without a support kit use axial contact.
mod rollout;
mod support;
mod water;
use crate::airframe::{self, Airframe, Loads};
use crate::planet::{Sensors, WeatherLevel, World, WorldKey};
use gravity_dynamics::{Body, Field, PointMass, integrate};
use gravity_environment::{
    Air, Atmosphere, Exchange, Panel, RotatingAir, Thermal,
    column::{Column, Layer, Stratified},
};
use gravity_spatial::{Motion, Rotation, Vec3};
use serde::{Deserialize, Serialize};
use std::cell::OnceCell;
pub(crate) use support::{LIFT_EXHAUST, VENTRAL_N};

const FULL: f64 = 200_000.;
#[cfg(test)]
use crate::sandbox::EXHAUST;
use crate::{pull::Pull, sandbox::Drive};

impl Drive {
    pub(super) fn lift_exhaust(self) -> f64 {
        match self {
            Self::Standard => LIFT_EXHAUST,
            Self::Kestrel => 1150. * 9.80665,
        }
    }
}
const SKIN_CAPACITY: f64 = 120_000.;
const LATENT: f64 = 12_000_000.;
const ABLATE_K: f64 = 850.;
const SKIN_LIMIT: f64 = 1350.;
const CORE_LIMIT: f64 = 460.;
const SURFACE_EPS: f64 = 1e-6;
const SPEED_LIMIT: f64 = 5.;
const TILT_LIMIT_DEG: f64 = 15.;
const DECK: f64 = 40.;

#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct State {
    position_m: [f64; 3],
    velocity_m_s: [f64; 3],
    time_s: f64,
    fuel_kg: f64,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Temperatures {
    skin_k: f64,
    core_k: f64,
    coating_kg: f64,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Input {
    #[serde(default)]
    drive: Drive,
    state: State,
    dry_kg: f64,
    shield_kg: f64,
    thermal: Option<Temperatures>,
    nose: [f64; 3],
    throttle: f64,
    #[serde(default)]
    support: Option<support::Input>,
    #[serde(default)]
    wheels: Option<rollout::Command>,
    #[serde(default)]
    ditching: Option<water::Command>,
    /// The caller also sweeps the attached convex airframe against
    /// individual structures. Only decks and terrain support the feet.
    #[serde(default)]
    structures: bool,
    /// Inertial offsets of the surviving mass centre from the design
    /// origin at both ends of an unconstrained, rotating flight step.
    motion: Option<[Offset; 2]>,
    step_s: f64,
    #[serde(default)]
    pad: Option<[f64; 3]>,
    #[serde(default)]
    world: Option<WorldKey>,
    #[serde(default)]
    weather: WeatherLevel,
    #[serde(default)]
    /// Parts of the craft. Their loads replace the drag of the equivalent
    /// panel unless the craft also carries the blunt entry panel.
    airframe: Option<airframe::Input>,
    /// Drag coefficient of a slender hull that flies nose first below the
    /// speed of sound. Leave it out for a blunt capsule.
    #[serde(default)]
    slender_drag: Option<f64>,
}

#[derive(Serialize)]
struct Output {
    state: State,
    thermal: Temperatures,
    heat_w: f64,
    dynamic_pressure_pa: f64,
    airspeed_m_s: f64,
    vertical_m_s: f64,
    horizontal_m_s: f64,
    thrust_n: f64,
    failed: bool,
    landed: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    rollout: Option<rollout::Contact>,
    #[serde(skip_serializing_if = "Option::is_none")]
    ditching: Option<water::Contact>,
    crashed: bool,
    /// Contact height above the sphere under the craft.
    ground_m: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    support_m: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    ventral_n: Option<f64>,
    /// Angle from the landing axis to the normal of the ground.
    tilt_deg: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    on_pad: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    environment: Option<Sensors>,
    #[serde(skip_serializing_if = "Option::is_none")]
    airframe: Option<Loads>,
}

/// The landing range that apps/web/src/sandbox/terrain draws. This repeats
/// height.ts there, operation for operation, so every vertex has the same bits.
mod range {
    use super::Vec3;
    use crate::pull::Pull;

    /// Only flights without a world of their own land here.
    const HOME: Pull = Pull::OLDER;

    const GRID: i32 = 225;
    /// Above every height `at` can return: 1220 + 134 + 57 - 21.
    pub const PEAK: f64 = 1400.;

    fn noise(i: i32, j: i32) -> f64 {
        let mut seed = (i as u32).wrapping_mul(0x9e37_79b1) ^ (j as u32).wrapping_mul(0x85eb_ca6b);
        seed = (seed ^ (seed >> 16)).wrapping_mul(0x7feb_352d);
        seed = (seed ^ (seed >> 15)).wrapping_mul(0x846c_a68b);
        f64::from(seed ^ (seed >> 16)) / 4_294_967_296.
    }
    fn blend(x: f64) -> f64 {
        let t = x.clamp(0., 1.);
        t * t * (3. - 2. * t)
    }
    fn sample(x: f64, z: f64) -> f64 {
        let (i, j) = (x.floor(), z.floor());
        let (tx, tz) = (blend(x - i), blend(z - j));
        let (i, j) = (i as i32, j as i32);
        let (a, b) = (noise(i, j), noise(i + 1, j));
        let (c, d) = (noise(i, j + 1), noise(i + 1, j + 1));
        (a + (b - a) * tx) * (1. - tz) + (c + (d - c) * tx) * tz
    }
    fn at(x: f64, z: f64) -> f64 {
        let d = (x * x + z * z).sqrt();
        if d < 220. {
            return -1.25;
        }
        let u = x + 0.32 * z + 385. * sample(x / 1750. + 7., z / 2250.);
        let v = z - 0.23 * x + 273. * sample(x / 2050., z / 1360. + 3.);
        let ridge = 1. - (sample(u / 1490. + 12., v / 906. - 13.) * 2. - 1.).abs();
        let folds = 1. - (sample(u / 428. - 28., v / 314.) * 2. - 1.).abs();
        let plate = sample(u / 3500. + 12., v / 3370. - 13.);
        let rugged = 37. * sample(u / 124., v / 115.)
            + 15. * sample(u / 55., v / 49.)
            + 5. * sample(x / 23., z / 23.);
        let rise = blend((d - 250.) / 2850.);
        let mountain = rise * (180. + 1040. * plate * plate) * (0.24 + ridge * ridge * 0.76)
            + folds * (19. + 115. * rise);
        let clear = blend((d - 220.) / 520.);
        let shoulder =
            1. - (1. - blend((x.abs() - 29.) / 92.)) * (1. - blend((z.abs() - 680.) / 225.));
        -1.25 + clear * shoulder * (mountain + rugged - 21.)
    }
    fn coordinate(i: i32) -> f64 {
        let half = f64::from(GRID - 1) / 2.;
        let v = (f64::from(i) - half) / half;
        v * (422. + 10940. * (v * v * v * v))
    }
    /// The row whose cell holds `x`, or None beyond the edge of the mesh.
    fn cell(x: f64) -> Option<i32> {
        if !(coordinate(0)..coordinate(GRID - 1)).contains(&x) {
            return None;
        }
        let (mut low, mut high) = (0, GRID - 1);
        while high - low > 1 {
            let mid = (low + high) / 2;
            if coordinate(mid) <= x {
                low = mid
            } else {
                high = mid
            }
        }
        Some(low)
    }

    /// Height of the drawn triangle at (x, z) and its slope along each axis.
    /// Vertices are rounded to f32 because the mesh stores them that way.
    pub fn facet(x: f64, z: f64) -> Option<(f64, f64, f64)> {
        let (i, j) = (cell(x)?, cell(z)?);
        let round = |v: f64| f64::from(v as f32);
        let axis = |k| (round(coordinate(k)), round(coordinate(k + 1)));
        let ((x0, x1), (z0, z1)) = (axis(i), axis(j));
        let vertex = |i, j| round(at(coordinate(i), coordinate(j)));
        let (u, v) = ((x - x0) / (x1 - x0), (z - z0) / (z1 - z0));
        let (b, c) = (vertex(i + 1, j), vertex(i, j + 1));
        let (height, du, dv) = if u + v <= 1. {
            let a = vertex(i, j);
            (a + u * (b - a) + v * (c - a), b - a, c - a)
        } else {
            let d = vertex(i + 1, j + 1);
            let (du, dv) = (d - c, d - b);
            (d - (1. - u) * du - (1. - v) * dv, du, dv)
        };
        Some((height, du / (x1 - x0), dv / (z1 - z0)))
    }

    /// The range placed on the rotating ground.
    pub struct Site {
        up: Vec3,
        east: Vec3,
    }
    impl Site {
        pub fn new(pad: [f64; 3]) -> Result<Self, String> {
            let up = Vec3::from(pad);
            if !(0.999999..=1.000001).contains(&up.norm_squared()) {
                return Err("landing pad must be a finite unit vector".into());
            }
            let up = up.normalize();
            // East is undefined at the poles.
            let east = Vec3::z().cross(&up).try_normalize(1e-3);
            Ok(Self {
                up,
                east: east.ok_or("landing pad is too close to a pole")?,
            })
        }
        /// East, up and south at the pad after `time` seconds of rotation.
        fn axes(&self, time: f64) -> [Vec3; 3] {
            let (sin, cos) = (HOME.spin * time).sin_cos();
            let turn = |v: Vec3| Vec3::new(v.x * cos - v.y * sin, v.x * sin + v.y * cos, v.z);
            let (east, up) = (turn(self.east), turn(self.up));
            [east, up, east.cross(&up)]
        }
        /// East and south offsets of the ground under `r`.
        pub fn offset(&self, r: Vec3, time: f64) -> Option<(f64, f64)> {
            let ([east, up, south], down) = (self.axes(time), r.normalize());
            (down.dot(&up) > 0.).then(|| (HOME.r * down.dot(&east), HOME.r * down.dot(&south)))
        }
        /// Height above the sphere and the outward normal under `r`.
        pub fn ground(&self, r: Vec3, time: f64) -> (f64, Vec3) {
            let level = (0., r.normalize());
            let Some((h, dx, dz)) = self.offset(r, time).and_then(|(x, z)| facet(x, z)) else {
                return level;
            };
            if h <= 0. {
                return level;
            }
            let [east, _, south] = self.axes(time);
            (h, (level.1 - east * dx - south * dz).normalize())
        }
    }
}

pub(crate) fn atmosphere() -> Column {
    // Same knots as examples/surface/entry.json. Column interpolates density
    // in log space and closes smoothly into vacuum at 120 km.
    let layers = [
        (1.22, 288.),
        (0.414, 224.),
        (0.09, 218.),
        (0.0184, 227.),
        (0.004, 248.),
        (0.00103, 268.),
        (0.00031, 247.),
        (8.3e-5, 216.),
        (1.8e-5, 198.),
        (3.4e-6, 190.),
        (6e-7, 196.),
        (1e-7, 209.),
        (0., 230.),
    ]
    .into_iter()
    .enumerate()
    .map(|(i, (density_kg_m3, temperature_k))| Layer {
        height_m: i as f64 * 10_000.,
        density_kg_m3,
        temperature_k,
        sound_m_s: (1.4_f64 * 287. * temperature_k).sqrt(),
        wind_m_s: Vec3::zeros(),
    })
    .collect();
    Column { layers }
}

#[derive(Clone, Copy)]
struct Snapshot {
    body: Body,
    fuel: f64,
    thermal: Temperatures,
    /// Seconds since the start of this call.
    elapsed: f64,
    /// Integral of the torque of the air in body axes.
    twist: Vec3,
}

impl Snapshot {
    fn failed(self) -> bool {
        self.thermal.skin_k >= SKIN_LIMIT || self.thermal.core_k >= CORE_LIMIT
    }
}

#[derive(Clone, Copy, Deserialize)]
#[serde(deny_unknown_fields)]
struct Offset {
    arm_m: Vec3,
    drift_m_s: Vec3,
}

/// The integrator advances the mass centre. Sweeps, gear, sensors and
/// checkpoints use the design origin. Sample the same cubic at both
/// ends of every trial, including a bisected first contact or cutoff.
struct Pivot {
    duration: f64,
    from: Offset,
    to: Offset,
    quadratic: Vec3,
    cubic: Vec3,
}
impl Pivot {
    fn new([from, to]: [Offset; 2], dt: f64) -> Result<Self, String> {
        let delta = to.arm_m - from.arm_m;
        if !(1e-9..=5.).contains(&dt)
            || from.arm_m.norm().max(to.arm_m.norm()) > 100.
            || (from.arm_m.norm() - to.arm_m.norm()).abs() > 1e-5
            || from
                .drift_m_s
                .norm()
                .max(to.drift_m_s.norm())
                .max(delta.norm() / dt)
                > 5000.
        {
            return Err("invalid mass centre path".into());
        }
        Ok(Self {
            duration: dt,
            from,
            to,
            quadratic: 3. * delta - (2. * from.drift_m_s + to.drift_m_s) * dt,
            cubic: (from.drift_m_s + to.drift_m_s) * dt - 2. * delta,
        })
    }
    fn at(&self, t: f64) -> Offset {
        if t <= 0. {
            return self.from;
        }
        if t >= self.duration {
            return self.to;
        }
        let u = t / self.duration;
        Offset {
            arm_m: self.from.arm_m
                + t * self.from.drift_m_s
                + u * u * (self.quadratic + u * self.cubic),
            drift_m_s: self.from.drift_m_s
                + (u / self.duration) * (2. * self.quadratic + 3. * u * self.cubic),
        }
    }
    fn acceleration(&self) -> f64 {
        // The second derivative is linear, so the largest norm occurs
        // at an endpoint. Include this in the grazing-contact bound.
        2. * self
            .quadratic
            .norm()
            .max((self.quadratic + 3. * self.cubic).norm())
            / self.duration.powi(2)
    }
}

struct Descent<'a> {
    pivot: Option<Pivot>,
    pull: Pull,
    air: Stratified<'a>,
    nose: Vec3,
    dry: f64,
    command: f64,
    drive: Drive,
    kit: support::Kit,
    epoch: f64,
    site: Option<range::Site>,
    world: Option<std::rc::Rc<World>>,
    weather: WeatherLevel,
    limits: (f64, f64, f64),
    frame: Option<Airframe>,
    structures: bool,
    slender: Option<f64>,
}

/// Air on a straight line in time between two samples.
fn between([a, b]: &[Air; 2], share: f64) -> Air {
    // Stage time is integrated too. At the edge of the atmosphere even
    // a few ulps of extrapolation past the last sample turn vacuum into
    // negative density. Keep both endpoints exact and only interpolate.
    let share = share.clamp(0., 1.);
    let blend = |a: f64, b: f64| a * (1. - share) + b * share;
    Air {
        density_kg_m3: blend(a.density_kg_m3, b.density_kg_m3),
        sound_m_s: blend(a.sound_m_s, b.sound_m_s),
        temperature_k: blend(a.temperature_k, b.temperature_k),
        velocity_m_s: a.velocity_m_s.lerp(&b.velocity_m_s, share),
        until_us: i64::MAX,
    }
}

impl Descent<'_> {
    fn shifted(&self, mut body: Body, elapsed: f64, sign: f64) -> Body {
        if let Some(path) = &self.pivot {
            let p = path.at(elapsed);
            body.r_m += sign * p.arm_m;
            body.v_m_s += sign * p.drift_m_s;
        }
        body
    }
    /// Speed over the turning ground.
    fn relative(&self, body: Body) -> Vec3 {
        body.v_m_s - self.pull.turn().cross(&body.r_m)
    }
    /// Contact height above the sphere and the outward normal under a point.
    fn surface(&self, r: Vec3, elapsed: f64) -> Result<(f64, Vec3), String> {
        if let Some(world) = &self.world {
            let g = if self.structures {
                world.support_floor(r, self.epoch + elapsed, self.kit.height(-r))?
            } else {
                world.support_for(r, self.epoch + elapsed, self.kit.height(-r))?
            };
            return Ok((g.height + self.kit.height(r), g.normal));
        }
        let (height, normal) = match &self.site {
            // Most of a flight is above every hill.
            Some(site) if r.norm() < self.pull.r + range::PEAK => {
                site.ground(r, self.epoch + elapsed)
            }
            _ => (0., r.normalize()),
        };
        Ok((height + self.kit.height(r), normal))
    }
    fn ground(&self, s: Snapshot) -> Result<bool, String> {
        let r = s.body.r_m.norm();
        if r > self.pull.r + self.limits.0 + self.kit.bound() + SURFACE_EPS {
            return Ok(false);
        }
        Ok(r <= self.pull.r + self.surface(s.body.r_m, s.elapsed)?.0 + SURFACE_EPS)
    }

    fn launch(&self, q: &Input) -> Result<Snapshot, String> {
        let thermal = q.thermal.unwrap_or(Temperatures {
            skin_k: 295.,
            core_k: 295.,
            coating_kg: q.shield_kg,
        });
        let s = q.state;
        let body = Body {
            r_m: s.position_m.into(),
            v_m_s: s.velocity_m_s.into(),
            mass_kg: q.dry_kg + s.fuel_kg + thermal.coating_kg,
        };
        // A wreck can retain only a light fragment. Re-reading its
        // instruments on restore must use its true surviving mass.
        // The one-kilogram lower bound matches the orbital state reader.
        // No powered or nonzero-duration step can use that allowance.
        let observation = matches!(q.drive, Drive::Kestrel)
            && q.step_s == 0.
            && q.throttle == 0.
            && q.thermal.is_some()
            && q.support.is_some()
            && self.frame.is_none();
        let min_dry = if observation { 1. } else { 100. };
        if !(min_dry..=1e8).contains(&q.dry_kg)
            || !(0. ..=1e8).contains(&s.fuel_kg)
            || !(0. ..=500.).contains(&q.shield_kg)
            || !(0. ..=q.shield_kg).contains(&thermal.coating_kg)
            || !(1. ..=1e6).contains(&thermal.skin_k)
            || !(1. ..=1e6).contains(&thermal.core_k)
            || !(0. ..=1e12).contains(&s.time_s)
            || !(0. ..=5.).contains(&q.step_s)
            || !(0. ..=1.).contains(&q.throttle)
            || !(self.pull.r - SURFACE_EPS..=self.pull.r + 500_000.).contains(&body.r_m.norm())
            || !(0. ..=30_000.).contains(&body.v_m_s.norm())
            || q.step_s > 0. && (q.step_s < 1e-9 || s.time_s + q.step_s == s.time_s)
        {
            return Err("descent state, mass, time or thermal input outside limits".into());
        }
        // A moving support can extend past the shell during an integration
        // piece. Accept that first contact, but never a centre below terrain.
        if body.r_m.norm()
            < self.pull.r + self.surface(body.r_m, 0.)?.0 - self.kit.height(body.r_m) - SURFACE_EPS
            && !(q.step_s == 0.
                && self
                    .world
                    .as_ref()
                    .map(|world| {
                        world.support_for(body.r_m, self.epoch, self.kit.height(-body.r_m))
                    })
                    .transpose()?
                    .is_some_and(|g| g.obstruction))
        {
            return Err("descent starts below the ground of the landing range".into());
        }
        Ok(Snapshot {
            body,
            fuel: s.fuel_kg,
            thermal,
            elapsed: 0.,
            twist: Vec3::zeros(),
        })
    }

    fn air(&self, r: Vec3, elapsed: f64) -> Result<Air, String> {
        let at_us = ((self.epoch + elapsed) * 1e6).round() as i64;
        match &self.world {
            Some(w) => Ok(self.weather.observe(w, r, at_us)?.0),
            None => self.air.sample(r, at_us),
        }
    }

    fn exchange(&self, b: Body, elapsed: f64) -> Result<(Exchange, f64), String> {
        self.exchange_in(self.air(b.r_m, elapsed)?, b, elapsed)
    }

    fn exchange_in(&self, air: Air, b: Body, elapsed: f64) -> Result<(Exchange, f64), String> {
        let at_us = ((self.epoch + elapsed) * 1e6).round() as i64;
        let flow = (b.v_m_s - air.velocity_m_s)
            .try_normalize(1e-12)
            .unwrap_or(self.nose);
        let incidence = flow.dot(&self.nose).clamp(-1., 1.);
        let front = incidence.max(0.);
        // Equivalent projected capsule disk. The leading shield is blunt,
        // while side-on flight exposes a larger area and a tighter radius.
        let panel = Panel {
            normal: flow,
            offset_m: Vec3::zeros(),
            area_m2: 22. + 14. * (1. - incidence * incidence),
            drag: self.drag(incidence, b.v_m_s - air.velocity_m_s, air.sound_m_s),
            lift: 0.,
            nose_radius_m: 0.8 + 1.6 * front * front,
            heat_coefficient: 1.83e-4,
        };
        let motion = Motion {
            frame: 1,
            at_us,
            position_m: b.r_m.into(),
            velocity_m_s: b.v_m_s,
        };
        let sampled = RotatingAir {
            origin: air,
            omega_rad_s: Vec3::zeros(),
        };
        let exchange = panel.sample(&sampled, &motion, Rotation::identity(), Vec3::zeros())?;
        Ok((exchange, front.powi(4)))
    }

    /// Drag coefficient on the projected area. The blunt shield sets it in
    /// entry. Below that speed a slender hull slips through the air.
    fn drag(&self, incidence: f64, flow: Vec3, sound_m_s: f64) -> f64 {
        let front = incidence.max(0.);
        let blunt = 1. + 0.35 * front;
        let Some(slender) = self.slender else {
            return blunt;
        };
        let fade = |x: f64| {
            let x = x.clamp(0., 1.);
            x * x * (3. - 2. * x)
        };
        let mach = flow.norm() / sound_m_s.max(1.);
        let wave = 1. + 1.5 * fade((mach - 0.85) / 0.35);
        let along = front.powi(4);
        let slim = slender * wave * along + 1. - along;
        slim + (blunt - slim) * fade((mach - 2.) / 4.)
    }

    /// Force of the air on the parts in inertial axes and torque in body axes.
    fn push(&self, f: &Airframe, b: Body, elapsed: f64) -> Result<(Vec3, Vec3), String> {
        let at = |offset: Vec3| self.air(b.r_m + offset, elapsed);
        let [rear, middle, front, left, right] = f.probes(elapsed);
        let air = [at(rear)?, at(middle)?, at(front)?, at(left)?, at(right)?];
        let middle = air[1];
        let flow = b.v_m_s - middle.velocity_m_s;
        let pressure_share = 1. - gravity_aero::hull::winged(flow.norm() / middle.sound_m_s);
        // The same pressure transition as the wing model, restricted to
        // the forebody's projected coverage. A tail-first entry sees the
        // full exposed hull. Thermal coverage is independent of the stick.
        let entry = if f.entry_panel && pressure_share > 0. && flow.dot(&self.nose) > 0. {
            let (panel, coverage) = self.exchange_in(middle, b, elapsed)?;
            Some((pressure_share * coverage, panel.load.force_n))
        } else {
            None
        };
        f.read(b.v_m_s, elapsed, air, entry)
    }

    /// The same at the start and at the end of a trial. The solver takes a
    /// straight line between them, which leaves an error of the second order in
    /// a step of at most 0.05 s. Reading the parts and the gusts inside its
    /// stages would cost ten times as much and add the rounding of the clock to
    /// a force that it must resolve finely.
    fn load(
        &self,
        s: Snapshot,
        dt: f64,
        jets: impl Fn(f64) -> Vec3,
    ) -> Result<Option<[(Vec3, Vec3); 2]>, String> {
        let Some(f) = &self.frame else {
            return Ok(None);
        };
        let from = self.push(f, s.body, s.elapsed)?;
        let mut end = s.body;
        let change =
            PointMass(self.pull.mu).acceleration(0., &end) + from.0 / end.mass_kg + jets(0.);
        end.r_m += (end.v_m_s + change * (0.5 * dt)) * dt;
        end.v_m_s += change * dt;
        Ok(Some([from, self.push(f, end, s.elapsed + dt)?]))
    }

    /// Main and ventral motors share one feed. They pay for the impulse
    /// of both nozzles even if the resultant vector is shorter. The RCS
    /// reservoir is separately metered by the pilot at the accepted dt.
    fn powered(&self, s: Snapshot) -> Result<bool, String> {
        Ok(s.fuel > 0. && !self.ground(s)? && !s.failed())
    }

    fn flow(&self, lit: bool) -> f64 {
        if lit {
            self.command / self.drive.exhaust() + self.kit.lift_n / self.drive.lift_exhaust()
        } else {
            0.
        }
    }

    /// One smooth trial. No propellant or heat is committed by the solver's
    /// intermediate stages. The outer loop splits at exhaustion and events.
    fn trial(&self, s: Snapshot, dt: f64) -> Result<Snapshot, String> {
        self.trial_powered(s, dt, self.powered(s)?)
    }

    fn trial_powered(&self, s: Snapshot, dt: f64, lit: bool) -> Result<Snapshot, String> {
        let flow = self.flow(lit);
        let drive = if lit {
            self.nose * self.command + self.kit.lift_axis * self.kit.lift_n
        } else {
            Vec3::zeros()
        };
        let jets = drive + self.kit.trim_n;
        let (start, coverage) = self.exchange(s.body, s.elapsed)?;
        let loss = if s.thermal.skin_k >= ABLATE_K && s.thermal.coating_kg > 0. {
            (start.heat_w * coverage / LATENT).min(s.thermal.coating_kg / dt)
        } else {
            0.
        };
        let mass = |t: f64| (s.body.mass_kg - (flow + loss) * t).max(self.dry);
        let center = self.shifted(s.body, s.elapsed, 1.);
        let load = self.load(Snapshot { body: center, ..s }, dt, |t| jets / mass(t))?;
        let gusts = [
            self.air(s.body.r_m, s.elapsed)?,
            self.air(s.body.r_m + s.body.v_m_s * dt, s.elapsed + dt)?,
        ];
        let invalid = OnceCell::new();
        let field = |t: f64, b: &Body| {
            let gravity = PointMass(self.pull.mu).acceleration(t, b);
            if let Some([from, to]) = &load {
                return gravity + (from.0.lerp(&to.0, t / dt) + jets) / mass(t);
            }
            let at = s.elapsed + t;
            let drag = if self.world.is_some() {
                self.exchange_in(between(&gusts, t / dt), *b, at)
            } else {
                self.exchange(*b, at)
            };
            let air = match drag {
                Ok((air, _)) => air,
                Err(reason) => {
                    invalid.get_or_init(|| reason);
                    return gravity;
                }
            };
            gravity + (air.load.force_n + jets) / mass(t)
        };
        let integrated = integrate(center, &field, dt, None, 60);
        if let Some(reason) = invalid.into_inner() {
            return Err(format!("outside aerodynamic envelope: {reason}"));
        }
        let mut body = self.shifted(integrated?, s.elapsed + dt, -1.);
        let (end, final_coverage) = self.exchange(body, s.elapsed + dt)?;
        let thermal = advance_heat(
            s.thermal,
            dt,
            (start.heat_w + end.heat_w) * 0.5,
            (coverage + final_coverage) * 0.5,
        )?;
        let fuel = if flow > 0. && dt >= s.fuel / flow {
            0.
        } else {
            (s.fuel - flow * dt).max(0.)
        };
        body.mass_kg = self.dry + fuel + thermal.coating_kg;
        let turn = load.map_or_else(Vec3::zeros, |[from, to]| from.1 + to.1);
        Ok(Snapshot {
            body,
            fuel,
            thermal,
            elapsed: s.elapsed + dt,
            twist: s.twist + turn * (0.5 * dt),
        })
    }

    /// Fractions of the step from `a` to `b` just before and just after the
    /// craft first enters a hill. A step can cross a ridge with both ends in
    /// the open. Chart worlds trace the swept cubic against the mesh and
    /// the building envelopes. The smooth legacy range uses metre probes.
    fn hill(&self, a: Snapshot, b: Snapshot) -> Result<Option<(f64, f64)>, String> {
        if self.site.is_none() && self.world.is_none() {
            return Ok(None);
        }
        let dt = b.elapsed - a.elapsed;
        let (p, q) = (a.body.r_m, b.body.r_m);
        let (v, w) = (a.body.v_m_s * dt, b.body.v_m_s * dt);
        let travel = (self
            .relative(a.body)
            .norm()
            .max(self.relative(b.body).norm())
            + self.limits.2)
            * dt;
        if p.norm().min(q.norm()) > self.pull.r + self.limits.0 + self.kit.bound() + travel {
            return Ok(None);
        }
        if let Some(world) = &self.world {
            let contact = (SURFACE_EPS, self.kit.bound(), |r| self.kit.height(r));
            if self.structures {
                return world.sweep_floor(
                    [p, q],
                    [v, w],
                    self.epoch + a.elapsed,
                    dt,
                    self.limits.1,
                    contact,
                );
            }
            return world.sweep(
                [p, q],
                [v, w],
                self.epoch + a.elapsed,
                dt,
                self.limits.1,
                contact,
            );
        }
        // A cubic through both ends, relative to `p` to keep precision.
        let clearance = |f: f64| {
            let (f2, f3) = (f * f, f * f * f);
            let bend = v * (f3 - 2. * f2 + f) + w * (f3 - f2);
            let r = p + (q - p) * (3. * f2 - 2. * f3) + bend;
            Ok::<_, String>(r.norm() - self.pull.r - self.surface(r, a.elapsed + dt * f)?.0)
        };
        let count = travel.ceil().max(1.) as usize;
        if count > 8192 {
            return Err("contact segment outside solver budget".into());
        }
        let at = |k: usize| k as f64 / count as f64;
        let row: Vec<f64> = (0..=count)
            .map(|k| clearance(at(k)))
            .collect::<Result<_, _>>()?;
        for k in 0..=count {
            let (before, after) = (k.saturating_sub(1), (k + 1).min(count));
            if row[k] <= 0. {
                return Ok(Some((at(before), at(k))));
            }
            // Scale the near-miss search to the bound of the selected mesh.
            if row[k] > row[before] || row[k] > row[after] || row[k] > 1. + self.limits.1 {
                continue;
            }
            let (mut low, mut high) = (at(before), at(after));
            for _ in 0..40 {
                let (l, h) = (low + (high - low) / 3., high - (high - low) / 3.);
                let (x, y) = (clearance(l)?, clearance(h)?);
                if x.min(y) <= 0. {
                    return Ok(Some((at(before), if x <= 0. { l } else { h })));
                }
                if x < y { high = h } else { low = l }
            }
        }
        Ok(None)
    }

    fn step(&self, s: Snapshot, available: f64) -> Result<(Snapshot, f64), String> {
        let lit = self.powered(s)?;
        let flow = self.flow(lit);
        let force = self.kit.trim_n.norm()
            + if lit {
                self.command + self.kit.lift_n
            } else {
                0.
            };
        let mut dt = available.min(0.05);
        if flow > 0. {
            dt = dt.min(s.fuel / flow);
        }
        // Before surface contact, drag does no positive work in the rotating
        // frame. Bound airspeed by thrust and gravity, and radial curvature
        // by the largest projected area, drag coefficient and air density.
        let accel = force / self.dry + self.pivot.as_ref().map_or(0., Pivot::acceleration);
        let speed = self.relative(s.body).norm() + (12. + accel) * dt;
        let push = match &self.frame {
            // A panel replaces the neutral load, so the triangle bound
            // includes the measured parts, the neutral parts and the disk.
            Some(f) if f.entry_panel => {
                2. * f.most_force_n(1.22, speed) + 0.5 * 1.22 * 36. * 1.35 * speed.powi(2)
            }
            Some(f) => f.most_force_n(1.22, speed),
            None => 0.5 * 1.22 * 36. * 1.35 * speed.powi(2),
        };
        let curvature = (speed + 510.).powi(2) / (self.pull.r - 5000.) + accel + push / self.dry;
        let vertical = s.body.r_m.normalize().dot(&s.body.v_m_s);
        let mut next = self.trial(s, dt)?;
        // Search the earlier half before accepting an ambiguous grazing pass.
        while vertical + curvature * dt > 0.
            && s.body.r_m.norm().min(next.body.r_m.norm()) - curvature * dt * dt / 8.
                <= self.pull.r
                    + self
                        .kit
                        .height(s.body.r_m)
                        .max(self.kit.height(next.body.r_m))
            && curvature * dt * dt / 8. > SURFACE_EPS * 0.01
        {
            dt *= 0.5;
            next = self.trial(s, dt)?;
        }
        let mut low = 0.;
        if let Some((clear, inside)) = self.hill(s, next)? {
            low = dt * clear;
            dt *= inside;
            next = self.trial(s, dt)?;
            if low > 0. && self.trial(s, low)?.failed() {
                low = 0.;
            }
        }
        if next.failed() || self.ground(next)? {
            for _ in 0..32 {
                if dt - low <= 1e-9 {
                    break;
                }
                let mid = 0.5 * (dt + low);
                let probe = self.trial(s, mid)?;
                if probe.failed() || self.ground(probe)? {
                    dt = mid;
                    next = probe;
                } else {
                    low = mid;
                }
            }
        }
        Ok((next, dt))
    }

    fn run(&self, q: &Input) -> Result<Output, String> {
        let mut s = self.launch(q)?;
        let mut rollout = None;
        let mut ditching = None;
        for _ in 0..1024 {
            if s.failed() {
                break;
            }
            if self.ground(s)?
                || (s.elapsed == 0.
                    && (q.wheels.as_ref().is_some_and(|w| w.prior.is_some())
                        || q.ditching.as_ref().is_some_and(|d| d.prior.is_some())))
            {
                rollout = self.rollout(q, &mut s)?;
                if rollout.is_none() {
                    ditching = self.ditch(q, &mut s)?;
                }
                // If the tyres unloaded above the pavement, finish the
                // same input in the air, including any propellant limit.
                if rollout.is_some() || ditching.is_some() || self.ground(s)? || s.failed() {
                    break;
                }
            }
            if s.elapsed >= q.step_s {
                break;
            }
            let left = q.step_s - s.elapsed;
            let (next, dt) = self.step(s, left)?;
            s = next;
            if dt >= left {
                s.elapsed = q.step_s;
            }
        }
        if s.elapsed < q.step_s && !s.failed() && !self.ground(s)? {
            return Err("descent step budget exceeded".into());
        }
        let ground = self.ground(s)?;
        let stroke = rollout.map_or(0., |v| v.stroke_m) + ditching.map_or(0., |d| d.draft_m);
        let height = self.surface(s.body.r_m, s.elapsed)?.0 - stroke;
        // Rounding moves a point sideways too, which matters on a slope. The
        // wider margin there leaves a craft that already rests on it alone.
        let margin = if height > 0. { 1e-7 } else { 2e-9 };
        // An obstruction has a vertical wall. Do not lift a side impact
        // onto its roof, either here or during a checkpoint re-evaluation.
        let wall = if ground && !self.structures {
            self.world
                .as_ref()
                .map(|w| {
                    w.support_for(
                        s.body.r_m,
                        self.epoch + s.elapsed,
                        self.kit.height(-s.body.r_m),
                    )
                })
                .transpose()?
                .is_some_and(|g| g.obstruction)
        } else {
            false
        };
        if ground && !wall && (s.body.r_m.norm() - self.pull.r - height).abs() > margin {
            s.body.r_m = s.body.r_m.normalize() * (self.pull.r + height);
        }
        // Read the ground again at the stored position, so a restore repeats it.
        let (ground_m, normal) = self.surface(s.body.r_m, s.elapsed)?;
        let w = self.relative(s.body);
        let up = s.body.r_m.normalize();
        let vertical_m_s = w.dot(&up);
        let (air, _) = self.exchange(s.body, s.elapsed)?;
        let failed = s.failed();
        // Both lengths are one. This form stays exact near 0 and 180 degrees.
        let tilt = 2.
            * (self.kit.normal - normal)
                .norm()
                .atan2((self.kit.normal + normal).norm());
        let tilt_deg = tilt.to_degrees();
        let environment = self
            .world
            .as_ref()
            .map(|world| {
                world.sensors(
                    s.body.r_m,
                    s.body.v_m_s,
                    self.epoch + s.elapsed,
                    self.weather,
                    self.kit.height(-s.body.r_m),
                )
            })
            .transpose()?;
        let airframe = self
            .frame
            .as_ref()
            .map(|f| {
                let center = self.shifted(s.body, s.elapsed, 1.);
                let (force, torque) = self.push(f, center, s.elapsed)?;
                let mean = if s.elapsed > 0. {
                    s.twist / s.elapsed
                } else {
                    torque
                };
                let air = self.air(center.r_m, s.elapsed)?;
                let flow = center.v_m_s - air.velocity_m_s;
                f.loads(s.elapsed, flow, air.sound_m_s, force, mean)
            })
            .transpose()?;
        let impact_speed = environment.map_or_else(|| w.norm(), |e| e.speed_m_s);
        let landed = ground
            && !failed
            && !wall
            && rollout.is_none()
            && ditching.map_or(
                self.kit.ready && impact_speed <= SPEED_LIMIT && tilt_deg <= TILT_LIMIT_DEG,
                |d| d.settled,
            );
        let moving = rollout.is_some() || ditching.is_some_and(|d| !d.settled && !d.capsized);
        let deck = |(x, z): (f64, f64)| x * x + z * z <= DECK * DECK;
        let on_pad = self
            .site
            .as_ref()
            .map(|site| {
                let below = site.offset(s.body.r_m, self.epoch + s.elapsed);
                below.is_some_and(deck)
            })
            .or_else(|| {
                q.world.filter(|key| key.port).and_then(|_| {
                    environment.map(|e| {
                        !e.water
                            && !e.obstruction
                            && self
                                .world
                                .as_ref()
                                .is_some_and(|world| world.on_landing_pad(e.offset_m))
                    })
                })
            });
        Ok(Output {
            state: State {
                position_m: s.body.r_m.into(),
                velocity_m_s: s.body.v_m_s.into(),
                time_s: q.state.time_s + s.elapsed,
                fuel_kg: s.fuel,
            },
            thermal: s.thermal,
            heat_w: air.heat_w,
            dynamic_pressure_pa: air.dynamic_pressure_pa,
            airspeed_m_s: environment
                .map_or_else(|| w.norm(), |e| Vec3::from(e.relative_air_m_s).norm()),
            vertical_m_s,
            horizontal_m_s: (w - up * vertical_m_s).norm(),
            thrust_n: if self.powered(s)? || moving && s.fuel > 0. {
                self.command
            } else {
                0.
            },
            support_m: q
                .support
                .as_ref()
                .map(|_| self.kit.height(s.body.r_m) - stroke),
            ventral_n: q.support.as_ref().map(|_| self.kit.lift_n).map(|n| {
                if ground && !moving || failed || s.fuel <= 0. {
                    0.
                } else {
                    n
                }
            }),
            failed,
            landed,
            crashed: ground && !failed && !landed && !moving,
            rollout,
            ditching,
            ground_m: ground_m - self.kit.height(s.body.r_m),
            tilt_deg,
            on_pad,
            environment,
            airframe,
        })
    }
}

/// Split incoming heat between sensible heating, radiation, conduction and
/// latent heat. Only the windward covered fraction can consume nose coating.
/// Scale power rates to the exact duration represented by Thermal's integer
/// clock, including fractional microseconds at frame and contact boundaries.
fn advance_heat(
    before: Temperatures,
    dt: f64,
    power: f64,
    coverage: f64,
) -> Result<Temperatures, String> {
    let us = (dt * 1e6).ceil().max(1.) as i64;
    let scale = dt * 1e6 / us as f64;
    let mut nodes = Thermal {
        skin_k: before.skin_k,
        core_k: before.core_k,
        skin_j_k: SKIN_CAPACITY,
        core_j_k: 1_800_000.,
        conductance_w_k: 300. * scale,
        radiating_m2: 14. * scale,
    };
    nodes.advance(us, power * scale, f64::MAX)?;
    let excess = (nodes.skin_k - before.skin_k.max(ABLATE_K)).max(0.) * SKIN_CAPACITY;
    let consumed = (excess * coverage / LATENT).min(before.coating_kg);
    Ok(Temperatures {
        skin_k: nodes.skin_k - consumed * LATENT / SKIN_CAPACITY,
        core_k: nodes.core_k,
        coating_kg: before.coating_kg - consumed,
    })
}

pub(super) fn run(input: &str) -> Result<String, String> {
    if input.len() > 16_384 + airframe::PARTS_LIMIT {
        return Err("oversize descent input".into());
    }
    let mut q: Input = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let axis = Vec3::from(q.nose);
    if !(0.999999..=1.000001).contains(&axis.norm_squared()) {
        return Err("descent nose must be a finite unit vector".into());
    }
    let frame = q
        .airframe
        .take()
        .map(|f| Airframe::new(f, axis))
        .transpose()?;
    let column = atmosphere();
    let pull = Pull::of(q.world.is_some_and(|w| w.globe));
    let air = column.bind(pull.r, pull.turn(), i64::MIN, i64::MAX)?;
    if q.world.is_some() && q.pad.is_some() {
        return Err("choose either the reference range or a seeded world".into());
    }
    q.weather.check(q.world)?;
    let world = q.world.map(WorldKey::resolve).transpose()?;
    let limits = world
        .as_ref()
        .map(|w| w.limits())
        .transpose()?
        .unwrap_or((range::PEAK, 4., 0.));
    if !q.slender_drag.is_none_or(|v| (0.01..=2.).contains(&v)) {
        return Err("slender drag coefficient outside limits".into());
    }
    Descent {
        pivot: q
            .motion
            .map(|ends| Pivot::new(ends, q.step_s))
            .transpose()?,
        pull,
        frame,
        structures: q.structures && q.world.is_some_and(|w| w.port),
        slender: q.slender_drag,
        world,
        weather: q.weather,
        limits,
        air,
        nose: axis.normalize(),
        dry: q.dry_kg,
        command: FULL * q.throttle,
        drive: q.drive,
        kit: support::Kit::read(q.support.as_ref(), axis.normalize())?,
        epoch: q.state.time_s,
        site: q.pad.map(range::Site::new).transpose()?,
    }
    .run(&q)
    .and_then(|out| serde_json::to_string(&out).map_err(|e| e.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;
    const R: f64 = Pull::OLDER.r;
    const SPIN: f64 = Pull::OLDER.spin;
    use gravity_spatial::rotation;
    use serde_json::{Value, json};

    fn request(height: f64, v: [f64; 3], fuel: f64, shield: f64, nose: [f64; 3]) -> Value {
        let axis: [f64; 3] = Vec3::from(nose).normalize().into();
        json!({
            "state":{"position_m":[R+height,0.,0.],"velocity_m_s":v,"time_s":0.,"fuel_kg":fuel},
            "dry_kg":8900.,"shield_kg":shield,"nose":axis,"step_s":0.,"throttle":0.
        })
    }

    fn tick(q: &mut Value, dt: f64, throttle: f64) -> Value {
        q["step_s"] = json!(dt);
        q["throttle"] = json!(throttle);
        let reply: Value = serde_json::from_str(&run(&q.to_string()).unwrap()).unwrap();
        q["state"] = reply["state"].clone();
        q["thermal"] = reply["thermal"].clone();
        reply
    }

    #[test]
    fn offset_hull_rotates_around_the_integrated_center_including_partial_steps() {
        let dt = 0.125;
        let mut free = request(130000., [0., 7500., 2.], 0., 0., [0., 1., 0.]);
        let mut hull = request(130000., [0., 7500., 0.], 0., 0., [0., 1., 0.]);
        free["state"]["position_m"][1] = json!(1.);
        let (s, c) = f64::sin_cos(dt * 2.);
        hull["motion"] = json!([
            {"arm_m":[0.,1.,0.],"drift_m_s":[0.,0.,2.]},
            {"arm_m":[0.,c,s],"drift_m_s":[0.,-2.*s,2.*c]}
        ]);
        // The 50 ms maximum integrator step forces interpolation.
        let a = tick(&mut free, dt, 0.);
        let b = tick(&mut hull, dt, 0.);
        for (k, offset) in [
            ("position_m", Vec3::new(0., c, s)),
            ("velocity_m_s", Vec3::new(0., -2. * s, 2. * c)),
        ] {
            let read = |v: &Value| serde_json::from_value::<Vec3>(v["state"][k].clone()).unwrap();
            assert!((read(&a) - read(&b) - offset).norm() < 1e-7);
        }
        hull["motion"][1]["arm_m"][1] = json!(13.);
        assert!(run(&hull.to_string()).unwrap_err().contains("mass centre"));
    }

    #[test]
    fn first_ground_contact_tracks_the_hull_instead_of_its_offset_center() {
        let mut q = request(0.25, [-10., SPIN * R, 0.], 0., 0., [1., 0., 0.]);
        let p = json!({"arm_m":[0.8,0.,0.],"drift_m_s":[0.,0.,0.]});
        q["motion"] = json!([p, p]);
        let hit = tick(&mut q, 0.1, 0.);
        let time = hit["state"]["time_s"].as_f64().unwrap();
        let at: Vec3 = serde_json::from_value(hit["state"]["position_m"].clone()).unwrap();
        assert!((0.024..0.026).contains(&time));
        assert!((at.norm() - R).abs() < 1e-6);
        assert_eq!(hit["crashed"], true);
    }

    fn level(height: f64, fuel: f64) -> Value {
        let mut q = request(
            height,
            [0., SPIN * (R + height), 0.],
            fuel,
            0.,
            [0., 1., 0.],
        );
        let a = std::f64::consts::FRAC_1_SQRT_2;
        q["support"] = json!({"attitude_xyzw":[a,a,0.,0.],"belly":true,"extension":1.0,"ventral":0.0,"trim_n":[0.,0.,0.]});
        q
    }

    #[test]
    fn a_light_fragment_can_be_read_but_never_flown() {
        let mut q = level(4.1, 0.);
        q["drive"] = json!("kestrel");
        tick(&mut q, 0., 0.);
        q["dry_kg"] = json!(89.);
        assert_eq!(tick(&mut q, 0., 0.)["state"], q["state"]);
        for (field, value) in [
            ("step_s", json!(0.001)),
            ("throttle", json!(0.01)),
            ("dry_kg", json!(0.99)),
            ("drive", json!("standard")),
            ("thermal", Value::Null),
        ] {
            let mut invalid = q.clone();
            invalid[field] = value;
            assert!(run(&invalid.to_string()).unwrap_err().contains("mass"));
        }
    }

    #[test]
    fn supported_contact_uses_the_locked_feet_and_replays_at_rest() {
        let mut q = level(4.27, 500.);
        let down = tick(&mut q, 1., 0.);
        assert_eq!(down["landed"], true);
        assert!(down["tilt_deg"].as_f64().unwrap() < 0.01);
        assert!((down["state"]["position_m"][0].as_f64().unwrap() - R - 4.1).abs() < 0.01);
        assert_eq!(tick(&mut q, 0.25, 1.), down);
        let mut stowed = level(2.72, 500.);
        stowed["support"]["extension"] = json!(0.);
        assert_eq!(tick(&mut stowed, 1., 0.)["crashed"], true);
        let mut moving = level(4.28, 500.);
        moving["support"]["extension"] = json!(0.99);
        assert_eq!(tick(&mut moving, 1., 0.)["crashed"], true);
    }

    #[test]
    fn separate_rated_motors_pay_for_both_flows_and_stop_on_exhaustion() {
        let mut q = level(1100., 500.);
        q["support"]["ventral"] = json!(0.5);
        let both = tick(&mut q, 0.01, 0.25);
        let bill =
            0.01 * (FULL * 0.25 / EXHAUST + support::VENTRAL_N * 0.5 / support::LIFT_EXHAUST);
        assert!((both["state"]["fuel_kg"].as_f64().unwrap() - 500. + bill).abs() < 1e-8);
        assert!(both["horizontal_m_s"].as_f64().unwrap() > 0.048);
        assert!(both["vertical_m_s"].as_f64().unwrap() > 0.02);
        assert_eq!(both["ventral_n"], 130000.);
        assert_eq!(both["thrust_n"], 50000.);
        let mut q = level(1100., bill);
        q["support"]["ventral"] = json!(0.5);
        let dry = tick(&mut q, 0.22, 0.25);
        assert_eq!(dry["state"]["fuel_kg"], 0.);
        assert_eq!(dry["ventral_n"], 0.);
        assert_eq!(dry["thrust_n"], 0.);
        assert!(dry["vertical_m_s"].as_f64().unwrap() < -1.91);
        let mut q = level(1100., 0.);
        q["support"]["trim_n"] = json!([0., 0., 12000.]);
        let gas = tick(&mut q, 0.1, 0.);
        assert!(gas["state"]["velocity_m_s"][2].as_f64().unwrap() > 0.12);
    }

    #[test]
    fn no_unrated_translation_support_or_arbitrary_thrust_axis() {
        for (field, value) in [
            ("ventral", json!(1.2)),
            ("vanes", json!([0.25, 0.25])),
            ("extension", json!(-0.1)),
            ("belly", json!(false)),
            ("attitude_xyzw", json!([0., 0., 0., 1.])),
            ("trim_n", json!([10000., 10000., 8000.])),
        ] {
            let mut q = level(240., 200.);
            q["support"][field] = value;
            assert!(run(&q.to_string()).is_err(), "{field}");
        }
    }

    fn winged(stick: [f64; 3], wings: bool) -> Value {
        let mut q = request(
            2000.,
            [0., SPIN * (R + 2000.) + 90., 0.],
            1000.,
            0.,
            [0., 1., 0.],
        );
        // Nose east (+Y), top away from the ground (+X), right side down +Z.
        let slab = |[x, y, z]: [f64; 3], [a, b, c]: [f64; 3]| {
            let mut points = vec![];
            for (i, j, k) in (0..8).map(|n| (n & 1, n >> 1 & 1, n >> 2)) {
                let side = |v: i32| f64::from(2 * v - 1);
                points.push([x + a * side(i), y + b * side(j), z + c * side(k)]);
            }
            json!(points)
        };
        let mut parts = vec![json!({"points_m":slab([0., 0., 0.], [6., 1., 1.])})];
        for side in [-1., 1.] {
            parts.push(
                json!({"lifting":true,"points_m":slab([-0.4, 0., 3.5 * side], [1.5, 0.1, 2.55])}),
            );
            parts.push(
                json!({"lifting":true,"points_m":slab([-2.42, 0., 3.5 * side], [0.5, 0.08, 2.5]),
                "hinge":{"ends_m":[[-1.9, 0., side], [-1.9, 0., 6. * side]],
                    "travel_rad":[-0.4, 0.4],"rate_rad_s":2.}}),
            );
        }
        let half = std::f64::consts::FRAC_1_SQRT_2;
        q["airframe"] = json!({"attitude_xyzw":[half,half,0.,0.],"omega_rad_s":[0.,0.,0.],
            "stick":stick,"inertia_kg_m2":60000.,"parts":if wings { parts } else { parts[..1].to_vec() },
            "flaps_rad":vec![0.; if wings { 2 } else { 0 }]});
        q
    }

    #[test]
    fn a_slender_hull_keeps_its_speed_and_meets_entry_like_a_capsule() {
        let slow = |v: f64, nose: [f64; 3], slender: bool| {
            let mut q = request(3000., [0., v + SPIN * R, 0.], 0., 0., nose);
            q["world"] = json!({"theme":"meadow","seed":7,"port":false});
            if slender {
                q["slender_drag"] = json!(0.14);
            }
            // Wind makes the airspeed differ from the speed over the ground.
            let mut speed = |dt| tick(&mut q, dt, 0.)["airspeed_m_s"].as_f64().unwrap();
            let before = speed(0.);
            let after = speed(0.05);
            before - after
        };
        let (east, up) = ([0., 1., 0.], [1., 0., 0.]);
        assert!(slow(200., east, true) < 0.25 * slow(200., east, false));
        assert!((slow(200., up, true) / slow(200., up, false) - 1.).abs() < 0.05);
        assert!((slow(3000., east, true) / slow(3000., east, false) - 1.).abs() < 0.01);
        let mut q = request(3000., [0., 600., 0.], 0., 0., east);
        q["slender_drag"] = json!(0.);
        assert!(run(&q.to_string()).is_err());
    }

    #[test]
    fn entry_panel_keeps_the_real_flap_moment_through_the_shock_transition() {
        let fly = |speed: f64, height: f64, panel: bool, stick: f64| {
            let mut q = winged([0., 0., stick], true);
            q["airframe"]["entry_panel"] = json!(panel);
            q["airframe"].as_object_mut().unwrap().remove("flaps_rad");
            let r = R + height;
            q["state"]["position_m"] = json!([r, 0., 0.]);
            q["state"]["velocity_m_s"] = json!([0., SPIN * r + speed, 0.]);
            tick(&mut q, 0., 0.)
        };
        let pitch = |t: &Value| t["airframe"]["air_rad_s2"][2].as_f64().unwrap();
        assert_eq!(fly(150., 3000., true, 1.), fly(150., 3000., false, 1.));
        // The pressure on the neutral craft is the blunt disk. Deflecting
        // the elevons still produces their own equal and opposite moments.
        let rest = fly(1800., 40_000., true, 0.);
        let area = rest["airframe"]["drag_n"].as_f64().unwrap()
            / rest["dynamic_pressure_pa"].as_f64().unwrap();
        assert!((area - 22. * 1.35).abs() < 0.01, "{area}");
        for speed in [450., 700., 899., 900., 901., 1200., 1800., 3000.] {
            let turn = |panel| {
                pitch(&fly(speed, 40_000., panel, 1.)) - pitch(&fly(speed, 40_000., panel, -1.))
            };
            let actual = turn(true);
            assert!(actual > 1e-5 && (actual - turn(false)).abs() < 1e-8);
        }
        let nominal = |t: &Value| t["airframe"]["reach_m3"][2].as_f64().unwrap();
        assert!(nominal(&rest) < nominal(&fly(150., 3000., true, 0.)));
        let thin = pitch(&fly(1800., 80_000., true, 1.));
        assert!(thin > 0. && thin < pitch(&fly(1800., 40_000., true, 1.)));
        assert_eq!(pitch(&fly(1800., 121_000., true, 1.)), 0.);
    }

    #[test]
    fn wings_carry_the_craft_and_flaps_turn_it() {
        let mut bare = winged([0., 0., 1.], false);
        let fall = tick(&mut bare, 0.5, 0.);

        for (axis, name) in [(0, "roll"), (2, "pitch")] {
            for sign in [1., -1.] {
                let mut stick = [0.; 3];
                stick[axis] = sign;
                let mut q = winged(stick, true);
                let out = tick(&mut q, 0.05, 0.);
                let turn = out["airframe"]["air_rad_s2"][axis].as_f64().unwrap();
                assert!(turn * sign > 0.02, "{name} {turn}");
                let flap = out["airframe"]["flaps_rad"][0].as_f64().unwrap();
                assert!(flap.abs() <= 0.1 + 1e-12);
            }
        }
        // Nose 5 degrees up: the wings slow the fall.
        let mut q = winged([0.; 3], true);
        let tilt = Rotation::from_scaled_axis(Vec3::z() * 5_f64.to_radians());
        let base: [f64; 4] =
            serde_json::from_value(q["airframe"]["attitude_xyzw"].clone()).unwrap();
        let turned = rotation(base).unwrap() * tilt;
        q["airframe"]["attitude_xyzw"] = json!(<[f64; 4]>::from(turned.coords));
        q["nose"] = json!(<[f64; 3]>::from(turned * Vec3::x()));
        let out = tick(&mut q, 0.5, 0.);
        let sink = |v: &Value| v["vertical_m_s"].as_f64().unwrap();
        assert!(
            sink(&out) > sink(&fall) + 1.,
            "{} {}",
            sink(&out),
            sink(&fall)
        );
        assert!(out["airframe"]["angle_rad"][0].as_f64().unwrap() > 0.08);

        // One long step and many short ones end in the same place.
        let mut fine = winged([0., 0., 0.9], true);
        let mut coarse = fine.clone();
        for _ in 0..50 {
            let next = tick(&mut fine, 0.001, 0.);
            fine["airframe"]["flaps_rad"] = next["airframe"]["flaps_rad"].clone();
        }
        tick(&mut coarse, 0.05, 0.);
        let speed = |q: &Value| -> [f64; 3] {
            serde_json::from_value(q["state"]["velocity_m_s"].clone()).unwrap()
        };
        let miss = (Vec3::from(speed(&fine)) - Vec3::from(speed(&coarse))).norm();
        assert!(miss < 2e-3, "{miss}");

        let mut bad = q.clone();
        bad["airframe"]["flaps_rad"] = json!([0.]);
        assert!(run(&bad.to_string()).is_err());
        bad["airframe"]["flaps_rad"] = json!([0., 0.5]);
        assert!(run(&bad.to_string()).is_err());
        // Without angles the surfaces start where the stick wants them.
        let f = q["airframe"].as_object_mut().unwrap();
        f.remove("flaps_rad");
        f.insert("stick".into(), json!([0., 0., 1.]));
        let trimmed = tick(&mut q, 0., 0.);
        assert!(trimmed["airframe"]["flaps_rad"][0].as_f64().unwrap().abs() > 0.39);
    }

    #[test]
    fn latent_energy_equals_removed_sensible_heat() {
        let before = Temperatures {
            skin_k: ABLATE_K,
            core_k: 300.,
            coating_kg: 500.,
        };
        let bare = advance_heat(before, 0.01, 1e7, 0.).unwrap();
        let shield = advance_heat(before, 0.01, 1e7, 1.).unwrap();
        let sensible = (bare.skin_k - shield.skin_k) * SKIN_CAPACITY;
        let latent = (bare.coating_kg - shield.coating_kg) * LATENT;
        assert!(latent > 0. && (sensible - latent).abs() < 1e-5);
        assert_eq!(bare.core_k, shield.core_k);
        assert!((shield.skin_k - ABLATE_K).abs() < 1e-10);
    }

    #[test]
    fn crosses_air_boundary_and_resumes_from_exact_thermal_state() {
        let mut q = request(120100., [-200., 7800., 0.], 2000., 500., [0., 1., 0.]);
        assert_eq!(tick(&mut q, 0., 0.)["heat_w"], 0.);
        let inside = tick(&mut q, 1., 0.);
        assert!(inside["heat_w"].as_f64().unwrap() > 0.);
        assert!(inside["dynamic_pressure_pa"].as_f64().unwrap() > 0.);
        let mut restore: Value = serde_json::from_str(&q.to_string()).unwrap();
        assert_eq!(tick(&mut q, 0.25, 0.3), tick(&mut restore, 0.25, 0.3));
    }

    #[test]
    fn hot_entry_survives_with_nose_coating_and_stops_without_it() {
        let v = [-700., 7600., 0.];
        for shield in [0., 500.] {
            let mut q = request(75000., v, 2500., shield, v);
            for _ in 0..4 {
                tick(&mut q, 5., 0.);
            }
            let out = tick(&mut q, 0., 0.);
            if shield == 0. {
                assert_eq!(out["failed"], true);
                assert!(out["state"]["time_s"].as_f64().unwrap() < 20.);
                assert_eq!(tick(&mut q, 1., 1.), out);
            } else {
                assert_eq!(out["failed"], false);
                assert!(out["thermal"]["coating_kg"].as_f64().unwrap() < shield);
                assert_eq!(out["state"]["time_s"], 20.);
            }
        }
    }

    #[test]
    fn rotating_ground_distinguishes_ballistic_and_braked_arrivals() {
        let mut q = request(190., [-18., 464.6, 0.], 1350., 0., [1., 0., 0.]);
        let crash = tick(&mut q.clone(), 5., 0.);
        assert_eq!(crash["crashed"], true);
        assert!(crash["airspeed_m_s"].as_f64().unwrap() > 50.);
        tick(&mut q, 3., 0.);
        tick(&mut q, 4., 1.);
        let landed = tick(&mut q, 5., 0.45);
        assert_eq!(landed["landed"], true);
        assert!(landed["airspeed_m_s"].as_f64().unwrap() < 5.);
        assert!(landed["state"]["velocity_m_s"][1].as_f64().unwrap() > 450.);
        assert_eq!(landed["thrust_n"], 0.);
        assert_eq!(tick(&mut q, 1., 1.), landed);
    }

    /// A craft `height` above the sphere over a point of the range, moving at
    /// `v` east, up and south relative to the ground.
    fn above(east: f64, south: f64, height: f64, v: [f64; 3], nose: [f64; 3]) -> Value {
        let up = (R * R - east * east - south * south).sqrt();
        // At longitude zero on the equator: up +X, east +Y, south -Z.
        let r = Vec3::new(up, east, -south).normalize() * (R + height);
        let ground = (Vec3::z() * SPIN).cross(&r);
        let speed: [f64; 3] = (ground + Vec3::new(v[1], v[0], -v[2])).into();
        let mut q = request(0., speed, 500., 0., nose);
        let r: [f64; 3] = r.into();
        q["state"]["position_m"] = json!(r);
        q["pad"] = json!([1., 0., 0.]);
        q
    }

    #[test]
    fn a_touchdown_needs_the_nose_within_fifteen_degrees() {
        for (degrees, lands) in [
            (0., true),
            (14.9, true),
            (15.1, false),
            (90., false),
            (180., false),
        ] {
            let (sin, cos) = f64::to_radians(degrees).sin_cos();
            for nose in [[cos, sin, 0.], [cos, 0., -sin]] {
                let mut q = above(0., 0., 0.01, [0., -3., 0.], nose);
                let out = tick(&mut q, 1., 0.);
                assert_eq!(out["landed"], lands, "{degrees}");
                assert_eq!(out["crashed"], !lands, "{degrees}");
                assert!((out["tilt_deg"].as_f64().unwrap() - degrees).abs() < 1e-3);
                assert_eq!(tick(&mut q, 1., 1.), out);
            }
        }
    }

    const RANGE: [(f64, f64, f64); 5] = [
        (0., 0., -1.25),
        (15., 600., -1.25),
        (500., 300., 37.042544876976976),
        (-7000., 4000., 548.4280842026483),
        (11000., -11000., 248.10292113370738),
    ];

    #[test]
    fn contact_follows_the_drawn_hills() {
        // Read from the drawn mesh. descent-checks.mjs compares many more.
        for (east, south, height) in RANGE {
            let (drawn, _, _) = range::facet(east, south).unwrap();
            assert!((drawn - height).abs() < 1e-9, "{east} {south}");
        }
        let (east, south, height) = RANGE[2];
        // This slope is too steep for an upright craft. One that leans with
        // the slope can land. East is +Y and south is -Z here.
        let (_, dx, dz) = range::facet(east, south).unwrap();
        let slope = dx.hypot(dz).atan().to_degrees();
        assert!(slope > TILT_LIMIT_DEG + 1.);
        for (nose, lands, tilt) in [([1., 0., 0.], false, slope), ([1., -dx, dz], true, 0.)] {
            let mut q = above(east, south, height + 1., [0., -1., 0.], nose);
            let out = tick(&mut q, 5., 0.);
            assert_eq!(
                (&out["landed"], &out["crashed"]),
                (&json!(lands), &json!(!lands))
            );
            assert_eq!(out["on_pad"], false);
            assert!((out["tilt_deg"].as_f64().unwrap() - tilt).abs() < 0.02);
            let r: [f64; 3] = serde_json::from_value(out["state"]["position_m"].clone()).unwrap();
            assert!((Vec3::from(r).norm() - R - height).abs() < 0.02);
            assert_eq!(tick(&mut q, 5., 1.), out);
        }
        // The same place without a pad is still open air.
        let mut open = above(east, south, height + 1., [0., -1., 0.], [1., 0., 0.]);
        open.as_object_mut().unwrap().remove("pad");
        let out = tick(&mut open, 1., 0.);
        assert_eq!(
            (&out["landed"], &out["crashed"]),
            (&json!(false), &json!(false))
        );
        // A craft cannot start inside a hill.
        let buried = above(east, south, height - 1., [0.; 3], [1., 0., 0.]);
        assert!(
            run(&buried.to_string())
                .unwrap_err()
                .contains("below the ground")
        );
    }

    #[test]
    fn a_touchdown_needs_five_metres_per_second_or_less() {
        for (speed, lands) in [(4.9, true), (5.1, false)] {
            for v in [[0., -speed, 0.], [speed - 0.01, -0.01, 0.]] {
                let mut q = above(0., 0., 1e-5, v, [1., 0., 0.]);
                let out = tick(&mut q, 1., 0.);
                assert!((out["airspeed_m_s"].as_f64().unwrap() - speed).abs() < 0.02);
                assert_eq!(out["landed"], lands, "{v:?}");
                assert_eq!(out["crashed"], !lands, "{v:?}");
            }
        }
    }

    #[test]
    fn one_long_step_cannot_pass_through_a_ridge() {
        // At 900 m/s a 0.05 s solver step covers 45 m, more than any of these
        // ridges is wide. The first is met on its flank. The next three pass
        // up to 3 m under a crest, so a search with wide gaps steps over them.
        // The last three clip less than a metre of rock, between samples.
        for (east, south, height, speed, open) in [
            (-3880., -5400., 300., 900., 0.069),
            (-244.2, -3500., 558.15, 900., 0.018),
            (263.3, -3000., 1025.32, 900., 0.014),
            (-274.4, 6700., 922.69, 300., 0.051),
            (-1061.1, -4200., 1163.48, 900., 0.033),
            (-1091.5, -4100., 1132.36, 300., 0.101),
            (-1261.5, -3800., 1174.23, 900., 0.033),
        ] {
            let mut q = above(east, south, height, [speed, 0., 0.], [0., 1., 0.]);
            let mut short = q.clone();
            let long = tick(&mut q, 90. / speed, 0.);
            // Fly to just before contact. Steps of 0.09 m or less then find it
            // on their own.
            let mut last = tick(&mut short, open, 0.);
            assert_eq!(last["crashed"], false);
            for _ in 0..15 {
                last = tick(&mut short, 1e-4, 0.);
                if last["crashed"] == true {
                    break;
                }
            }
            let place = format!("{east} {south}");
            assert_eq!(long["crashed"], true, "{place}");
            assert_eq!(last["crashed"], true, "{place}");
            let time = |v: &Value| v["state"]["time_s"].as_f64().unwrap();
            assert!((time(&long) - time(&last)).abs() < 1e-6, "{place}");
        }
    }

    #[test]
    fn contact_reaches_the_highest_summit() {
        // The highest vertex of the drawn mesh. A ceiling below it would let a
        // craft sink into the summit.
        let (east, south) = (-1387.520263671875, -3421.826171875);
        let (height, _, _) = range::facet(east, south).unwrap();
        assert!((height - 1260.7717).abs() < 1e-3);
        let mut q = above(east, south, height + 1., [0., -1., 0.], [1., 0., 0.]);
        let out = tick(&mut q, 2., 0.);
        assert!(out["landed"] == true || out["crashed"] == true);
        assert!((out["ground_m"].as_f64().unwrap() - height).abs() < 0.02);
    }

    #[test]
    fn the_pad_turns_with_the_ground_and_its_deck_ends_at_40_m() {
        for (east, inside) in [(0., true), (39.9, true), (-40.1, false)] {
            let mut q = above(east, 0., 0.01, [0., -1., 0.], [1., 0., 0.]);
            let out = tick(&mut q, 1., 0.);
            assert_eq!(
                (&out["landed"], &out["on_pad"]),
                (&json!(true), &json!(inside))
            );
        }
        // An hour later the same inertial place is far from the pad.
        let mut q = above(0., 0., 5000., [0.; 3], [1., 0., 0.]);
        q["state"]["time_s"] = json!(3600.);
        assert_eq!(tick(&mut q, 0., 0.)["on_pad"], false);
        for pad in [[0., 0., 1.], [1., 1., 0.]] {
            q["pad"] = json!(pad);
            assert!(run(&q.to_string()).is_err());
        }
    }

    #[test]
    fn climbs_out_of_the_air_on_short_and_fractional_steps() {
        // The same crossing used to fail at 50 and 60 Hz but work at 20 Hz.
        for dt in [0.02, 1. / 60., 0.05, 0.01, 0.001] {
            let mut q = request(0., [1000., 0., 0.], 2500., 0., [1., 0., 0.]);
            let r = Pull::GLOBE.r + 120_000.;
            q["state"]["position_m"] = json!([r - 500. * dt, 0., 0.]);
            q["world"] = json!({"theme":"dune","seed":2026,"port":false,"globe":true});
            assert!(
                tick(&mut q, 0., 0.)["dynamic_pressure_pa"]
                    .as_f64()
                    .unwrap()
                    > 0.
            );
            let out = tick(&mut q, dt, 0.);
            assert!(out["state"]["position_m"][0].as_f64().unwrap() > r);
            assert_eq!(out["dynamic_pressure_pa"], 0.);
            assert_eq!(out["heat_w"], 0.);
            assert_eq!(out["failed"], false);
        }
    }

    #[test]
    fn enters_the_air_of_the_globe_from_its_orbit() {
        let globe = Pull::GLOBE;
        let r = globe.r + 119_000.;
        let v = [-150., (globe.mu / r).sqrt(), 0.];
        let fly = |dt: f64| {
            let mut q = request(0., v, 2500., 0., v);
            q["state"]["position_m"] = json!([r, 0., 0.]);
            q["world"] = json!({"theme":"dune","seed":2026,"port":false,"globe":true});
            let (mut skin, mut push) = (0f64, 0f64);
            for _ in 0..(600. / dt) as usize {
                let out = tick(&mut q, dt, 0.);
                skin = skin.max(out["thermal"]["skin_k"].as_f64().unwrap());
                push = push.max(out["dynamic_pressure_pa"].as_f64().unwrap());
                assert_eq!(out["failed"], false);
                // Keep the nose in the wind all the way round.
                let now: State = serde_json::from_value(q["state"].clone()).unwrap();
                let turning = globe.turn().cross(&Vec3::from(now.position_m));
                let wind = Vec3::from(now.velocity_m_s) - turning;
                q["nose"] = json!(<[f64; 3]>::from(wind.normalize()));
            }
            let end: State = serde_json::from_value(q["state"].clone()).unwrap();
            (Vec3::from(end.position_m), skin, push)
        };
        let ((a, skin, push), (b, ..)) = (fly(2.), fly(1.));
        println!(
            "{:.0} m up, {skin:.0} K, {push:.0} Pa, {:.4} m",
            a.norm() - globe.r,
            (a - b).norm()
        );
        assert!((a - b).norm() < 1.);
        // An orbit around the globe is slow. The bare hull gets hot, but
        // comes through without a shield.
        assert!(push > 1000. && skin > 500. && skin < SKIN_LIMIT);
    }

    #[test]
    fn lands_on_the_turning_globe() {
        let globe = Pull::GLOBE;
        // A clay pan, which is level.
        let (lat, lon) = (-11.0014f64.to_radians(), -42.2670f64.to_radians());
        let up = Vec3::new(lat.cos() * lon.cos(), lat.cos() * lon.sin(), lat.sin());
        let mut q = request(0., [0.; 3], 500., 0., up.into());
        q["world"] = json!({"theme":"dune","seed":2026,"port":false,"globe":true,
            "place":[-11_001_400, -42_267_000]});
        let mut set = |height: f64| {
            let r = up * (globe.r + height);
            q["state"]["position_m"] = json!(<[f64; 3]>::from(r));
            q["state"]["velocity_m_s"] = json!(<[f64; 3]>::from(globe.turn().cross(&r)));
            tick(&mut q, if height < 3000. { 0.5 } else { 0. }, 0.)
        };
        let ground = set(3400.)["ground_m"].as_f64().unwrap();
        let out = set(ground + 0.2);
        assert_eq!(out["landed"], true);
        let end: State = serde_json::from_value(out["state"].clone()).unwrap();
        let (r, v) = (Vec3::from(end.position_m), Vec3::from(end.velocity_m_s));
        assert!((r.norm() - globe.r - ground).abs() < 0.05);
        // Only the short fall is left of its speed over the ground.
        let over = v - globe.turn().cross(&r);
        let fall = over.dot(&r.normalize());
        let along = (over - r.normalize() * fall).norm();
        assert!(along < 0.01, "{along}");
        assert!((fall + (2. * 9.81 * 0.2f64).sqrt()).abs() < 0.05);
    }
}
