//! Rolling contact for the Kestrel on the surveyed strips. All speeds are
//! relative to the rotating pavement. Keep the impulse of a hard touchdown
//! separate from longitudinal speed for the hardware damage model.
use super::{Descent, Deserialize, Drive, Input, Rotation, Serialize, Snapshot, Vec3};
use crate::planet::{Ground, Theme, World};
use std::sync::LazyLock;

// Metres in the same east/south survey as paving.ts, copper/paving.ts
// and arcticIce.ts. Threshold marks end the landing distance. The sealed
// stopway beyond them can slow an overrun but cannot start a landing.
#[derive(Deserialize)]
struct Strip {
    edge: f64,
    threshold: f64,
    shoulder: f64,
    overrun: f64,
}
#[derive(Deserialize)]
struct Strips {
    alpine: Strip,
    ice: Strip,
    badlands: Strip,
}
fn strip(theme: Theme) -> &'static Strip {
    static DATA: LazyLock<Strips> = LazyLock::new(|| {
        serde_json::from_str(include_str!(
            "../../../web/src/sandbox/simulation/runways.json"
        ))
        .expect("checked runway surveys")
    });
    match theme {
        Theme::Ice => &DATA.ice,
        Theme::Badlands => &DATA.badlands,
        _ => &DATA.alpine,
    }
}
const G: f64 = 9.81;
const STROKE: f64 = 0.24;
// The four oleos share normal energy over 24 cm. At 11 m/s even
// spreading the whole impulse across that stroke would average 26 g.
const LIMIT: f64 = 11.;

#[derive(Clone, Copy, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Command {
    pub brake: bool,
    pub prior: Option<Contact>,
    pub mounts: Option<[f64; 4]>,
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Contact {
    pub speed_m_s: f64,
    pub side_m_s: f64,
    pub sink_m_s: f64,
    #[serde(default)]
    pub skid_m_s: f64,
    #[serde(default = "healthy")]
    pub grip: f64,
    pub braking: bool,
    pub remaining_m: f64,
    pub load: f64,
    pub stroke_m: f64,
    pub stroke_m_s: f64,
}

fn healthy() -> f64 {
    1.
}

impl Contact {
    fn valid(self) -> bool {
        (-5. ..=200.).contains(&self.speed_m_s)
            && self.side_m_s.abs() <= 12.
            && self.sink_m_s >= 0.
            && self.skid_m_s >= 0.
            && self.sink_m_s.hypot(self.skid_m_s) <= LIMIT
            && (0. ..=1.).contains(&self.grip)
            && (0. ..=3000.).contains(&self.remaining_m)
            && (0. ..=6.).contains(&self.load)
            && (0. ..=STROKE).contains(&self.stroke_m)
            && self.stroke_m_s.abs() <= LIMIT
    }
}

struct Axes {
    up: Vec3,
    forward: Vec3,
    right: Vec3,
}

impl Axes {
    fn new(nose: Vec3, position: Vec3) -> Self {
        let up = position.normalize();
        let right = nose.cross(&up).normalize();
        let forward = up.cross(&right);
        Self { up, forward, right }
    }
}

impl Strip {
    fn painted(&self, [x, z]: [f64; 2]) -> bool {
        // 4.55 m rear strut spacing from the centre and 0.38 m to
        // the outer tread. The ship's centre alone is insufficient.
        x.abs() + 4.93 <= self.edge && z.abs() <= self.threshold
    }

    fn paved(&self, ground: &Ground, speed: f64) -> bool {
        let [x, z] = ground.offset;
        !ground.water
            && !ground.obstruction
            && (ground.height - 180.).abs() < 0.15
            && z.abs() <= self.overrun
            && (x.abs() <= self.shoulder || speed < 12. && x.abs() <= 120.)
    }
}

impl Contact {
    // The drawn, unloaded linkage is already at its static length on
    // the apron. Model the extra compression above that preload with
    // the exact critically damped response to this piece's normal load.
    fn spring(&mut self, acceleration: f64, dt: f64) {
        let frequency = 13.;
        // Worn mounts provide less preload. The intact trucks take
        // the load, leaving less spare travel on the damaged side.
        let rest = (acceleration - G * self.grip).max(0.) / (frequency * frequency);
        let d = self.stroke_m - rest;
        let v = self.stroke_m_s + frequency * d;
        let decay = (-frequency * dt).exp();
        self.stroke_m = (rest + (d + v * dt) * decay).clamp(0., STROKE);
        self.stroke_m_s = ((self.stroke_m_s - frequency * v * dt) * decay).clamp(-LIMIT, LIMIT);
        if self.stroke_m == STROKE && self.stroke_m_s > 0. {
            self.stroke_m_s = 0.;
        }
    }

    // One friction circle shared by the steerable trucks and the brake
    // packs. Bound each impulse by the slip so a stopped wheel cannot
    // reverse the aircraft. Resistance is proportional to wheel load.
    fn tyres(&self, normal: f64, grip: f64, shoulder: bool) -> (f64, f64) {
        // A failed truck can drag on the pavement but no longer steers
        // or adds brake torque. The surviving trucks retain their brakes.
        let scrape = normal * 0.13 * (1. - self.grip);
        let brakes = normal * grip * self.grip;
        let traction = brakes + scrape;
        let lateral = (-self.side_m_s).clamp(-traction, traction);
        let remaining = (traction * traction - lateral * lateral).max(0.).sqrt();
        let speed = self.speed_m_s.abs();
        let rolling = normal * self.grip * if shoulder { 0.079 } else { 0.016 } + scrape;
        let brake = if self.braking {
            brakes * (0.5 + 0.34 * (speed / 8.).min(1.))
        } else {
            0.
        };
        let longitudinal = -self.speed_m_s.signum() * speed.min(remaining).min(rolling + brake);
        (longitudinal, lateral)
    }
}

impl Descent<'_> {
    fn on_strip(&self, world: &World, s: Snapshot) -> Result<Ground, String> {
        world.support_for(
            s.body.r_m,
            self.epoch + s.elapsed,
            self.kit.height(-s.body.r_m),
        )
    }

    pub(super) fn rollout(&self, q: &Input, s: &mut Snapshot) -> Result<Option<Contact>, String> {
        let (Some(cmd), Some(world), Some(key)) = (q.wheels, &self.world, q.world) else {
            return Ok(None);
        };
        let mounts = cmd.mounts.unwrap_or([1.; 4]);
        if cmd.prior.is_some_and(|v| !v.valid()) || mounts.iter().any(|v| !(0. ..=1.).contains(v)) {
            return Err("invalid wheel contact".into());
        }
        if !key.port || !matches!(q.drive, Drive::Kestrel) || !self.kit.ready || q.support.is_none()
        {
            return Ok(None);
        }
        let prior = cmd.prior.filter(|_| s.elapsed == 0.);
        let capacity = mounts.iter().sum::<f64>() * 0.25;
        let runway = strip(key.theme);
        let surface = self.on_strip(world, *s)?;
        let position = s.body.r_m;
        let up = position.normalize();
        let relative = self.relative(s.body);
        let pitch = self.nose.dot(&up);
        let sink = -relative.dot(&up);
        // When rotating the nose up, the aft bogies can still touch a
        // few millimetres into the climb. The mass centre is *rising*.
        // The trucks remain the lowest support up to the tail-strike
        // angle (~25 degrees). Keep a margin below it even on takeoff.
        let rotating = sink < 0. && pitch > 0. && relative.dot(&self.nose) > 20.;
        if !runway.paved(&surface, relative.norm())
            || !(-0.07..=if rotating { 0.36 } else { 0.25 }).contains(&pitch)
            || self.kit.normal.dot(&up) < if rotating { 0.925 } else { 0.96 }
            || self.nose.cross(&self.kit.normal).dot(&up).abs() > 0.135
        {
            return Ok(None);
        }
        let axes = Axes::new(self.nose, position);
        let speed = relative.dot(&axes.forward);
        let side = relative.dot(&axes.right);
        let south = Rotation::from_scaled_axis(self.pull.turn() * (self.epoch + s.elapsed))
            * world.on_planet(-Vec3::z());
        let direction = axes.forward.dot(&south);
        let height = self.pull.r + surface.height + self.kit.height(position);
        let gap = position.norm() - height + prior.map_or(0., |p| p.stroke_m);
        // Continuing a turn can change the support height by centimetres.
        // Never trust a previous reading to pull an airborne craft down.
        if gap.abs()
            > if prior.is_some() || rotating {
                0.11
            } else {
                0.025
            }
        {
            return Ok(None);
        }
        // Slip inside the ordinary tracking envelope dissipates in the
        // tyres. Deliver only excess side energy to the airframe mounts.
        let track = (2.4 + 0.03 * speed).min(6.);
        let skid = (side * side - track * track).max(0.).sqrt();
        if prior.is_none() {
            let restart = s.elapsed == 0.
                && relative.norm() < 0.25
                && !cmd.brake
                && self.command > 0.
                && s.fuel > 0.;
            if !runway.painted(surface.offset)
                || direction.abs() < 0.98
                || sink.max(0.).hypot(skid) > LIMIT
                || sink < if rotating { -5. } else { -0.2 }
                || (!restart && !(2. ..=170.).contains(&speed))
                || side.abs() > 11.5
            {
                return Ok(None);
            }
        } else if !(-5. ..=200.).contains(&speed) || side.abs() > 12. || sink.abs() > LIMIT {
            return Ok(None);
        }
        let remaining =
            |z: f64| (runway.threshold - z * direction.signum()).clamp(0., 2. * runway.threshold);
        let mut contact = prior.unwrap_or(Contact {
            speed_m_s: speed,
            side_m_s: side,
            sink_m_s: sink.max(0.),
            skid_m_s: skid,
            grip: capacity,
            braking: cmd.brake,
            load: if rotating { 0. } else { 1. },
            remaining_m: remaining(surface.offset[1]),
            stroke_m: if rotating { (-gap).max(0.) } else { 0. },
            stroke_m_s: sink.max(0.),
        });
        if s.elapsed >= q.step_s {
            return Ok(Some(contact));
        }
        if prior.is_some() {
            contact.sink_m_s = 0.;
            contact.skid_m_s = 0.;
        }
        contact.grip = capacity;
        contact.braking = cmd.brake;
        s.body.r_m = up * (height - contact.stroke_m);
        let (_, weather) = q.weather.observe(
            world,
            position,
            ((self.epoch + s.elapsed) * 1e6).round() as i64,
        )?;
        let wet = (weather.rain_mm_h / 8.).min(1.);
        let snow = (weather.snow_mm_h / 3.).min(1.);
        let grip = (0.78 - 0.30 * wet - 0.42 * snow).max(0.26);
        // Reuse exactly the free-flight integrator, heating and fuel meter.
        // The impulse missing from its trial is the pavement's reaction.
        // At most five seconds, plus one split at tank exhaustion and a
        // final fractional piece. The same bound applies to tiny feeds.
        for _ in 0..252 {
            if s.elapsed >= q.step_s {
                return Ok(Some(contact));
            }
            let lit = s.fuel > 0.;
            let mut dt = (q.step_s - s.elapsed).min(0.02);
            let flow = self.flow(lit);
            if flow > 0. {
                dt = dt.min(s.fuel / flow);
            }
            let start = self.relative(s.body).dot(&s.body.r_m.normalize());
            let mut next = self.trial_powered(*s, dt, lit)?;
            let end = self.on_strip(world, next)?;
            let axes = Axes::new(self.nose, next.body.r_m);
            let velocity = self.relative(next.body);
            let vertical = velocity.dot(&axes.up);
            let supported = self.pull.r + end.height + self.kit.height(next.body.r_m);
            if next.failed()
                || !runway.paved(&end, velocity.norm())
                || (vertical > 0. && next.body.r_m.norm() > supported + super::SURFACE_EPS)
            {
                *s = next;
                return Ok(None);
            }
            contact.spring((start - vertical) / dt, dt);
            let normal = (-vertical - contact.stroke_m_s).max(0.);
            contact.load = (normal / (dt * G)).min(6.);
            contact.speed_m_s = velocity.dot(&axes.forward);
            contact.side_m_s = velocity.dot(&axes.right);
            contact.remaining_m = remaining(end.offset[1]);
            if !contact.valid() {
                *s = next;
                return Ok(None);
            }
            let (along, across) = contact.tyres(normal, grip, !runway.painted(end.offset));
            let loss = axes.forward * along + axes.right * across;
            contact.speed_m_s += along;
            contact.side_m_s += across;
            // Correct the trial's position by half of the accepted impulse.
            next.body.r_m =
                (next.body.r_m + loss * (dt * 0.5)).normalize() * (supported - contact.stroke_m);
            next.body.v_m_s += loss + axes.up * normal;
            *s = next;
            if contact.speed_m_s.hypot(contact.side_m_s) < 0.12
                && contact.stroke_m_s.abs() < 0.12
                && (!lit || self.command + self.kit.lift_n == 0.)
            {
                s.body.v_m_s = self.pull.turn().cross(&s.body.r_m);
                return Ok(None);
            }
        }
        Err("wheel contact step budget exceeded".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{descent::run, pull::Pull};
    use serde_json::{Value, json};

    fn approach(groundspeed: f64, sink: f64, side: f64) -> Value {
        // North along the centreline at the equator. ECI velocity includes
        // the entire rotation of the older planet, even when parked.
        let pull = Pull::OLDER;
        let radius = pull.r + 184.1;
        json!({
            "drive":"kestrel", "world":{"theme":"alpine","seed":7,"port":true},
            "state":{"position_m":[radius,0.,0.],
                "velocity_m_s":[-sink,pull.spin*radius+side,groundspeed],
                "fuel_kg":1100.,"time_s":0.},
            "dry_kg":8900., "shield_kg":0., "throttle":0., "nose":[0.,0.,1.],
            "step_s":0.02, "wheels":{"brake":true},
            "support":{"attitude_xyzw":[-0.5,-0.5,-0.5,0.5],"belly":true,
                "extension":1.,"ventral":0.,"trim_n":[0.,0.,0.]}
        })
    }

    fn tick(q: &mut Value, dt: f64) -> Value {
        q["step_s"] = json!(dt);
        let out: Value = serde_json::from_str(&run(&q.to_string()).unwrap()).unwrap();
        q["state"] = out["state"].clone();
        q["thermal"] = out["thermal"].clone();
        q["wheels"]["prior"] = out["rollout"].clone();
        out
    }

    #[test]
    fn runway_edges_and_friction_are_finite_and_symmetric() {
        for theme in [Theme::Alpine, Theme::Ice, Theme::Badlands] {
            let r = strip(theme);
            for sign in [-1., 1.] {
                assert!(r.painted([sign * (r.edge - 5.), sign * r.threshold]));
                assert!(!r.painted([sign * (r.edge - 4.), 0.]));
                assert!(!r.painted([0., sign * (r.threshold + 0.1)]));
            }
        }
        let mut c = Contact {
            speed_m_s: 82.,
            side_m_s: 0.,
            sink_m_s: 2.,
            skid_m_s: 0.,
            grip: 1.,
            braking: true,
            remaining_m: 1510.,
            load: 1.,
            stroke_m: 0.,
            stroke_m_s: 2.,
        };
        assert!(c.tyres(1., 0.78, false).0 < c.tyres(1., 0.39, false).0);
        assert_eq!(c.tyres(0., 0.78, false).0, 0.);
        for side in [-7., -0.3, 0., 0.3, 7.] {
            c.side_m_s = side;
            for speed in [-0.01, 0., 0.01, 3., 80.] {
                c.speed_m_s = speed;
                let (x, z) = c.tyres(1., 0.78, false);
                assert!(x.hypot(z) <= 0.780001);
                assert!((speed + x) * speed >= 0. && (side + z) * side >= 0.);
                assert!(x * speed + z * side <= 0.);
            }
        }
        let mut split = c;
        split.spring(G, 0.008);
        split.spring(G, 0.012);
        c.spring(G, 0.02);
        assert!((split.stroke_m - c.stroke_m).abs() < 1e-12);
        assert!((split.stroke_m_s - c.stroke_m_s).abs() < 1e-12);
    }

    #[test]
    fn hard_touchdowns_and_skids_use_the_mounts_not_forward_kinetic_energy() {
        for (sink, slip) in [(4., 0.), (6., 0.), (7.5, 0.), (10.5, 0.), (2., 8.)] {
            let mut q = approach(76., sink, slip);
            let first = tick(&mut q, 0.01);
            let contact = &first["rollout"];
            assert_eq!(first["crashed"], false, "{first}");
            assert!(contact["speed_m_s"].as_f64().unwrap() > 60.);
            assert!((contact["sink_m_s"].as_f64().unwrap() - sink).abs() < 1e-6);
            assert_eq!(contact["skid_m_s"].as_f64().unwrap() > 0., slip > 5.);
            let mut damaged = q.clone();
            damaged["wheels"]["mounts"] = json!([0.5, 0.5, 1., 0.]);
            let clean = tick(&mut q, 0.3);
            let worn = tick(&mut damaged, 0.3);
            assert_eq!(worn["rollout"]["grip"], 0.5);
            assert_eq!(worn["rollout"]["skid_m_s"], 0.);
            assert_eq!(worn["rollout"]["sink_m_s"], 0.);
            if slip == 0. {
                assert!(
                    worn["rollout"]["speed_m_s"].as_f64().unwrap()
                        > clean["rollout"]["speed_m_s"].as_f64().unwrap()
                );
                assert!(
                    worn["rollout"]["stroke_m"].as_f64().unwrap()
                        > clean["rollout"]["stroke_m"].as_f64().unwrap()
                );
            }
        }
        let mut bad = approach(76., 3., 0.);
        bad["wheels"]["mounts"] = json!([1., 1., -1., 1.]);
        assert!(run(&bad.to_string()).unwrap_err().contains("wheel contact"));
    }

    #[test]
    fn wheels_roll_on_a_turning_runway_and_replay_their_struts() {
        let mut q = approach(82., 2., 1.);
        let first = tick(&mut q, 0.02);
        assert!(!first["rollout"].is_null(), "{first}");
        assert_eq!(first["landed"], false);
        assert_eq!(first["crashed"], false);
        assert!((first["rollout"]["sink_m_s"].as_f64().unwrap() - 2.).abs() < 1e-8);
        assert!(first["rollout"]["stroke_m"].as_f64().unwrap() > 0.);
        let mut restored = q.clone();
        let at = tick(&mut restored, 0.);
        assert_eq!(first["rollout"], at["rollout"]);
        assert_eq!(first["state"], at["state"]);
        let mut invalid = restored.clone();
        invalid["wheels"]["prior"]["stroke_m"] = json!(0.3);
        assert!(
            run(&invalid.to_string())
                .unwrap_err()
                .contains("wheel contact")
        );
        for (speed, sink, side) in [
            (82., 12., 0.),
            (82., 1., 13.),
            (-24., 1., 0.),
            (220., 0., 0.),
        ] {
            let crash = tick(&mut approach(speed, sink, side), 0.02);
            assert_eq!(crash["crashed"], true);
            assert!(crash["rollout"].is_null());
        }
        let mut gear = approach(82., 1., 0.);
        gear["support"]["extension"] = json!(0.);
        assert_eq!(tick(&mut gear, 0.8)["crashed"], true);
        let mut legacy = approach(82., 1., 0.);
        legacy["wheels"] = Value::Null;
        assert_eq!(tick(&mut legacy, 0.02)["crashed"], true);
        let mut across = approach(0., 1., 82.);
        let a = std::f64::consts::FRAC_1_SQRT_2;
        across["support"]["attitude_xyzw"] = json!([a, a, 0., 0.]);
        across["nose"] = json!([0., 1., 0.]);
        assert_eq!(tick(&mut across, 0.02)["crashed"], true);
        let mut coast = q.clone();
        coast["wheels"]["brake"] = json!(false);
        let free = tick(&mut coast, 1.);
        let slowed = tick(&mut q, 1.);
        assert_eq!(slowed, tick(&mut restored, 1.));
        let speed = |v: &Value| v["rollout"]["speed_m_s"].as_f64().unwrap();
        assert!(speed(&slowed) + 2. < speed(&free) && speed(&free) < 82.);
        assert!(slowed["rollout"]["side_m_s"].as_f64().unwrap().abs() < 0.1);
        assert_eq!(slowed["rollout"]["sink_m_s"], 0.);
        assert_eq!(slowed["state"]["fuel_kg"], 1100.);
        assert!(slowed["environment"]["offset_m"][1].as_f64().unwrap() < -70.);
        let mut stop = slowed;
        for _ in 0..10 {
            if stop["landed"] == true {
                break;
            }
            stop = tick(&mut q, 2.);
        }
        assert_eq!(stop["landed"], true, "{stop}");
        assert!(stop["environment"]["speed_m_s"].as_f64().unwrap() < 0.001);
        assert!(stop["rollout"].is_null());
        assert_eq!(tick(&mut q, 0.1)["landed"], true);
        q["throttle"] = json!(1.);
        assert_eq!(tick(&mut q, 0.1)["landed"], true);
        q["wheels"]["brake"] = json!(false);
        let rolling = tick(&mut q, 0.3);
        assert!(speed(&rolling) > 3.);
        assert!(rolling["state"]["fuel_kg"].as_f64().unwrap() < 1100.);
        q["support"]["ventral"] = json!(1.);
        let flying = tick(&mut q, 0.25);
        assert!(flying["rollout"].is_null());
        assert_eq!(flying["landed"], false);
        assert_eq!(flying["crashed"], false);
        assert!(flying["vertical_m_s"].as_f64().unwrap() > 1.);
    }
}
