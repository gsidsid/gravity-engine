//! The wing that stands for a thin part at low speed. Its outline, sweep and
//! thickness come from the shape of the part, and the body that it is mounted
//! on from the parts around it.
use super::{Piece, Reading, law};
use gravity_environment::{
    Air,
    wing::{Flap, Wing},
};
use gravity_spatial::{Motion, Rotation, Vec3};
use std::f64::consts::PI;

const STRIPS: usize = 64;

#[derive(Clone, Debug)]
pub(super) struct Panel {
    pub wing: Wing,
    /// Lift of the wing and of the body beside it over that of the wing alone,
    /// while the flow is attached. (1 + body width / span) squared.
    carry: f64,
    /// Share of the vortices that roll up over the edges of a short wing.
    vortex: f64,
    /// Hinged part behind this wing that works as its flap.
    pub flap: Option<usize>,
    /// From the centre of the wing to that of the lift its flap adds.
    pub aft_m: Vec3,
    chord_m: f64,
    /// Turns the angle about the hinge into the deflection of the wing.
    sign: f64,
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
    let flat: Vec<(f64, f64)> = points
        .iter()
        .map(|p| (p.dot(&forward), p.dot(&across)))
        .collect();
    let (mut low, mut high) = (f64::MAX, f64::MIN);
    for p in &flat {
        (low, high) = (low.min(p.1), high.max(p.1));
    }
    let span = high - low;
    // Front and rear edge at a place along the span.
    let chord = |s: f64| {
        let (mut rear, mut front) = (f64::MAX, f64::MIN);
        for a in &flat {
            for b in &flat {
                if a.1 <= s && s <= b.1 && b.1 > a.1 {
                    let x = a.0 + (b.0 - a.0) * (s - a.1) / (b.1 - a.1);
                    (rear, front) = (rear.min(x), front.max(x));
                }
            }
        }
        (rear, front)
    };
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
    Ok(Panel {
        wing,
        carry,
        vortex: law::fade(2. - aspect_ratio),
        flap: None,
        aft_m: Vec3::zeros(),
        chord_m: area / span,
        sign: 1.,
    })
}

/// Give each hinged lifting part to the wing ahead of it. The strip of that
/// wing and the part behind it become one wing with a flap, by thin aerofoil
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
        let limit = hinge.travel_rad[0].abs().max(hinge.travel_rad[1]);
        let Some(front) = &mut pieces[host].lift else {
            continue;
        };
        let along = hinge.axis.dot(&w.forward.cross(&w.normal));
        if front.flap.is_some() || along.abs() < 0.7 || limit > 1.2 {
            return Err(format!(
                "part {} needs a wing of its own ahead of it, a hinge along its span and at most 1.2 rad of travel",
                pieces[i].id
            ));
        }
        let part = w.area_m2 / (w.area_m2 + front.wing.area_m2);
        // Angle of the hinge line on the circle of thin aerofoil theory.
        let turn = (2. * part - 1.).acos();
        let effectiveness = 1. - (turn - turn.sin()) / PI;
        let shift = 0.5 * turn.sin() * (1. - turn.cos()) / (2. * PI * effectiveness);
        let area_m2 = w.area_m2 + front.wing.area_m2;
        let aspect_ratio = front.wing.aspect_ratio * front.wing.area_m2 / area_m2;
        let chord_m = area_m2 / (front.wing.area_m2 / front.chord_m);
        // Aerodynamic centre of the longer chord: a quarter from its front.
        let back = 0.25 * (chord_m - front.chord_m);
        front.wing = Wing {
            offset_m: front.wing.offset_m - front.wing.forward * back,
            area_m2,
            aspect_ratio: aspect_ratio.clamp(0.1, 50.),
            flap: Some(Flap {
                effectiveness,
                limit_rad: limit,
                rate_rad_s: hinge.rate_rad_s,
                mix: None,
            }),
            ..front.wing
        };
        // Positive deflection of a wing lifts along its normal.
        front.sign = along.signum() * front.wing.normal.dot(&w.normal).signum();
        front.aft_m = -front.wing.forward * (shift * chord_m);
        front.chord_m = chord_m;
        front.flap = Some(i);
        front.wing.validate()?;
        pieces[i].lift = None;
    }
    Ok(())
}

impl Panel {
    /// The wing at a Mach number. Faster than sound the flow stays attached to
    /// a larger angle, so a flap still answers there.
    fn wing_at(&self, mach: f64) -> Wing {
        Wing {
            stall_rad: self.wing.stall_rad + 0.35 * law::fade((mach - 1.) / 0.5),
            ..self.wing
        }
    }
    /// Area times the largest force coefficient at any angle and Mach number.
    pub fn most_m2(&self) -> f64 {
        let mut most = 0_f64;
        for i in 0..=100 {
            let mach = i as f64 * 0.03;
            let wing = self.wing_at(mach);
            for j in 0..=360 {
                let limit = self.wing.flap.map_or(0., |f| f.limit_rad);
                for flap in [-limit, 0., limit] {
                    let angle = (j as f64 * 0.5).to_radians();
                    let (lift, drag, _) = wing.coefficients(angle, flap, mach);
                    most = most.max(lift.hypot(drag));
                }
            }
        }
        // The margin covers what lies between the angles tried.
        (1.05 * most * self.carry + PI * self.vortex) * self.wing.area_m2
    }

    /// Load for a velocity of the wing itself through the air, in its axes,
    /// and the part of the force that its flap adds.
    pub fn read(
        &self,
        air: &Air,
        velocity: Vec3,
        flap: f64,
        share: f64,
    ) -> Result<(Reading, Vec3), String> {
        let motion = Motion {
            position_m: Vec3::zeros().into(),
            velocity_m_s: velocity,
            frame: 1,
            at_us: 0,
        };
        let still = Air {
            velocity_m_s: Vec3::zeros(),
            until_us: 0,
            ..*air
        };
        let wing = self.wing_at(velocity.norm() / air.sound_m_s);
        let force = |deflection: f64| -> Result<_, String> {
            let turn = Rotation::identity();
            let lift = wing.sample_air(still, &motion, turn, Vec3::zeros(), deflection)?;
            let force = lift.exchange.load.force_n;
            // Vortex lift by the suction analogy of Polhamus, square to the wing.
            let sine = lift.angle_rad.sin();
            let pressure = lift.exchange.dynamic_pressure_pa * self.wing.area_m2;
            let rolled = PI * self.vortex * (1. - lift.stall) * sine * sine.abs();
            let force = force + self.wing.normal * (rolled * pressure);
            // The body carries lift only. Drag along the chord stays that of the wing.
            let up = self.wing.normal * force.dot(&self.wing.normal);
            Ok((
                lift,
                (force + up * ((self.carry - 1.) * (1. - lift.stall))) * share,
            ))
        };
        let (lift, total) = force(self.sign * flap)?;
        let added = if flap == 0. {
            Vec3::zeros()
        } else {
            total - force(0.)?.1
        };
        let mut out = Reading {
            mach: lift.mach,
            dynamic_pressure_pa: lift.exchange.dynamic_pressure_pa,
            ..Default::default()
        };
        out.load.force_n = total;
        Ok((out, added))
    }
}
