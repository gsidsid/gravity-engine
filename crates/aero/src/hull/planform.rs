//! The wing that stands for a thin part at low speed. Its outline, sweep and
//! thickness come from the shape of the part, and the body that it is mounted
//! on from the parts around it.
use super::{Hinge, Piece, Reading, law};
use gravity_environment::{
    Air,
    wing::{Flap, Wing},
};
use gravity_spatial::{Motion, Rotation, Vec3};
use std::f64::consts::PI;

const STRIPS: usize = 64;

#[derive(Clone, Debug)]
pub(super) struct Panel {
    /// The fixed part alone, without the flaps behind it.
    pub wing: Wing,
    /// Lift of the wing and of the body beside it over that of the wing alone,
    /// while the flow is attached. (1 + body width / span) squared.
    carry: f64,
    /// The same when the wing or its flap turns and the body does not: the
    /// share on the wing and that on the body. NACA Report 1307.
    steer: [f64; 2],
    /// Middle of the body as deep as the wing, where that second share acts.
    body_m: Vec3,
    /// Share of the vortices that roll up over the edges of a short wing.
    vortex: f64,
    chord_m: f64,
    /// Hinged parts behind this wing.
    pub flaps: Vec<Flapped>,
}

/// A flap and the strip of the wing ahead of it.
#[derive(Clone, Debug)]
pub(super) struct Flapped {
    pub part: usize,
    area_m2: f64,
    /// Wing with the outline of the strip, flap included.
    strip: Wing,
    /// From the centre of the strip to that of the lift its flap adds.
    aft_m: Vec3,
    /// Turns the angle about the hinge into the deflection of the wing.
    sign: f64,
}

/// Rear and front edge of a flat outline at a place along the span.
fn edges(outline: &[(f64, f64)], s: f64) -> (f64, f64) {
    let (mut rear, mut front) = (f64::MAX, f64::MIN);
    for a in outline {
        for b in outline {
            if a.1 <= s && s <= b.1 && b.1 > a.1 {
                let x = a.0 + (b.0 - a.0) * (s - a.1) / (b.1 - a.1);
                (rear, front) = (rear.min(x), front.max(x));
            }
        }
    }
    (rear, front)
}
fn outline(points: &[Vec3], forward: Vec3, across: Vec3) -> (Vec<(f64, f64)>, f64, f64) {
    let flat = points.iter().map(|p| (p.dot(&forward), p.dot(&across)));
    let flat: Vec<(f64, f64)> = flat.collect();
    let low = flat.iter().map(|p| p.1).fold(f64::MAX, f64::min);
    let high = flat.iter().map(|p| p.1).fold(f64::MIN, f64::max);
    (flat, low, high)
}

/// Lift of a turned wing on a body that keeps still, over that of the wing
/// alone: the share on the wing and that on the body. `inner` is the body
/// radius over the half span. Slender-body theory, NACA Report 1307.
fn steered(inner: f64) -> [f64; 2] {
    let t = inner.min(0.95);
    if t < 0.01 {
        return [1., 0.];
    }
    let whole = 2. / PI
        * ((1. + t.powi(4)) * (0.5 * (0.5 * (1. / t - t)).atan() + PI / 4.)
            - t * t * (1. / t - t + 2. * t.atan()))
        / (1. - t).powi(2);
    let x = 1. / t;
    let a = ((x * x - 1.) / (x * x + 1.)).asin();
    let q = ((x * x + 1.) / (x * (x - 1.))).powi(2);
    let w = (x + 1.) / (x * (x - 1.));
    let wing = (0.25 * (PI * (x + 1.) / x).powi(2) + PI * q * a - 2. * PI * w + q * a * a
        - 4. * w * a
        + 8. / (x - 1.).powi(2) * ((x * x + 1.) / (2. * x)).ln())
        / (PI * PI);
    [wing, whole - wing]
}

pub(super) fn panel(part: usize, pieces: &[Piece]) -> Result<Panel, String> {
    let solid = &pieces[part].solid;
    let normal = solid.thinnest().ok_or("it has no flat side")?;
    let forward = Vec3::x() - normal * normal.x;
    let forward = forward
        .try_normalize(0.1)
        .ok_or("its flat side faces the nose")?;
    let across = forward.cross(&normal);
    let points = solid.corners();
    let (flat, low, high) = outline(&points, forward, across);
    let span = high - low;
    let chord = |s: f64| edges(&flat, s);
    let (mut area, mut x, mut z) = (0., 0., 0.);
    for i in 0..STRIPS {
        let s = low + span * (i as f64 + 0.5) / STRIPS as f64;
        let (rear, front) = chord(s);
        let part = (front - rear).max(0.) * span / STRIPS as f64;
        area += part;
        x += part * (front - 0.25 * (front - rear));
        z += part * s;
    }
    if !(area > 0. && span > 0.) {
        return Err("it has no area".into());
    }
    let level = points.iter().map(|p| p.dot(&normal)).sum::<f64>() / points.len() as f64;
    let height = |v: Vec3| {
        let (mut a, mut b) = (f64::MAX, f64::MIN);
        for p in &points {
            (a, b) = (a.min(p.dot(&v)), b.max(p.dot(&v)));
        }
        b - a
    };
    // The end that touches another part is the root. That part mirrors the wing.
    let mut width = 0_f64;
    let mut roots = 0;
    let mut middle = 0.;
    for (end, out) in [(low, -1.), (high, 1.)] {
        let (rear, front) = chord(end - out * 0.01 * span);
        let body = (1..8)
            .map(|i| rear + (front - rear) * i as f64 / 8.)
            .flat_map(|c| {
                [0.002, 0.02]
                    .map(|gap| forward * c + across * (end + out * gap * span) + normal * level)
            })
            .find_map(|p| (0..pieces.len()).find(|&i| i != part && pieces[i].solid.contains(p)));
        if let Some(i) = body {
            roots += 1;
            width = width.max(pieces[i].solid.width(across));
            middle = end + out * 0.5 * width;
        }
    }
    let mirror = f64::from(1 << roots);
    let aspect_ratio = (mirror * span * span / area).clamp(0.1, 50.);
    let thickness = height(normal) * span / area;
    // Short swept wings keep their flow to a much larger angle.
    let stall_rad = 0.26 + 0.2 * ((5. - aspect_ratio) / 3.5).clamp(0., 1.);
    let wing = Wing {
        offset_m: forward * (x / area) + across * (z / area) + normal * level,
        normal,
        forward,
        area_m2: area,
        aspect_ratio,
        camber: 0.,
        stall_rad,
        drag: 0.0056 * (1. + 2. * thickness.min(1.)),
        flap: None,
    };
    wing.validate()?;
    let total = width + 2. * span;
    let carry = if roots == 1 {
        (1. + width / total).powi(2)
    } else {
        1.
    };
    let steer = if roots == 1 {
        steered(width / total)
    } else {
        [1., 0.]
    };
    Ok(Panel {
        wing,
        carry,
        steer,
        body_m: wing.offset_m + across * (middle - z / area),
        vortex: law::fade(2. - aspect_ratio),
        chord_m: area / span,
        flaps: vec![],
    })
}

/// Give each hinged lifting part to the wing ahead of it. The strip of that
/// wing ahead of the part works with it as a wing with a flap, by thin aerofoil
/// theory. Lift then comes from the whole strip, not only from the flap.
pub(super) fn join(pieces: &mut [Piece]) -> Result<(), String> {
    for i in 0..pieces.len() {
        let (Some(rear), Some(hinge)) = (pieces[i].lift.clone(), pieces[i].hinge) else {
            continue;
        };
        let w = rear.wing;
        let lead = w.offset_m + w.forward * (0.25 * rear.chord_m);
        let ahead = [0.02, 0.1].map(|x| lead + w.forward * (x * rear.chord_m + 0.002));
        let host = (0..pieces.len()).find(|&j| {
            let p = &pieces[j];
            p.lift.is_some() && p.hinge.is_none() && ahead.iter().any(|&a| p.solid.contains(a))
        });
        let Some(host) = host else { continue };
        let (fixed, turned) = (pieces[host].solid.corners(), pieces[i].solid.corners());
        let Some(front) = &mut pieces[host].lift else {
            continue;
        };
        let (forward, normal) = (front.wing.forward, front.wing.normal);
        let across = forward.cross(&normal);
        let limit = hinge.travel_rad[0].abs().max(hinge.travel_rad[1]);
        let along = hinge.axis.dot(&w.forward.cross(&w.normal));
        // Area of the strip and of the flap, and middle of the strip.
        let (fixed, _, _) = outline(&fixed, forward, across);
        let (turned, low, high) = outline(&turned, forward, across);
        let (mut area, mut flap, mut x, mut z) = (0., 0., 0., 0.);
        for k in 0..STRIPS {
            let s = low + (high - low) * (k as f64 + 0.5) / STRIPS as f64;
            let (back, hinge) = edges(&turned, s);
            let lead = edges(&fixed, s).1.max(hinge);
            let step = (high - low) / STRIPS as f64;
            area += (lead - back) * step;
            flap += (hinge - back) * step;
            x += (lead - back) * step * (lead - 0.25 * (lead - back));
            z += (lead - back) * step * s;
        }
        if along.abs() < 0.7 || limit > 1.2 || !(flap > 0. && flap < 0.95 * area) {
            return Err(format!(
                "part {} needs a wing ahead of it, a hinge along its span and at most 1.2 rad of travel",
                pieces[i].id
            ));
        }
        // Angle of the hinge line on the circle of thin aerofoil theory.
        let turn = (2. * flap / area - 1.).acos();
        let effectiveness = 1. - (turn - turn.sin()) / PI;
        let shift = 0.5 * turn.sin() * (1. - turn.cos()) / (2. * PI * effectiveness);
        let strip = Wing {
            offset_m: forward * (x / area)
                + across * (z / area)
                + normal * front.wing.offset_m.dot(&normal),
            area_m2: area,
            flap: Some(Flap {
                effectiveness,
                limit_rad: limit,
                rate_rad_s: hinge.rate_rad_s,
                mix: None,
            }),
            ..front.wing
        };
        strip.validate()?;
        front.flaps.push(Flapped {
            part: i,
            area_m2: w.area_m2,
            strip,
            aft_m: -forward * (shift * area / (high - low)),
            // Positive deflection of a wing lifts along its normal.
            sign: along.signum() * normal.dot(&w.normal).signum(),
        });
        pieces[i].lift = None;
    }
    Ok(())
}

/// Force on a wing in its own axes, the lift angle and the separated share.
struct Pull {
    force_n: Vec3,
    stall: f64,
    mach: f64,
    pressure_pa: f64,
}

impl Panel {
    /// The wing with the flaps that are still there, at rest.
    pub fn whole(&self, there: impl Fn(usize) -> bool) -> Wing {
        let flaps = self.flaps.iter().filter(|f| there(f.part));
        let area_m2 = self.wing.area_m2 + flaps.map(|f| f.area_m2).sum::<f64>();
        let more = area_m2 / self.wing.area_m2;
        Wing {
            // The aerodynamic centre stays a quarter behind the front edge.
            offset_m: self.wing.offset_m - self.wing.forward * (0.25 * self.chord_m * (more - 1.)),
            area_m2,
            aspect_ratio: (self.wing.aspect_ratio / more).clamp(0.1, 50.),
            ..self.wing
        }
    }

    /// Area times the largest force coefficient at any angle and Mach number.
    pub fn most_m2(&self, hinged: bool) -> f64 {
        let most = |wing: &Wing| {
            let mut most = 0_f64;
            let limit = wing.flap.map_or(0., |f| f.limit_rad);
            for i in 0..=100 {
                let mach = i as f64 * 0.03;
                let wing = attached(wing, mach);
                for j in 0..=360 {
                    let angle = (j as f64 * 0.5).to_radians();
                    for flap in [-limit, 0., limit] {
                        let (lift, drag, _) = wing.coefficients(angle, flap, mach);
                        most = most.max(lift.hypot(drag));
                    }
                }
            }
            // The margin covers what lies between the angles tried.
            1.05 * most
        };
        let rest = most(&self.wing).max(most(&self.whole(|_| true)));
        let area = self.whole(|_| true).area_m2;
        let steer = self.steer[0] + self.steer[1];
        let vortex = PI * self.vortex;
        let turned = if hinged {
            2. * steer * (rest + vortex)
        } else {
            0.
        };
        let flaps = self.flaps.iter();
        let flaps: f64 = flaps
            .map(|f| 2. * steer * most(&f.strip) * f.strip.area_m2)
            .sum();
        (rest * self.carry + vortex * self.carry + turned) * area + flaps
    }

    fn pull(
        &self,
        wing: &Wing,
        air: &Air,
        v: Vec3,
        flap: f64,
        vortex: f64,
    ) -> Result<Pull, String> {
        let motion = Motion {
            position_m: Vec3::zeros().into(),
            velocity_m_s: v,
            frame: 1,
            at_us: 0,
        };
        let still = Air {
            velocity_m_s: Vec3::zeros(),
            until_us: 0,
            ..*air
        };
        let wing = attached(wing, v.norm() / air.sound_m_s);
        let lift = wing.sample_air(still, &motion, Rotation::identity(), Vec3::zeros(), flap)?;
        // Vortex lift by the suction analogy of Polhamus, square to the wing.
        let sine = lift.angle_rad.sin();
        let pressure_pa = lift.exchange.dynamic_pressure_pa;
        let rolled = PI * vortex * (1. - lift.stall) * sine * sine.abs();
        let force = lift.exchange.load.force_n;
        Ok(Pull {
            force_n: force + wing.normal * (rolled * pressure_pa * wing.area_m2),
            stall: lift.stall,
            mach: lift.mach,
            pressure_pa,
        })
    }

    /// Load about `center` for a velocity of the wing through the air, in design
    /// axes. `turn` is the hinge and angle of a wing that turns as a whole.
    /// `flap` gives the angle of a flap, or nothing once it broke off.
    pub fn read(
        &self,
        air: &Air,
        velocity: Vec3,
        turn: Option<(Hinge, f64)>,
        flap: impl Fn(usize) -> Option<f64>,
        center: Vec3,
    ) -> Result<Reading, String> {
        let wing = self.whole(|part| flap(part).is_some());
        let rest = self.pull(&wing, air, velocity, 0., self.vortex)?;
        let mut out = Reading {
            mach: rest.mach,
            dynamic_pressure_pa: rest.pressure_pa,
            ..Default::default()
        };
        let mut add = |force: Vec3, at: Vec3| {
            out.load.force_n += force;
            out.load.torque_nm += (at - center).cross(&force);
        };
        // The body carries lift only. Drag along the chord stays that of the wing.
        let up = wing.normal * rest.force_n.dot(&wing.normal);
        let carried = (self.carry - 1.) * (1. - rest.stall);
        add(rest.force_n + up * carried, wing.offset_m);
        // What a turned surface adds acts on it and, in part, on the body.
        let [own, body] = self.steer;
        let across = wing.forward.cross(&wing.normal);
        let mut steer = |more: Vec3, stall: f64, at: Vec3, aft: Vec3| {
            add(more * (1. + (own - 1.) * (1. - stall)), at + aft);
            let up = wing.normal * more.dot(&wing.normal);
            let beside = at + across * (self.body_m - at).dot(&across);
            add(up * (body * (1. - stall)), beside + aft);
        };
        if let Some((hinge, angle)) = turn.filter(|t| t.1 != 0.) {
            let q = hinge.rotation(angle);
            let v = q.inverse_transform_vector(&velocity);
            let now = self.pull(&wing, air, v, 0., self.vortex)?;
            let at = hinge.moved(wing.offset_m, angle);
            steer(q * now.force_n - rest.force_n, now.stall, at, Vec3::zeros());
        }
        for f in &self.flaps {
            let Some(angle) = flap(f.part).filter(|a| *a != 0.) else {
                continue;
            };
            let level = self.pull(&f.strip, air, velocity, 0., 0.)?;
            let now = self.pull(&f.strip, air, velocity, f.sign * angle, 0.)?;
            let more = now.force_n - level.force_n;
            steer(more, now.stall, f.strip.offset_m, f.aft_m);
        }
        Ok(out)
    }
}

/// Faster than sound the flow stays attached to a larger angle, so a flap
/// still answers there.
fn attached(wing: &Wing, mach: f64) -> Wing {
    Wing {
        stall_rad: wing.stall_rad + 0.35 * law::fade((mach - 1.) / 0.5),
        ..*wing
    }
}
