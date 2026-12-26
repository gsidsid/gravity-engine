//! What a pilot's client can work out about orbital sections without being told: its own
//! ship from the ship's plan, other ships and wrecks along their orbits, and turning hulls.
//! The server runs the same code, and sends what this gets noticeably wrong.
pub mod flight {
    pub mod v1 {
        include!(concat!(env!("OUT_DIR"), "/gravity.flight.v1.rs"));
    }
}
pub mod orbit {
    pub mod v1 {
        include!(concat!(env!("OUT_DIR"), "/gravity.orbit.v1.rs"));
    }
}
use bincode::Options;
use flight::v1::Vec3;
use gravity_dynamics::coast;
use gravity_flight::{Vector, Vehicle};
use gravity_spatial::{Rotation, canonical};
use gravity_transport::{
    Sections,
    foresight::{Foresight, Held, Kept},
    wire::Payload,
};
use nalgebra::Quaternion;
use orbit::v1::{Drift, Engineering, Measurement, OwnShip, ShipDamage, Wreck, WreckHull};
use prost::Message;

pub const FLIGHT: &str = "flight.v1";
pub const ENGINEERING: &str = "engineering.v1";
pub const DAMAGE: &str = "damage.v1";
pub const WRECK: &str = "wreck.v1";
pub const DEBRIS: &str = "debris.v1";
const MAX_CUT: u64 = 1 << 20;

/// Half a pixel in a view 60 degrees high on a screen of 1080 lines, in radians.
const NOTICED: f64 = 5e-4;
/// Nothing is seen from closer than this, in metres.
const NEAREST_M: f64 = 2.;
/// The owner's instruments read more finely than an eye does.
const OWN_M: f64 = 1e-3;
const OWN_M_S: f64 = 1e-2;
const TURN: f64 = 1e-3;
/// The smallest ship, for one that does not say its radius.
const SMALLEST_M: f64 = 1.;
const HEAT_K: f64 = 0.5;
const WORK_MJ: f64 = 1e6;
/// Divided by the distance. Even the farthest new ship in sight is sent before the nearest
/// new wreck, and any new wreck before small corrections.
const NEW_SHIP: f64 = 1e12;
const NEW_WRECK: f64 = 1e6;
/// A signal may be this share stronger or weaker.
const SIGNAL: f64 = 0.05;
/// A part of another ship may be shown this much too whole or too worn, out of 65535.
const WORN: f64 = 655.;
/// The same for how black it is, out of 255.
const CHARRED: f64 = 2.55;

pub fn vector(v: Vector) -> Vec3 {
    let [x, y, z] = v.into();
    Vec3 {
        x: Some(x),
        y: Some(y),
        z: Some(z),
    }
}
fn read(v: &Option<Vec3>) -> Option<Vector> {
    let v = v.as_ref()?;
    let v = Vector::new(v.x?, v.y?, v.z?);
    v.iter().all(|n| n.is_finite()).then_some(v)
}
fn message<M: Message + Default>(p: &Payload, feature: &str) -> Option<M> {
    (p.feature == feature)
        .then(|| M::decode(p.data.as_slice()).ok())
        .flatten()
}
fn vehicle(s: &OwnShip) -> Option<Vehicle> {
    let v: Vehicle = bincode::DefaultOptions::new()
        .with_fixint_encoding()
        .reject_trailing_bytes()
        .with_limit(MAX_CUT)
        .deserialize(&s.prediction_v1)
        .ok()?;
    v.validate().ok().map(|()| v)
}
/// Write everything that follows from the vehicle. The server fills its messages with
/// this too, so a prediction and the real message agree in every field.
pub fn describe(s: &mut OwnShip, v: &Vehicle) -> Result<(), String> {
    let body = v.state()?;
    s.config = v.config;
    s.frame.clone_from(&v.frame);
    s.position_m = Some(vector(body.r_m));
    s.velocity_m_s = Some(vector(body.v_m_s));
    s.mass_kg = body.mass_kg;
    s.fuel_mg = v.fuel_mg();
    s.spent_mg = v.spent_mg();
    s.feed_open = v.connected();
    s.burning = v.burning();
    s.planned = v.scheduled();
    s.engine.clone_from(&v.engine.id);
    s.trajectory_revision = v.revision;
    s.observed_us = v.now();
    s.prediction_v1 = bincode::serialize(v).map_err(|e| e.to_string())?;
    Ok(())
}

pub struct Orbit;
impl Orbit {
    fn ship(k: &Kept, now: i64) -> Option<(OwnShip, f64)> {
        let mut s: OwnShip = message(&k.value, FLIGHT)?;
        let mut v = vehicle(&s)?;
        let valid = s.valid_until_us.checked_sub(s.observed_us)?;
        v.advance(now, &mut vec![]).ok()?;
        describe(&mut s, &v).ok()?;
        s.valid_until_us = now.checked_add(valid)?;
        Some((s, v.mu_m3_s2))
    }
    fn contact(k: &Kept, now: i64, mu: f64) -> Option<Measurement> {
        let mut m: Measurement = message(&k.value, FLIGHT)?;
        let time_s = now.checked_sub(m.observed_us)? as f64 / 1e6;
        let (r, v) = (read(&m.position_m)?, read(&m.velocity_m_s)?);
        let (r, v) = coast(mu, r.into(), v.into(), time_s).ok()?;
        m.position_m = Some(vector(r.into()));
        m.velocity_m_s = Some(vector(v.into()));
        m.valid_until_us = now.checked_add(m.valid_until_us.checked_sub(m.observed_us)?)?;
        m.observed_us = now;
        // Only what is there: a ship may have no known orientation.
        if let (Some(q), Some(spin)) = (faced(&m.orientation_e6), turned(&m.spin_e5)) {
            m.orientation_e6 = facing(&(Rotation::from_scaled_axis(spin * time_s) * q));
        }
        Some(m)
    }
    fn hull(k: &Kept, now: i64) -> Option<Engineering> {
        let mut e: Engineering = message(&k.value, ENGINEERING)?;
        let (q, spin) = (attitude(&e)?, read(&e.spin_rad_s)?);
        let turn = spin * (now.checked_sub(k.at_us)? as f64 / 1e6);
        if turn != Vector::zeros() {
            let q = Rotation::from_scaled_axis(turn) * q;
            e.orientation_xyzw = canonical(&q).into();
        }
        Some(e)
    }
    fn wreck(k: &Kept, now: i64, mu: f64) -> Option<Wreck> {
        let mut w: Wreck = message(&k.value, WRECK)?;
        let d = w.drift.as_mut()?;
        let time_s = now.checked_sub(k.at_us)? as f64 / 1e6;
        let (r, v) = (read(&d.position_m)?, read(&d.velocity_m_s)?);
        let (r, v) = coast(mu, r.into(), v.into(), time_s).ok()?;
        d.position_m = Some(vector(r.into()));
        d.velocity_m_s = Some(vector(v.into()));
        let turn = triple(&d.spin_rad_s)? * time_s;
        d.orientation_xyzw = compact(&(Rotation::from_scaled_axis(turn) * attitude_of(d)?));
        Some(w)
    }
}
/// An orientation in the precision that is enough to draw it.
pub fn compact(q: &Rotation) -> Vec<f32> {
    canonical(q).map(|n| n as f32).into()
}
fn triple(v: &[f32]) -> Option<Vector> {
    let [x, y, z] = *v else {
        return None;
    };
    let v = Vector::new(x.into(), y.into(), z.into());
    v.iter().all(|n| n.is_finite()).then_some(v)
}
fn attitude_of(d: &Drift) -> Option<Rotation> {
    let [x, y, z, w] = d.orientation_xyzw[..] else {
        return None;
    };
    let q = Quaternion::<f64>::new(w.into(), x.into(), y.into(), z.into());
    let whole = (q.norm() - 1.).abs() < 1e-3;
    whole.then(|| Rotation::new_normalize(q))
}
/// An orientation in millionths. Its last part that is not 0 is positive.
pub fn facing(q: &Rotation) -> Vec<i32> {
    canonical(q).map(|n| (n * 1e6).round() as i32).into()
}
/// A rate of turn in 1/100000 rad/s, and nothing for none.
pub fn turning(spin: Vector) -> Vec<i32> {
    let list: [i32; 3] = spin.map(|n| (n * 1e5).round() as i32).into();
    if list == [0; 3] { vec![] } else { list.into() }
}
fn faced(list: &[i32]) -> Option<Rotation> {
    let [x, y, z, w] = *list else {
        return None;
    };
    let q = Quaternion::<f64>::new(w.into(), x.into(), y.into(), z.into());
    let whole = (q.norm() - 1e6).abs() < 1e3;
    whole.then(|| Rotation::new_normalize(q))
}
fn turned(list: &[i32]) -> Option<Vector> {
    match *list {
        [] => Some(Vector::zeros()),
        [x, y, z] => Some(Vector::new(x.into(), y.into(), z.into()) / 1e5),
        _ => None,
    }
}
fn attitude(e: &Engineering) -> Option<Rotation> {
    let [x, y, z, w] = e.orientation_xyzw[..] else {
        return None;
    };
    Rotation::try_new(Quaternion::new(w, x, y, z), 1e-9)
}
fn payload(like: &Payload, m: &impl Message) -> Payload {
    Payload {
        feature: like.feature.clone(),
        data: m.encode_to_vec(),
    }
}
impl Foresight for Orbit {
    fn name(&self) -> &'static str {
        "foresight.orbit.2"
    }
    fn foresee(&self, held: &Held, now: i64) -> Sections {
        let own = held.get("ship").and_then(|k| Self::ship(k, now));
        let mu = own.as_ref().map(|(_, mu)| *mu);
        held.iter()
            .map(|(key, k)| {
                let seen = if key == "ship" {
                    own.as_ref().map(|(s, _)| payload(&k.value, s))
                } else if key == "systems" {
                    Self::hull(k, now).map(|e| payload(&k.value, &e))
                } else if key.starts_with("contact.") {
                    mu.and_then(|mu| Self::contact(k, now, mu))
                        .map(|m| payload(&k.value, &m))
                } else if key.starts_with("wreck.") {
                    mu.and_then(|mu| Self::wreck(k, now, mu))
                        .map(|w| payload(&k.value, &w))
                } else {
                    None
                };
                (key.clone(), seen.unwrap_or_else(|| k.value.clone()))
            })
            .collect()
    }
    fn error(&self, key: &str, shown: Option<&Payload>, new: &Payload, view: &Sections) -> f64 {
        if shown == Some(new) {
            return 0.;
        }
        let answer = if key == "ship" {
            own_error(shown, new)
        } else if key == "systems" {
            hull_error(shown, new)
        } else if key.starts_with("contact.") {
            contact_error(shown, new, view)
        } else if let Some(handle) = key.strip_prefix("damage.") {
            damage_error(shown, new, view.get(&format!("contact.{handle}")), view)
        } else if key.starts_with("wreck.") {
            wreck_error(shown, new, view)
        } else if let Some(handle) = key.strip_prefix("hull.") {
            wreck_hull_error(shown, new, view.get(&format!("wreck.{handle}")), view)
        } else if key.starts_with("debris.") {
            debris_error(shown, new, view)
        } else {
            None
        };
        // Anything unknown, new or different in kind is sent.
        answer.unwrap_or(f64::INFINITY)
    }
}
fn own_error(shown: Option<&Payload>, new: &Payload) -> Option<f64> {
    let (a, b): (OwnShip, OwnShip) = (message(shown?, FLIGHT)?, message(new, FLIGHT)?);
    let (v, w) = (vehicle(&a)?, vehicle(&b)?);
    let plans = v.pending().eq(w.pending()) && v.active() == w.active();
    let moved = (read(&a.position_m)? - read(&b.position_m)?).norm() / OWN_M;
    let faster = (read(&a.velocity_m_s)? - read(&b.velocity_m_s)?).norm() / OWN_M_S;
    let rest = |mut s: OwnShip| {
        s.position_m = None;
        s.velocity_m_s = None;
        s.prediction_v1.clear();
        s
    };
    (plans && rest(a) == rest(b)).then(|| moved.max(faster))
}
fn eye(view: &Sections) -> Option<Vector> {
    read(&message::<OwnShip>(view.get("ship")?, FLIGHT)?.position_m)
}
fn wreck_error(shown: Option<&Payload>, new: &Payload, view: &Sections) -> Option<f64> {
    let b: Wreck = message(new, WRECK)?;
    let e = b.drift.as_ref()?;
    let at = read(&e.position_m)?;
    let far = (at - eye(view)?).norm().max(NEAREST_M);
    let Some(shown) = shown else {
        return Some(NEW_WRECK / far);
    };
    let a: Wreck = message(shown, WRECK)?;
    let d = a.drift.as_ref()?;
    let size = f64::from(b.radius_m);
    let moved = (read(&d.position_m)? - at).norm();
    let turned = attitude_of(d)?.angle_to(&attitude_of(e)?) * size;
    // An error that would show within a tenth of a second counts now.
    let faster = (read(&d.velocity_m_s)? - read(&e.velocity_m_s)?).norm() * 0.1;
    let spun = (triple(&d.spin_rad_s)? - triple(&e.spin_rad_s)?).norm() * size * 0.1;
    let worst = moved.max(turned).max(faster).max(spun);
    (a.radius_m == b.radius_m).then_some(worst / (far * NOTICED))
}
/// Parts, damage and marks of a wreck. Many bytes that change little, so like the damage of
/// ships they wait until everything is where it should be, the nearest first.
fn wreck_hull_error(
    shown: Option<&Payload>,
    new: &Payload,
    wreck: Option<&Payload>,
    view: &Sections,
) -> Option<f64> {
    let b: WreckHull = message(new, WRECK)?;
    let near = wreck_error(None, wreck?, view)? / NEW_WRECK;
    let Some(shown) = shown else {
        return Some(behind(2. + near));
    };
    // Its times are gone or new once it changes to another region.
    let still = |mut h: WreckHull| {
        h.born_us = 0;
        h.marks.iter_mut().for_each(|m| m.at_us = 0);
        h
    };
    let same = still(message(shown, WRECK)?) == still(b);
    Some(if same { 0. } else { behind(1. + near) })
}
/// Told once. From then on the client moves it.
fn debris_error(shown: Option<&Payload>, new: &Payload, view: &Sections) -> Option<f64> {
    if shown.is_some() {
        return Some(0.);
    }
    let d: orbit::v1::Debris = message(new, DEBRIS)?;
    let far = (read(&d.drift?.position_m)? - eye(view)?).norm();
    Some(behind(2. + 1. / far.max(NEAREST_M)))
}
fn contact_error(shown: Option<&Payload>, new: &Payload, view: &Sections) -> Option<f64> {
    let b: Measurement = message(new, FLIGHT)?;
    let own: OwnShip = message(view.get("ship")?, FLIGHT)?;
    let at = read(&b.position_m)?;
    let far = (at - read(&own.position_m)?).norm().max(NEAREST_M);
    let Some(shown) = shown else {
        // New to the client: near ones first, all of them before small corrections.
        return Some(NEW_SHIP / far);
    };
    let a: Measurement = message(shown, FLIGHT)?;
    let allowed = far * NOTICED;
    let moved = (read(&a.position_m)? - at).norm() / allowed;
    // An error that would show within a tenth of a second counts now.
    let faster = (read(&a.velocity_m_s)? - read(&b.velocity_m_s)?).norm() * 0.1 / allowed;
    let louder = (a.flux_w_m2 - b.flux_w_m2).abs() / (SIGNAL * b.flux_w_m2.abs()).max(1e-300);
    // Its outline may move by as much as its center.
    let size = f64::from(b.radius_m).max(SMALLEST_M);
    let turn = match (faced(&a.orientation_e6), faced(&b.orientation_e6)) {
        (Some(p), Some(q)) => {
            let spin = turned(&a.spin_e5)? - turned(&b.spin_e5)?;
            p.angle_to(&q).max(spin.norm() * 0.1) * size / allowed
        }
        (None, None) => 0.,
        _ => return None,
    };
    let rest = |mut m: Measurement| {
        m.orientation_e6.clear();
        m.spin_e5.clear();
        m.position_m = None;
        m.velocity_m_s = None;
        m.flux_w_m2 = 0.;
        m
    };
    (rest(a) == rest(b)).then(|| moved.max(faster).max(louder).max(turn))
}
/// Damage of another ship. In a large fight much of it changes at once, and it is many times
/// larger than a position. So all of it waits until no ship is visibly out of place. The own
/// ship's damage is always sent.
fn damage_error(
    shown: Option<&Payload>,
    new: &Payload,
    contact: Option<&Payload>,
    view: &Sections,
) -> Option<f64> {
    let b: ShipDamage = message(new, DAMAGE)?;
    let Some(shown) = shown else {
        // Near ones first.
        return Some(behind(2. + contact_error(None, contact?, view)? / NEW_SHIP));
    };
    let a: ShipDamage = message(shown, DAMAGE)?;
    if a.lost != b.lost || a.away != b.away || a.levels.len() != b.levels.len() {
        return Some(behind(3.));
    }
    let center = a.center_m == b.center_m;
    // The same mark may come with another time once the ship changes to another region.
    let places = |d: ShipDamage| {
        let mut marks = d.marks;
        marks.iter_mut().for_each(|m| m.at_us = 0);
        marks
    };
    let level = |p: &[u8]| f64::from(u16::from_le_bytes([p[0], p[1]]));
    let parts = a.levels.chunks_exact(4).zip(b.levels.chunks_exact(4));
    let worn = parts.map(|(a, b)| {
        let black = (f64::from(a[3]) - f64::from(b[3])).abs() / CHARRED;
        black.max((level(a) - level(b)).abs() / WORN)
    });
    let worn = worn.fold(0., f64::max);
    if places(a) != places(b) || !center {
        return Some(behind(1.));
    }
    Some(if worn > 1. {
        behind(1. - 1. / worn)
    } else {
        worn
    })
}
/// Noticeable, but less urgent than any noticeable error in where something is.
fn behind(urgency: f64) -> f64 {
    1. + 1e-6 * urgency
}
fn hull_error(shown: Option<&Payload>, new: &Payload) -> Option<f64> {
    let (a, b): (Engineering, Engineering) =
        (message(shown?, ENGINEERING)?, message(new, ENGINEERING)?);
    if a.skin_k.len() != b.skin_k.len() || a.core_k.len() != b.core_k.len() {
        return None;
    }
    let turned = attitude(&a)?.angle_to(&attitude(&b)?) / TURN;
    let spin = (read(&a.spin_rad_s)? - read(&b.spin_rad_s)?).norm() / TURN;
    let heat = a.skin_k.iter().zip(&b.skin_k);
    let heat = heat
        .chain(a.core_k.iter().zip(&b.core_k))
        .chain([(&a.peak_core_k, &b.peak_core_k)])
        .map(|(a, b)| (a - b).abs() / HEAT_K)
        .fold(0., f64::max);
    let work = a.spent_mj.abs_diff(b.spent_mj) as f64 / WORK_MJ;
    let rest = |e: &Engineering| (e.members, e.constrained, e.failed, e.last_contact_us);
    (rest(&a) == rest(&b)).then(|| turned.max(spin).max(heat).max(work))
}
