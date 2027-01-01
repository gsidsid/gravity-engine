//! Kestrel contact with an actual moving wave. Water is a compliant load,
//! not a solid deck. Vertical support comes from displaced volume at rest
//! and from pressure on the wetted belly at speed. World supplies the same
//! instantaneous height, velocity and slope as the altimeter.
use super::{Descent, Deserialize, Drive, Input, Serialize, Snapshot, Vec3};
use crate::planet::{Ground, World};

const G: f64 = 9.81;
const DENSITY: f64 = 1025.;
// A shallow V under the 9.2 m midbody, broadening by 3 m per m immersed.
// Displaced volume is half the waterplane area times immersion.
const VOLUME_FACTOR: f64 = 9.2 * 3. / 2.;

#[derive(Clone, Copy, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Command {
    pub prior: Option<Contact>,
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Bed {
    impact_m_s: f64,
    wheels: bool,
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Contact {
    speed_m_s: f64,
    side_m_s: f64,
    // The first two shock readings describe entry, not each continuation.
    sink_m_s: f64,
    impact_m_s: f64,
    // Peak water reaction in g over the accepted interval.
    load: f64,
    pub draft_m: f64,
    pitch_rad: f64,
    bank_rad: f64,
    pub settled: bool,
    pub capsized: bool,
    /// The hull or the trucks have grounded in shallow water. As for
    /// the first slap on a wave, only the first piece delivers damage.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    bed: Option<Bed>,
}

impl Contact {
    fn valid(self) -> bool {
        self.speed_m_s.abs() <= 32000.
            && self.side_m_s.abs() <= 32000.
            && (0. ..=32000.).contains(&self.sink_m_s)
            && (0. ..=64000.).contains(&self.impact_m_s)
            && (0. ..=100.).contains(&self.load)
            && (0. ..=15.).contains(&self.draft_m)
            && self.pitch_rad.abs() <= std::f64::consts::FRAC_PI_2
            && self.bank_rad.abs() <= std::f64::consts::PI
            && self
                .bed
                .is_none_or(|b| (0. ..=64000.).contains(&b.impact_m_s))
            && !(self.settled && self.capsized)
    }
}

// The longitudinal axis is projected into the wave's moving tangent
// plane. The sideslip and bank, in particular, are signed in body axes.
struct Keel {
    up: Vec3,
    normal: Vec3,
    along: Vec3,
    across: Vec3,
    clearance: f64,
    touching: bool,
    draft: f64,
    depth: f64,
    sink: f64,
    forward: f64,
    side: f64,
    pitch: f64,
    bank: f64,
}

impl Keel {
    fn new(ship: &Descent, s: Snapshot, g: &Ground) -> Self {
        let position = s.body.r_m;
        let up = position.normalize();
        let normal = g.normal;
        let right = ship.nose.cross(&ship.kit.normal);
        let across = ship
            .nose
            .cross(&normal)
            .try_normalize(1e-8)
            .unwrap_or(right);
        let along = normal.cross(&across);
        let velocity = ship.relative(s.body) - up * g.speed;
        let radius = position.norm();
        let clearance = radius - ship.pull.r - g.height;
        let support = ship.kit.height(position);
        let draft = support - clearance;
        // The sweep bisects right down to SURFACE_EPS. Preserve the
        // addition order of Descent::ground at planetary radii. Testing
        // separately subtracted draft against -EPS can reject the very
        // first contact and fall through to a solid-ground impact.
        let touching = radius <= ship.pull.r + (g.height + support) + super::SURFACE_EPS;
        // Midbody support measured at the ends of the keel. The lower
        // gear, wing tips and exhausts can first touch well before this.
        let depth = 2.19 * ship.kit.normal.dot(&up) + 4.6 * ship.nose.dot(&up).abs() - clearance;
        Self {
            up,
            normal,
            along,
            across,
            clearance,
            touching,
            draft,
            depth,
            sink: -velocity.dot(&normal),
            forward: velocity.dot(&along),
            side: velocity.dot(&across),
            pitch: ship.nose.dot(&normal).clamp(-1., 1.).asin(),
            bank: right.dot(&normal).atan2(ship.kit.normal.dot(&normal)),
        }
    }

    // Resolve the energy that goes into the initial slap. Nearly tangent
    // flow at a few positive degrees travels along the hull. A low nose,
    // dipping wing, side drift or open trucks intercept more of the stream.
    fn entry(&self, gear: f64) -> Contact {
        let angle = (0.09 - self.pitch).max(0.) + (self.pitch - 0.18).max(0.);
        let normal = self.sink.max(0.);
        let velocity = self.forward.abs();
        let fraction = 0.032_f64.powi(2)
            + angle.sin().powi(2)
            + (0.65 * self.bank.sin()).powi(2)
            + 0.045 * gear;
        let oblique = if self.forward < 0. {
            velocity
        } else {
            velocity * fraction.sqrt()
        };
        let impact = normal.hypot(self.side).hypot(oblique);
        // A stopped impulse over roughly half a metre at 15 m/s already
        // approaches 23 g. Lesser strikes still go through part damage.
        let capsized =
            impact > 15. || velocity > 100. || self.pitch.abs() > 0.8 || self.bank.abs() > 1.;
        Contact {
            speed_m_s: self.forward,
            side_m_s: self.side,
            sink_m_s: normal,
            impact_m_s: impact,
            load: 0.,
            draft_m: self.draft.max(0.),
            pitch_rad: self.pitch,
            bank_rad: self.bank,
            settled: false,
            capsized,
            bed: None,
        }
    }

    fn float_depth(mass: f64) -> f64 {
        (mass / (DENSITY * VOLUME_FACTOR)).sqrt()
    }

    // Force integral for one short piece, expressed as a delta velocity.
    // Hydrostatic pressure acts against gravity. Dynamic pressure acts
    // across the incident wave. Friction never reverses either velocity.
    fn impulse(&self, mass: f64, gear: f64, dt: f64) -> Vec3 {
        let depth = (self.depth + self.sink * dt * 0.5).max(0.);
        let wet = (depth / 0.75).min(1.);
        let trucks = gear * ((self.draft + self.sink * dt * 0.5) / 0.55).clamp(0., 1.);
        let buoyancy = DENSITY * G * VOLUME_FACTOR * depth.powi(2) / mass;
        let q = 0.5 * DENSITY / mass;
        let planing = q
            * self.forward.max(0.).powi(2)
            * wet
            * (0.48 + 7.5 * self.pitch.sin().clamp(-0.05, 0.22));
        // The slope of displaced volume plus the slope of planing force
        // gives local heave stiffness. Damping also resists a violent entry.
        let stiffness = (2. * buoyancy + planing) / depth.max(0.03);
        let pressure = (buoyancy + planing + 1.35 * stiffness.sqrt() * self.sink).max(0.);
        let lift = buoyancy.min(pressure);
        let drag = |v: f64, area: f64| {
            let rate = q * area * v.abs() + 6. * wet / (6. + v.abs());
            -v * (rate * dt).min(1.)
        };
        let frontal =
            wet * (0.43 + self.bank.sin().abs() + 2. * (-self.pitch).max(0.)) + 0.4 * trucks;
        let beam = 4. * wet + 0.7 * trucks;
        self.up * (dt * lift)
            + self.normal * (dt * (pressure - lift))
            + self.along * drag(self.forward, frontal)
            + self.across * drag(self.side, beam)
    }
}

impl Descent<'_> {
    fn sea(&self, world: &World, s: Snapshot) -> Result<Ground, String> {
        let position = s.body.r_m;
        if self.structures {
            world.support_floor(position, self.epoch + s.elapsed, self.kit.height(-position))
        } else {
            world.support_for(position, self.epoch + s.elapsed, self.kit.height(-position))
        }
    }

    /// A narrow creek can run between wheels standing on dry banks.
    /// Measure how far each support may descend below the free surface,
    /// allowing for its height above the lowest point of the pitched hull.
    fn bed_depth(
        &self,
        world: &World,
        s: Snapshot,
        water: &Ground,
        mut depth: f64,
        gear: f64,
    ) -> Result<f64, String> {
        let position = s.body.r_m;
        let up = position.normalize();
        let right = self.nose.cross(&self.kit.normal);
        let support = self.kit.height(position);
        let foot = (2.65 + 1.45 * gear) * self.kit.normal.dot(&up);
        for [x, z] in super::rollout::TRUCKS {
            let arm = self.nose * x + right * z;
            let at = position + arm;
            let g = world.support_for(at, self.epoch + s.elapsed, self.kit.height(-at))?;
            let bed = g.height - g.pool_m.unwrap_or(0.);
            let clearance = (support - foot + arm.dot(&up)).max(0.);
            depth = depth.min(water.height - bed + clearance);
            if depth <= 0. {
                return Ok(0.);
            }
        }
        Ok(depth)
    }

    pub(super) fn ditch(&self, q: &Input, s: &mut Snapshot) -> Result<Option<Contact>, String> {
        let (Some(cmd), Some(world)) = (q.ditching, &self.world) else {
            return Ok(None);
        };
        if !matches!(q.drive, Drive::Kestrel) || q.support.is_none() {
            return Ok(None);
        }
        if cmd.prior.is_some_and(|v| !v.valid()) {
            return Err("invalid water contact".into());
        }
        let mut water = self.sea(world, *s)?;
        if !water.water || water.obstruction {
            return Ok(None);
        }
        let mut hull = Keel::new(self, *s, &water);
        if !hull.touching {
            return Ok(None);
        }
        // Linkage length in the body frame includes partially open doors.
        let gear = ((self.kit.height(self.kit.normal) - 2.65) / 1.45).clamp(0., 1.);
        let prior = cmd.prior.filter(|_| s.elapsed == 0.);
        if let Some(saved) = prior {
            if q.step_s == 0. {
                if (saved.draft_m - hull.draft).abs() > 0.001
                    || saved.bed.is_some() && water.pool_m.is_none()
                    || water.pool_m.is_some_and(|d| saved.draft_m > d + 0.001)
                {
                    return Err("inconsistent water contact".into());
                }
                return Ok(Some(saved));
            }
        }
        let mut c = hull.entry(gear);
        if prior.is_some() {
            c.impact_m_s = 0.;
            c.sink_m_s = 0.;
            c.capsized = prior.is_some_and(|p| p.capsized);
            c.bed = prior.and_then(|p| p.bed).map(|b| Bed {
                impact_m_s: 0.,
                ..b
            });
        }
        // Five seconds maximum, plus a split at exhaustion and a possible
        // fractional remainder. No work in the free-flight hot path.
        for _ in 0..503 {
            if c.capsized || s.elapsed >= q.step_s {
                return Ok(Some(c));
            }
            let lit = s.fuel > 0.;
            let mut dt = (q.step_s - s.elapsed).min(0.01);
            let flow = self.flow(lit);
            if flow > 0. {
                dt = dt.min(s.fuel / flow)
            }
            let mut next = self.trial_powered(*s, dt, lit)?;
            let dv = hull.impulse(s.body.mass_kg, gear, dt);
            next.body.v_m_s += dv;
            next.body.r_m += dv * (0.5 * dt);
            c.load = c.load.max(dv.norm() / (dt * G)).min(100.);
            *s = next;
            water = self.sea(world, *s)?;
            if next.failed() || !water.water || water.obstruction {
                return Ok(None);
            }
            hull = Keel::new(self, *s, &water);
            if !hull.touching {
                return Ok(None);
            }
            let trim = Keel::float_depth(s.body.mass_kg);
            let mut floating = true;
            let mut bottom = false;
            if let Some(depth) = water.pool_m {
                let bed = self.bed_depth(world, *s, &water, depth, gear)?;
                floating = hull.draft + trim - hull.depth < bed;
                if hull.draft >= bed - super::SURFACE_EPS {
                    // Remove only motion into the bed. A powered climb
                    // can unload the supports and leave the pool.
                    let velocity = self.relative(s.body);
                    let vertical = velocity.dot(&hull.up);
                    let slip = velocity - hull.up * vertical;
                    let push = (-vertical).max(0.);
                    let speed = slip.norm();
                    let wheels = self.kit.ready;
                    // Use the same impact budget as unpaved ground for
                    // deployed trucks. A bare keel has less crush travel.
                    let impact = push.hypot(0.8 * speed);
                    if c.bed.is_none() {
                        c.bed = Some(Bed {
                            impact_m_s: impact,
                            wheels,
                        });
                    }
                    c.capsized |= impact > if wheels { 11. } else { 8. } || speed > 8.5;
                    let drag = (0.48 * push / speed.max(1e-9)).min(1.);
                    s.body.v_m_s += hull.up * push - slip * drag;
                    s.body.r_m =
                        hull.up * (self.pull.r + water.height + self.kit.height(hull.up) - bed);
                    hull = Keel::new(self, *s, &water);
                    bottom = vertical <= 0.;
                }
            }
            if !bottom && c.bed.is_some_and(|b| b.impact_m_s == 0.) {
                c.bed = None;
            }
            c.draft_m = hull.draft.max(0.);
            c.pitch_rad = hull.pitch;
            c.bank_rad = hull.bank;
            c.speed_m_s = hull.forward;
            c.side_m_s = hull.side;
            if c.capsized || hull.clearance < 0.25 || c.load > 22. {
                c.capsized = true;
                c.draft_m = c.draft_m.min(self.kit.height(hull.up) - 0.25);
                return Ok(Some(c));
            }
            let idle = !lit || self.command + self.kit.lift_n == 0.;
            if bottom && idle && hull.forward.hypot(hull.side) < 0.12 {
                c.settled = true;
                c.speed_m_s = 0.;
                c.side_m_s = 0.;
                s.body.v_m_s = self.pull.turn().cross(&s.body.r_m);
                return Ok(Some(c));
            }
            if !bottom
                && floating
                && idle
                && hull.forward.hypot(hull.side) < 0.18
                && hull.sink.abs() < 0.35
                && (hull.depth - trim).abs() < 0.12
            {
                // End with the actual local heave and planetary rotation.
                // A zero-time checkpoint must reproduce both exactly.
                c.settled = true;
                c.speed_m_s = 0.;
                c.side_m_s = 0.;
                c.draft_m += trim - hull.depth;
                s.body.r_m =
                    hull.up * (self.pull.r + water.height + hull.clearance + hull.depth - trim);
                s.body.v_m_s = self.pull.turn().cross(&s.body.r_m) + hull.up * water.speed;
                return Ok(Some(c));
            }
        }
        Err("water contact step budget exceeded".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{descent::run, pull::Pull};
    use gravity_spatial::{Rotation, rotation};
    use serde_json::{Value, json};

    fn approach(speed: f64, sink: f64, side: f64, pitch: f64, bank: f64, extension: f64) -> Value {
        let pull = Pull::OLDER;
        let pose = Rotation::from_scaled_axis(Vec3::y() * pitch.to_radians())
            * Rotation::from_scaled_axis(Vec3::z() * bank.to_radians())
            * rotation([-0.5, -0.5, -0.5, 0.5]).unwrap();
        let nose: [f64; 3] = (pose * Vec3::x()).into();
        let mut q = json!({
            "drive":"kestrel","world":{"theme":"ocean","seed":7},
            "state":{"position_m":[pull.r+220.,0.,0.],
                "velocity_m_s":[0.,pull.spin*pull.r,0.],"time_s":0.,"fuel_kg":1100.},
            "nose":nose,"step_s":0.,"dry_kg":8900.,"shield_kg":0.,"throttle":0.,
            "ditching":{},"support":{"attitude_xyzw":pose.coords.as_slice(),"belly":true,
                "extension":extension,"ventral":0.,"trim_n":[0.,0.,0.]}
        });
        let high = read(&q);
        assert_eq!(high["environment"]["water"], true);
        let radius =
            pull.r + high["ground_m"].as_f64().unwrap() + high["support_m"].as_f64().unwrap();
        let wave = high["environment"]["wave_speed_m_s"].as_f64().unwrap();
        q["state"]["position_m"] = json!([radius, 0., 0.]);
        q["state"]["velocity_m_s"] = json!([wave - sink, pull.spin * radius + side, speed]);
        q
    }

    fn read(q: &Value) -> Value {
        serde_json::from_str(&run(&q.to_string()).unwrap()).unwrap()
    }

    fn step(q: &mut Value, dt: f64) -> Value {
        q["step_s"] = json!(dt);
        let result = read(q);
        q["state"] = result["state"].clone();
        q["thermal"] = result["thermal"].clone();
        q["ditching"]["prior"] = result["ditching"].clone();
        result
    }

    #[test]
    fn estuary_trucks_stop_at_the_bed_and_can_lift_again() {
        let pull = Pull::GLOBE;
        let key = json!({"theme":"marsh","seed":2026,"port":false,"globe":true,
            "place":[52_068_900,-17_662_900]});
        let world = serde_json::from_value::<crate::planet::WorldKey>(key.clone())
            .unwrap()
            .resolve()
            .unwrap();
        let up = world.on_planet(Vec3::x());
        let radius = pull.r + world.support(up * (pull.r + 220.), 0.).unwrap().height + 4.1;
        let position = up * radius;
        let pose = Rotation::rotation_between(&Vec3::x(), &up).unwrap()
            * rotation([-0.5, -0.5, -0.5, 0.5]).unwrap();
        let nose = pose * Vec3::x();
        let velocity = pull.turn().cross(&position);
        let mut q = approach(0., 1., 0., 0., 0., 1.);
        q["world"] = key;
        q["nose"] = json!(<[f64; 3]>::from(nose));
        q["support"]["attitude_xyzw"] = json!(pose.coords.as_slice());
        q["state"]["position_m"] = json!(<[f64; 3]>::from(position));
        q["state"]["velocity_m_s"] = json!(<[f64; 3]>::from(velocity - up));
        let mut fast = q.clone();
        fast["state"]["velocity_m_s"] = json!(<[f64; 3]>::from(velocity - up + 30. * nose));
        let dry = step(&mut q, 0.8);
        assert_eq!(dry["landed"], true, "{dry}");
        assert_eq!(dry["ditching"]["bed"]["wheels"], true);
        assert!(
            dry["ditching"]["draft_m"].as_f64().unwrap()
                <= dry["environment"]["pool_m"].as_f64().unwrap() + 1e-6
        );
        assert_eq!(step(&mut q, 0.)["state"], dry["state"]);
        q["support"]["ventral"] = json!(1.);
        let up = step(&mut q, 0.8);
        assert!(up["ditching"].is_null() && up["vertical_m_s"].as_f64().unwrap() > 2.);
        let grounded = step(&mut fast, 0.6);
        assert_eq!(grounded["crashed"], true, "{grounded}");
        assert!(grounded["ditching"]["bed"]["impact_m_s"].as_f64().unwrap() > 10.);
    }

    #[test]
    fn entry_is_directional_and_the_legacy_axial_lander_keeps_its_limits() {
        let q = approach(42., 1., 0., 6., 0., 0.);
        let good = read(&q);
        assert_eq!(good["landed"], false);
        assert_eq!(good["crashed"], false);
        let severity = |v: &Value| v["ditching"]["impact_m_s"].as_f64().unwrap();
        let entry = severity(&good);
        assert!(entry > 0.);
        for tougher in [
            approach(42., 7., 0., 6., 0., 0.),
            approach(42., 1., 8., 6., 0., 0.),
            approach(42., 1., 0., 6., 0., 1.),
            approach(42., 1., 0., -10., 0., 0.),
            approach(42., 1., 0., 6., 22., 0.),
        ] {
            let harder = read(&tougher);
            assert!(severity(&harder) > entry, "{harder}");
        }
        for violent in [
            approach(42., 24., 0., 6., 0., 0.),
            approach(42., 1., 30., 6., 0., 0.),
            approach(80., 1., 0., 6., 0., 1.),
            approach(80., 1., 0., -16., 0., 0.),
            approach(42., 1., 0., 6., 100., 0.),
        ] {
            let capsize = read(&violent);
            assert_eq!(capsize["ditching"]["capsized"], true, "{capsize}");
            assert_eq!(capsize["crashed"], true);
            assert_eq!(capsize["landed"], false);
        }
        let mut standard = q.clone();
        standard.as_object_mut().unwrap().remove("ditching");
        let impact = read(&standard);
        assert_eq!(impact["crashed"], true);
        assert!(impact["ditching"].is_null());
        let mut legacy = approach(0., 0.5, 0., 0., 0., 1.);
        legacy["drive"] = json!("standard");
        let gentle = read(&legacy);
        assert_eq!(gentle["landed"], true);
        assert!(gentle["ditching"].is_null());
    }

    #[test]
    fn a_planing_hull_floats_replays_and_pays_for_departure() {
        // This face is receding at 4.04 m/s along the track in addition
        // to local heave. The water-relative closing speed is only 1.7.
        let mut q = approach(36., 5.8, 0., 6., 0., 0.);
        let mut sea = step(&mut q, 0.05);
        assert_eq!(sea["crashed"], false);
        assert!(sea["ditching"]["impact_m_s"].as_f64().unwrap() > 0.);
        assert!((1.6..1.8).contains(&sea["ditching"]["sink_m_s"].as_f64().unwrap()));
        let mut checkpoint = q.clone();
        let replay = step(&mut checkpoint, 0.);
        assert_eq!(replay["ditching"], sea["ditching"]);
        assert_eq!(replay["state"], sea["state"]);
        let mut bad = checkpoint.clone();
        bad["ditching"]["prior"]["draft_m"] = json!(6.);
        assert!(run(&bad.to_string()).unwrap_err().contains("water contact"));
        let mut wet = 0;
        let mut drag = false;
        for k in 0..100 {
            sea = step(&mut q, 0.25);
            if k == 0 {
                assert_eq!(step(&mut checkpoint, 0.25)["state"], sea["state"]);
            }
            if !sea["ditching"].is_null() {
                wet += 1;
                let speed = sea["ditching"]["speed_m_s"].as_f64().unwrap();
                drag |= speed > 0.3 && speed < 18.;
                assert_eq!(sea["ditching"]["impact_m_s"], 0.);
            }
            assert_eq!(sea["crashed"], false, "{sea}");
            assert_eq!(sea["failed"], false);
            if sea["landed"] == true {
                break;
            }
        }
        assert!(wet > 4 && drag);
        assert_eq!(sea["landed"], true, "{sea}");
        assert_eq!(sea["ditching"]["settled"], true);
        assert!(sea["environment"]["speed_m_s"].as_f64().unwrap() < 1e-6);
        assert_eq!(sea["state"]["fuel_kg"], 1100.);
        assert_eq!(step(&mut q, 0.)["state"], sea["state"]);
        assert_eq!(step(&mut q, 0.)["ditching"], sea["ditching"]);
        q["support"]["ventral"] = json!(1.);
        let up = step(&mut q, 0.8);
        assert!(up["state"]["fuel_kg"].as_f64().unwrap() < 1100.);
        assert!(up["ditching"].is_null(), "{up}");
        assert_eq!(up["landed"], false);
        assert_eq!(up["crashed"], false);
        assert!(up["vertical_m_s"].as_f64().unwrap() > 2.);
    }

    #[test]
    fn displacement_supports_the_mass_and_gear_and_drift_cost_momentum() {
        let mut hull = Keel {
            up: Vec3::y(),
            normal: Vec3::y(),
            along: Vec3::x(),
            across: Vec3::z(),
            clearance: 1.,
            touching: true,
            draft: 1.,
            depth: 0.,
            sink: 0.,
            forward: 0.,
            side: 0.,
            pitch: 0.,
            bank: 0.,
        };
        for mass in [9000., 11500., 15000.] {
            hull.depth = Keel::float_depth(mass);
            assert!((hull.impulse(mass, 0., 0.01).y - 0.01 * G).abs() < 1e-10);
        }
        for speed in [-6., 0.2, 4., 35., 80.] {
            hull.forward = speed;
            hull.side = speed * 0.1;
            let dry = hull.impulse(11500., 0., 0.01);
            let down = hull.impulse(11500., 1., 0.01);
            assert!(dry.x * speed < 0. && dry.z * speed < 0.);
            assert!((speed + down.x) * speed >= 0. && (hull.side + down.z) * speed >= 0.);
            assert!(down.x.abs() > dry.x.abs() && down.z.abs() > dry.z.abs());
        }
    }

    #[test]
    fn clearing_a_receding_swell_does_not_glue_the_ship_to_the_surface() {
        let mut q = approach(36., 1.5, 0., 6., 0., 0.);
        let f = step(&mut q, 0.05);
        assert_eq!(f["state"]["time_s"], 0.05);
        assert!(f["ditching"].is_null());
        assert_eq!(f["crashed"], false);
        assert_eq!(f["landed"], false);
    }

    #[test]
    fn the_first_micron_of_the_swept_water_contact_is_never_solid_ground() {
        // Vary the pitch by tiny increments so the support lies on both
        // sides of a rounding boundary. Probe exactly the radius accepted
        // by the sweep. No sinking to make the test easier.
        let mut rounded_out = 0;
        for step in 0..32 {
            let pitch = 6. + step as f64 * 0.00001;
            let mut q = approach(36., 5.8, 0., pitch, 0., 0.);
            let contact = read(&q);
            let support = contact["support_m"].as_f64().unwrap();
            let wave = contact["ground_m"].as_f64().unwrap();
            let radius = Pull::OLDER.r + (wave + support) + super::super::SURFACE_EPS;
            if radius - Pull::OLDER.r - wave - support > super::super::SURFACE_EPS {
                rounded_out += 1;
            }
            q["state"]["position_m"][0] = json!(radius);
            let at = read(&q);
            assert_eq!(at["crashed"], false, "{pitch} {at}");
            assert!(!at["ditching"].is_null(), "{pitch} {at}");
        }
        assert!(rounded_out > 0);
    }
}
