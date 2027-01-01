//! A ship among the pieces of a ring. The hull meets them part by part with the
//! outlines that are drawn. What it moves or breaks lives on in a [`Fray`], where
//! pieces hit each other too.
use super::{KINDS, angle, outline, rings, unit};
use crate::harm;
use crate::planet::solid::{Balance, End, Hit, Joints, Motion, hull};
use gravity_contact::strike::{self, Blow, Bulk, Isometry, Obstacle, Part, Path, SharedShape};
use gravity_cosmos::debris::{Fray, Name, Piece, Puff, mesh};
use gravity_spatial::{Point, Rotation, Vec3};
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;
use std::{cell::RefCell, f64::consts::TAU};

/// Blows in one step.
const BLOWS: usize = 8;
/// Pieces that may touch the hull in one step. The nearest count.
const CLOSE: usize = 48;
/// Ice on a hull is slippery, and hardly springs back.
const FRICTION: f64 = 0.15;
const BOUNCE: f64 = 0.2;
/// The skin of a ship and the ice both give way.
const SHARE: f64 = 0.5;
/// Smaller ones do nothing to a hull that the page could show.
const LEAST_M: f64 = 0.2;
/// Energy that grinds a kilogram of ice off a piece.
const GRIND_J_KG: f64 = 2000.;
/// Ground ice is seen for so long.
const LINGER_S: f64 = 25.;
/// Clouds of ground ice that are kept.
const CLOUDS: usize = 24;
/// Loose pieces and their gaps are forgotten when the ship is so far away.
const FAR_M: f64 = 4000.;

/// Ground ice that flies apart.
#[derive(Clone, Debug, Serialize, Deserialize)]
struct Cloud {
    puff: Puff,
    /// How fast it spreads.
    speed_m_s: f64,
    from_s: f64,
}

/// All that ships have done to the ring. The page keeps it as text, also in a save.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Loosened {
    pub fray: Fray,
    clouds: Vec<Cloud>,
    /// Goes up when something was hit or broke, so that the page draws anew.
    turn: u32,
}
thread_local! {
    static LAST: RefCell<Option<(String, Loosened)>> = const { RefCell::new(None) };
}

impl Loosened {
    pub fn read(text: &str) -> Result<Self, String> {
        let known = LAST.with_borrow(|last| {
            let (key, state) = last.as_ref()?;
            (key == text).then(|| state.clone())
        });
        if let Some(state) = known {
            return Ok(state);
        }
        if text.len() > 1_000_000 {
            return Err("oversize ring state".into());
        }
        serde_json::from_str(text).map_err(|e| e.to_string())
    }

    fn write(self) -> Result<String, String> {
        let text = serde_json::to_string(&self).map_err(|e| e.to_string())?;
        LAST.set(Some((text.clone(), self)));
        Ok(text)
    }

    fn cloud(&mut self, puff: Puff, speed_m_s: f64, from_s: f64) {
        self.clouds.push(Cloud {
            puff,
            speed_m_s,
            from_s,
        });
        let over = self.clouds.len().saturating_sub(CLOUDS);
        self.clouds.drain(..over);
    }

    /// Loose pieces and crumbs of ground ice at a time close to that of the
    /// fray, for eyes that go round with `rate`. Crumbs are marked.
    pub fn shown(
        &self,
        from: Vec3,
        sight: f64,
        rate: f64,
        time_s: f64,
    ) -> impl Iterator<Item = (Piece, bool)> {
        let wait_s = time_s - self.fray.at_s();
        let round = Rotation::from_axis_angle(&Vec3::z_axis(), rate * wait_s);
        // Straight on in the axes that go round.
        let later = move |mut p: Piece| {
            let own = p.velocity_m_s - Vec3::z().cross(&p.position_m) * rate;
            p.position_m = round * (p.position_m + own * wait_s);
            p.velocity_m_s = round * own + Vec3::z().cross(&p.position_m) * rate;
            p
        };
        let near = move |p: &Piece| (p.position_m - from).norm() < sight * p.radius_m;
        let loose = self.fray.loose.values().map(move |l| later(l.piece));
        let crumbs = self.clouds.iter().flat_map(move |c| {
            let age = (time_s - c.from_s).max(0.);
            let fade = (1. - age / LINGER_S).max(0.);
            let count = (10. + 9. * c.puff.mass_kg.cbrt()).min(60.) as u64;
            (0..if fade > 0. { count } else { 0 }).map(move |i| {
                let mut seed = i.wrapping_mul(0x9e37_79b9_7f4a_7c15) ^ c.from_s.to_bits();
                let mut draw = || {
                    seed = (seed ^ (seed >> 29))
                        .wrapping_mul(0xbf58_476d_1ce4_e5b9)
                        .wrapping_add(0x9e37_79b9_7f4a_7c15);
                    (seed >> 40) as f64 / f64::from(1_u32 << 24)
                };
                let (z, a) = (2. * draw() - 1., TAU * draw());
                let flat = (1. - z * z).sqrt();
                let way = Vec3::new(flat * a.cos(), flat * a.sin(), z);
                let speed = c.speed_m_s * (0.2 + draw());
                let radius_m = (0.02 + 0.1 * draw().powi(3)) * fade.sqrt();
                let (out, tumble) = (draw(), draw());
                let piece = Piece {
                    shape: seed,
                    radius_m,
                    mass_kg: 1.,
                    ice: c.puff.ice,
                    position_m: c.puff.position_m
                        + way * (0.6 * c.puff.radius_m * out + speed * (age - wait_s).max(0.)),
                    velocity_m_s: c.puff.velocity_m_s + way * speed,
                    spin_rad_s: way.yzx() * (4. * tumble),
                };
                (later(piece), true)
            })
        });
        loose.filter(near).map(|p| (p, false)).chain(crumbs)
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Input {
    time_s: f64,
    step_s: f64,
    from: End,
    to: End,
    /// In body axes.
    omega_rad_s: Vec3,
    mass_kg: f64,
    inertia_kg_m2: f64,
    balance: Option<Balance>,
    /// From the middle of the ship to its furthest point.
    reach_m: f64,
    /// Parts that are no longer there.
    lost: Vec<usize>,
    /// The original mass sizes each attachment. The current loaded
    /// mass above determines the acceleration of what is still attached.
    dry_kg: Option<f64>,
    #[serde(default)]
    wear: Vec<harm::Level>,
    /// What the step before gave back.
    #[serde(default)]
    loosened: Option<String>,
    parts: Box<RawValue>,
}

/// The end of the step after all blows.
#[derive(Debug, Serialize)]
struct Outcome {
    position_m: Vec3,
    velocity_m_s: Vec3,
    attitude_xyzw: [f64; 4],
    omega_rad_s: Vec3,
    hits: Vec<Hit>,
    loosened: Option<String>,
    turn: u32,
}

/// A piece on its straight way, seen by somebody who falls with it from the
/// place of the ship at the start of the step.
struct Near {
    name: Name,
    piece: Piece,
    at: Vec3,
    speed: Vec3,
    body: Option<Obstacle>,
}

/// Start with the impulse against a wall, then account for the ice
/// recoiling and the small rebound. The energy is shared by both bodies.
fn exchange(
    response: &strike::Response,
    speed_m_s: f64,
    ship_kg: f64,
    ice_kg: f64,
    capacity_j: Option<f64>,
) -> Blow {
    let closing = response.closing_j();
    let stiff = speed_m_s.powi(2) / (2. * closing);
    let given = stiff / (stiff + 1. / ice_kg);
    let wall = response.blow(None, FRICTION);
    let mut scale = given * (1. + BOUNCE);
    let mut loss = closing * given * (1. - BOUNCE * BOUNCE);
    if let Some(capacity) = capacity_j {
        // Include sliding work in the joint load. Scaling the entire
        // impulse by s removes s * work - s² * kinetic, including the
        // equal and opposite impulse on the ice. A sheared joint stops
        // transferring momentum at the first root, before rebound.
        let ship = response.kinetic_j(wall.velocity, wall.spin);
        let work = wall.energy_j + ship;
        let kinetic = ship + (wall.velocity * ship_kg).norm_squared() / (2. * ice_kg);
        loss = (scale * (work - scale * kinetic)).max(0.);
        let limit = capacity / SHARE;
        if loss >= limit && work > 0. {
            scale = 2. * limit / (work + (work * work - 4. * kinetic * limit).max(0.).sqrt());
            loss = limit;
        }
    }
    Blow {
        velocity: wall.velocity * scale,
        spin: wall.spin * scale,
        energy_j: loss,
    }
}

/// The outline that is drawn, turned as in the middle of the step.
fn body(piece: &Piece, time_s: f64) -> Result<Obstacle, String> {
    type Points = Vec<Point>;
    thread_local! {
        static OUTLINES: RefCell<Vec<Points>> = const { RefCell::new(vec![]) };
    }
    OUTLINES.with_borrow_mut(|known| {
        if known.is_empty() {
            for kind in 0..KINDS {
                let made = mesh(&unit(kind), 1)?;
                known.push(made.vertices_m.into_iter().map(Point::from).collect());
            }
        }
        let axis = piece
            .spin_rad_s
            .try_normalize(1e-12)
            .unwrap_or_else(Vec3::z);
        let turn = Rotation::from_scaled_axis(axis * angle(piece, time_s));
        let points: Points = known[outline(piece) as usize]
            .iter()
            .map(|p| Point::from(p.coords * piece.radius_m))
            .collect();
        let shape = SharedShape::convex_hull(&points).ok_or("a flat piece")?;
        Ok(Obstacle::new(
            Isometry::from_parts(Vec3::zeros().into(), turn),
            shape,
        ))
    })
}

/// Nothing comes back when the ring is far away and nothing is loose.
pub fn bump(input: &str) -> Result<Option<String>, String> {
    if input.len() > 2_000_000 {
        return Err("oversize contact request".into());
    }
    let q: Input = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let good = |e: &End| {
        let turn: f64 = e.attitude_xyzw.iter().map(|v| v * v).sum();
        e.position_m.norm() > 1000. && e.velocity_m_s.norm() < 1e6 && (turn - 1.).abs() < 1e-6
    };
    let fits = [q.from, q.to].iter().all(good)
        && q.step_s > 1e-6
        && q.step_s <= 1.001
        && (0.0..=1e12).contains(&q.time_s)
        && q.mass_kg > 0.
        && q.dry_kg.is_none_or(|m| m > 0.)
        && (q.wear.is_empty() || q.dry_kg.is_some())
        && q.inertia_kg_m2 > 0.
        && q.balance.is_none_or(Balance::valid)
        && (0.1..=1000.).contains(&q.reach_m);
    if !fits {
        return Err("contact request outside limits".into());
    }
    let rings = rings()?;
    let (drift, look) = (&rings.drift, rings.drift.look());
    let mut state = q.loosened.as_deref().map(Loosened::read).transpose()?;
    let home = q.from.position_m;
    if let Some(l) = &mut state {
        // The clocks agree, but for a flight that left the ring for a while.
        if l.fray.at_s() < q.time_s - 1e-7 {
            l.fray.follow(drift, q.time_s)?;
            l.clouds.clear();
        }
        l.fray.stay(drift, home, FAR_M);
        l.clouds
            .retain(|c| q.time_s + q.step_s - c.from_s < LINGER_S);
    }
    let over = [q.from, q.to].map(|e| e.position_m.z);
    let edge = 0.5 * look.thick_m + q.reach_m + look.largest_m;
    let clear = over.iter().all(|z| *z > edge) || over.iter().all(|z| *z < -edge);
    if clear && state.is_none() {
        return Ok(None);
    }

    // Seen by somebody who falls from the place of the ship.
    let pull = -home * (look.mu_m3_s2 / home.norm().powi(3));
    let end = q.time_s + q.step_s;
    let turned = |e: &End| {
        let [x, y, z, w] = e.attitude_xyzw;
        Rotation::new_normalize(nalgebra::Quaternion::new(w, x, y, z))
    };
    let mut path = Path {
        from: Isometry::from_parts(Vec3::zeros().into(), turned(&q.from)),
        to: Isometry::from_parts(
            (q.to.position_m - home - pull * (0.5 * q.step_s * q.step_s)).into(),
            turned(&q.to),
        ),
        velocity: [q.from.velocity_m_s, q.to.velocity_m_s - pull * q.step_s],
        spin: turned(&q.from) * q.omega_rad_s,
    };
    let start = path;
    // Quiet pieces go round with the ring, and so does what they do in a step.
    let around = Vec3::z().cross(&home) * (look.mu_m3_s2 / home.xy().norm().powi(3)).sqrt();
    let way = (q.from.velocity_m_s - around).norm();
    let reach = q.reach_m + (way + 1.) * q.step_s;
    let fresh = || Fray::new(drift, home, q.time_s);
    let all = match &state {
        Some(l) => l.fray.around(drift, home, reach, LEAST_M),
        None => fresh().around(drift, home, reach, LEAST_M),
    };
    // The closest that each comes, if both go straight on.
    let ship = path.to.translation.vector / q.step_s;
    let mut close: Vec<(f64, Near)> = all
        .into_iter()
        .filter_map(|(name, piece)| {
            let (at, speed) = (piece.position_m - home, piece.velocity_m_s);
            let off = speed - ship;
            let t = (-at.dot(&off) / off.norm_squared().max(1e-12)).clamp(0., q.step_s);
            let gap = (at + off * t).norm() - piece.radius_m - q.reach_m;
            (gap < 0.5).then_some((
                gap,
                Near {
                    name,
                    piece,
                    at,
                    speed,
                    body: None,
                },
            ))
        })
        .collect();
    close.sort_by(|a, b| a.0.total_cmp(&b.0));
    close.truncate(CLOSE);
    let mut close: Vec<Near> = close.into_iter().map(|c| c.1).collect();

    let whole = hull(q.parts.get())?;
    if !q.wear.is_empty() && q.wear.len() != whole.len() {
        return Err("ring wear does not match hull".into());
    }
    let mut parts: Vec<Part> = whole
        .iter()
        .filter(|p| !q.lost.contains(&p.id) && q.wear.get(p.id).is_none_or(|l| l.away == 0))
        .cloned()
        .collect();
    let bulk = Bulk {
        mass_kg: q.mass_kg,
        inertia_kg_m2: q.inertia_kg_m2,
    };
    let motion = Motion::new(&start, q.omega_rad_s, q.balance);
    let mut joints = None;
    let mut gone = 0.;
    let mut hits = vec![];
    for _ in 0..BLOWS {
        let left = q.step_s - gone;
        let mut first: Option<(usize, strike::Touch, Path)> = None;
        for (i, n) in close.iter_mut().enumerate() {
            if n.body.is_none() {
                n.body = Some(body(&n.piece, q.time_s + 0.5 * q.step_s)?);
            }
            // The way of the ship as the piece sees it.
            let mut own = path;
            own.from.translation.vector -= n.at + n.speed * gone;
            own.to.translation.vector -= n.at + n.speed * q.step_s;
            own.velocity = own.velocity.map(|v| v - n.speed);
            let Some(t) = strike::first(&parts, &own, n.body.as_slice()) else {
                continue;
            };
            if first.as_ref().is_none_or(|f| t.fraction < f.1.fraction) {
                first = Some((i, t, own));
            }
        }
        let Some((i, t, own)) = first else { break };
        let n = &mut close[i];
        let here = own.at(t.fraction);
        let into = |v: Vec3| here.rotation.inverse_transform_vector(&v);
        let normal = into(t.normal);
        // Most passes meet nothing. Mirror the flight's wear only on the
        // first actual hit, and keep it just for this sequence of recasts.
        if joints.is_none()
            && let Some(dry) = q.dry_kg
        {
            joints = Some(Joints::for_hull(q.parts.get(), &q.wear, &q.lost, dry)?);
        }
        let response = motion.response(bulk, &own, &t);
        let Blow {
            velocity: kick,
            spin: twist,
            energy_j: lost_j,
        } = exchange(
            &response,
            t.speed_m_s,
            q.mass_kg,
            n.piece.mass_kg,
            joints.as_ref().and_then(|j| j.limit(t.part, normal)),
        );
        let hit = Hit {
            fraction: ((gone + left * t.fraction) / q.step_s).clamp(0., 1.),
            part: t.part,
            at_m: into(t.point.coords - here.translation.vector),
            normal,
            speed_m_s: t.speed_m_s,
            energy_j: lost_j * SHARE,
            width_m: 2. * n.piece.radius_m,
            kind: "ice",
        };
        if let Some(joints) = &mut joints {
            joints.apply(&hit, &mut parts);
        }
        hits.push(hit);

        // The piece had its new motion since the clock of the fray, so to say.
        let when = gone + left * t.fraction;
        let speed = n.speed - kick * (q.mass_kg / n.piece.mass_kg);
        n.at += (n.speed - speed) * when;
        let mut piece = n.piece;
        piece.position_m = home + n.at;
        let l = state.get_or_insert_with(|| Loosened {
            fray: fresh(),
            clouds: vec![],
            turn: 0,
        });
        let (events, number) = l
            .fray
            .hit(n.name, piece, -kick * q.mass_kg, lost_j * (1. - SHARE));
        l.turn = l.turn.wrapping_add(1);
        let ground = Puff {
            position_m: home + n.at + speed * when + t.point.coords,
            velocity_m_s: speed,
            mass_kg: lost_j * (1. - SHARE) / GRIND_J_KG,
            radius_m: 0.3,
            ice: piece.ice,
        };
        if t.speed_m_s > 0.3 {
            l.cloud(ground, 0.3 * t.speed_m_s, end);
        }
        for puff in events.dust {
            l.cloud(puff, 0.3 * t.speed_m_s, end);
        }
        match number {
            Some(number) => {
                n.name = Name::Loose(number);
                n.speed = speed;
                n.piece = piece;
                n.piece.velocity_m_s = speed;
            }
            // The next step meets its parts.
            None => {
                close.swap_remove(i);
            }
        }

        // What is left of the step goes on with the new motion.
        let rest = left * (1. - t.fraction);
        let away = if t.depth_m > 0.01 {
            t.normal * (0.2 * t.depth_m).min(0.05)
        } else {
            Vec3::zeros()
        };
        path.from = path.at(t.fraction);
        path.velocity[0] = path.velocity(t.fraction);
        motion.apply(&mut path, (kick, twist), rest, away);
        gone = when;
    }

    let Some(mut l) = state else { return Ok(None) };
    // On with the pieces, and with what they do to each other.
    let before = l.fray.loose.len();
    let puffs = l.fray.follow(drift, end)?;
    if !puffs.is_empty() || l.fray.loose.len() != before {
        l.turn = l.turn.wrapping_add(1);
    }
    for c in &mut l.clouds {
        if c.from_s < end {
            c.puff.position_m += c.puff.velocity_m_s * q.step_s;
            c.puff.position_m += pull * (0.5 * q.step_s * q.step_s);
            c.puff.velocity_m_s += pull * q.step_s;
        }
    }
    for puff in puffs {
        l.cloud(puff, 1., end);
    }
    let count = l.turn;
    let kept = !(l.fray.loose.is_empty() && l.fray.taken.is_empty() && l.clouds.is_empty());
    let moved = path.to.translation.vector - start.to.translation.vector;
    let changed = path.velocity[1] - start.velocity[1];
    let c = path.to.rotation.coords;
    let outcome = Outcome {
        position_m: q.to.position_m + moved,
        velocity_m_s: q.to.velocity_m_s + changed,
        attitude_xyzw: [c.x, c.y, c.z, c.w],
        omega_rad_s: motion.omega(&path),
        hits,
        loosened: kept.then(|| l.write()).transpose()?,
        turn: count,
    };
    serde_json::to_string(&outcome)
        .map(Some)
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use gravity_cosmos::debris::Drift;
    use serde_json::{Value, json};

    const DRY_KG: f64 = 20_000.;

    /// A box of 12 by 4 by 6 m that flies from `at` against the ring for a step.
    fn fly(time_s: f64, at: Vec3, speed: Vec3, step_s: f64, loosened: Option<&Value>) -> Value {
        fly_loaded(time_s, at, speed, step_s, loosened, None)
    }
    fn fly_loaded(
        time_s: f64,
        at: Vec3,
        speed: Vec3,
        step_s: f64,
        loosened: Option<&Value>,
        balance: Option<Value>,
    ) -> Value {
        let mut input = leg(at, speed, step_s);
        input["time_s"] = json!(time_s);
        input["loosened"] = json!(loosened);
        input["balance"] = json!(balance);
        match bump(&input.to_string()).unwrap() {
            Some(text) => serde_json::from_str(&text).unwrap(),
            None => {
                let mut next = input["to"].take();
                next["hits"] = json!([]);
                next["loosened"] = Value::Null;
                next
            }
        }
    }
    fn slab(low: f64, high: f64) -> Vec<[f64; 3]> {
        (0..8)
            .map(|k| {
                let side = |axis: usize, half: f64| if k >> axis & 1 == 0 { -half } else { half };
                [side(0, 6.), side(1, 2.), if k < 4 { low } else { high }]
            })
            .collect()
    }
    fn leg(at: Vec3, speed: Vec3, step_s: f64) -> Value {
        let look = *rings().unwrap().drift.look();
        let pull = -at * (look.mu_m3_s2 / at.norm().powi(3));
        let next = at + speed * step_s + pull * (0.5 * step_s * step_s);
        let end = |r: Vec3, v: Vec3| json!({ "position_m": r, "velocity_m_s": v, "attitude_xyzw": [0., 0., 0., 1.] });
        json!({
            "time_s": 0., "step_s": step_s,
            "from": end(at, speed), "to": end(next, speed + pull * step_s),
            "omega_rad_s": [0., 0., 0.], "mass_kg": DRY_KG, "inertia_kg_m2": 3e5,
            "reach_m": 7., "lost": [], "parts": [{ "points_m": slab(-3., 3.) }],
        })
    }
    fn vector(v: &Value) -> Vec3 {
        serde_json::from_value(v.clone()).unwrap()
    }
    /// A piece of about a radius in the ring, with nothing larger around it.
    fn target(drift: &Drift, radius_m: f64) -> Piece {
        let file: Value =
            serde_json::from_str(include_str!("../../../../worlds/rings.json")).unwrap();
        let r = file["start_m"].as_f64().unwrap();
        let near = drift.near(Vec3::new(r, 0., 0.), 150., 0.2, 0., 4_000_000);
        let top = |p: &Piece| {
            let wide = |q: &Piece| (q.position_m - p.position_m).xy().norm() < 9. + q.radius_m;
            let over = |q: &Piece| q.position_m.z > p.position_m.z;
            !near.pieces.iter().any(|(_, q)| over(q) && wide(q))
        };
        let size = |p: &Piece| (p.radius_m / radius_m).ln().abs();
        let all = near.pieces.iter().map(|(_, p)| *p).filter(top);
        all.min_by(|a, b| size(a).total_cmp(&size(b))).unwrap()
    }
    /// Falls on a piece from above the ring, a step at a time.
    fn fall(piece: &Piece, speed_m_s: f64, steps: usize) -> (Vec<Value>, Vec3, Vec3) {
        let up = piece.radius_m + 4.;
        let mut at = piece.position_m + Vec3::z() * up;
        let mut speed = piece.velocity_m_s - Vec3::z() * speed_m_s;
        let (mut out, mut loosened) = (vec![], None);
        for i in 0..steps {
            let made = fly(0.02 * i as f64, at, speed, 0.02, loosened.as_ref());
            (at, speed) = (vector(&made["position_m"]), vector(&made["velocity_m_s"]));
            loosened = Some(made["loosened"].clone()).filter(|l| !l.is_null());
            out.push(made);
        }
        (out, at, speed)
    }
    fn state(v: &Value) -> Loosened {
        Loosened::read(v["loosened"].as_str().unwrap()).unwrap()
    }

    #[test]
    fn a_slow_ship_pushes_a_piece_away_and_a_fast_one_breaks_it() {
        let rings = rings().unwrap();
        let piece = target(&rings.drift, 1.5);
        for (speed_m_s, breaks) in [(3., false), (120., true)] {
            let (steps, _, _) = fall(&piece, speed_m_s, if breaks { 6 } else { 90 });
            let struck = |v: &&Value| !v["hits"].as_array().unwrap().is_empty();
            let first = steps.iter().find(struck).expect("no hit");
            let hit = &first["hits"][0];
            assert_eq!(hit["kind"], "ice");
            assert!((hit["speed_m_s"].as_f64().unwrap() / speed_m_s - 1.).abs() < 0.1);
            // The least that two bodies can lose, for the ship's half of it.
            let shared = DRY_KG * piece.mass_kg / (DRY_KG + piece.mass_kg);
            let most = 0.5 * shared * speed_m_s * speed_m_s * SHARE;
            let energy = hit["energy_j"].as_f64().unwrap();
            assert!(
                energy > 0.05 * most && energy <= 1.01 * most,
                "{energy} of {most}"
            );
            let left = state(steps.last().unwrap()).fray;
            assert!(!left.taken.is_empty());
            assert_eq!(left.loose.values().any(|l| l.depth > 0), breaks);
        }
    }

    #[test]
    fn a_worn_mount_releases_its_foil_and_flap_before_the_same_ice_meets_the_hull() {
        let piece = target(&rings().unwrap().drift, 1.5);
        let at = piece.position_m + Vec3::z() * (piece.radius_m + 4.);
        let speed = piece.velocity_m_s - Vec3::z() * 120.;
        let mut input = leg(at, speed, 0.075);
        input["dry_kg"] = json!(DRY_KG);
        // The same box as in fall(), in order of impact: foil, flap, hull.
        input["parts"] = json!([
            {"points_m":slab(0., 3.), "system":"cockpit", "mass_share":98.},
            {"points_m":slab(-3., -2.), "lifting":true, "on":0, "mass_share":1., "release_j_kg":20.},
            {"points_m":slab(-2., 0.), "lifting":true, "on":1, "mass_share":1.}
        ]);
        let mut wear = [harm::Level::default(); 3];
        let cast = |input: &Value| -> Value {
            let out = bump(&input.to_string()).unwrap().unwrap();
            serde_json::from_str(&out).unwrap()
        };
        for damage in [0., 0.04] {
            wear[1].damage = damage;
            input["wear"] = json!(wear);
            let made = cast(&input);
            let hits = made["hits"].as_array().unwrap();
            let capacity = (20. - 400. * damage) * DRY_KG * 0.01;
            assert_eq!(hits[0]["part"], 1);
            assert!((hits[0]["energy_j"].as_f64().unwrap() - capacity).abs() < 1e-7);
            assert!(
                hits.len() >= 2 && hits[1..].iter().all(|h| h["part"] == 0),
                "{hits:?}"
            );
            assert!(hits[1]["fraction"].as_f64() > hits[0]["fraction"].as_f64());
        }
        // The next call gets actual prior wear, even if a legacy lost
        // list was omitted by the recorder.
        wear[1].away = 1;
        wear[2].away = 1;
        input["wear"] = json!(wear);
        assert_eq!(cast(&input)["hits"][0]["part"], 0);
        input["wear"] = json!([wear[0]]);
        assert!(bump(&input.to_string()).is_err());
    }

    #[test]
    fn a_sliding_fracture_limits_the_total_work_on_both_moving_bodies() {
        let path = Path {
            from: Isometry::identity(),
            to: Isometry::identity(),
            velocity: [Vec3::new(70., 4., -120.); 2],
            spin: Vec3::zeros(),
        };
        let touch = strike::Touch {
            fraction: 0.,
            part: 1,
            obstacle: 0,
            point: Point::new(2., -3., -1.),
            normal: Vec3::z(),
            depth_m: 0.,
            speed_m_s: 120.,
        };
        let ship = Bulk {
            mass_kg: DRY_KG,
            inertia_kg_m2: 3e5,
        };
        let response = ship
            .at(&path, &touch)
            .about(Vec3::new(1., 0., 2.), Vec3::new(2.6e5, 4.5e5, 3.3e5));
        let ice = 900.;
        for capacity in [800., 4_000., 5e5] {
            let hit = exchange(&response, touch.speed_m_s, DRY_KG, ice, Some(capacity));
            let recoil = -hit.velocity * (DRY_KG / ice);
            let lost = response.kinetic_j(path.velocity[0], path.spin)
                - response.kinetic_j(path.velocity[0] + hit.velocity, hit.spin)
                - 0.5 * ice * recoil.norm_squared();
            assert!(hit.velocity.x < 0. && hit.velocity.z > 0.);
            assert_eq!(hit.energy_j * SHARE, capacity);
            assert!((lost - hit.energy_j).abs() < 1e-6);
        }
    }

    #[test]
    fn a_blow_keeps_momentum() {
        let rings = rings().unwrap();
        let piece = target(&rings.drift, 1.5);
        let up = piece.radius_m + 2.2;
        let at = piece.position_m + Vec3::z() * up;
        let speed = piece.velocity_m_s - Vec3::z() * 5.;
        let free = rings.drift.look().mu_m3_s2 / at.norm().powi(3) * 0.1;
        for center in [Vec3::zeros(), Vec3::new(2., -1.5, 0.)] {
            let balance = (center.norm() > 0.)
                .then(|| json!({"center":center,"rotational":[2.6e5,4.5e5,3.3e5]}));
            let made = fly_loaded(0., at, speed, 0.1, None, balance);
            assert!(!made["hits"].as_array().unwrap().is_empty());
            let q = serde_json::from_value(made["attitude_xyzw"].clone()).unwrap();
            let turn = gravity_spatial::rotation(q).unwrap();
            let offset = turn * vector(&made["omega_rad_s"]).cross(&center);
            let ship = (vector(&made["velocity_m_s"]) + offset - speed + at * free) * DRY_KG;
            let l = state(&made);
            let pieces: Vec3 = (l.fray.loose.values())
                .map(|l| (l.piece.velocity_m_s - piece.velocity_m_s + at * free) * l.piece.mass_kg)
                .sum();
            assert!(ship.norm() > 1e3);
            assert!(
                (ship + pieces).norm() < 0.01 * ship.norm(),
                "{ship} {pieces}"
            );
        }
    }

    #[test]
    fn a_flight_over_the_ring_costs_nothing() {
        let r = target(&rings().unwrap().drift, 1.).position_m;
        let made = fly(0., r + Vec3::z() * 500., Vec3::new(0., 4000., 0.), 1., None);
        assert!(made["loosened"].is_null());
    }

    #[test]
    fn the_page_gets_what_came_loose_and_not_what_is_gone() {
        let piece = target(&rings().unwrap().drift, 1.5);
        let (steps, at, _) = fall(&piece, 120., 6);
        let text = steps.last().unwrap()["loosened"].as_str().unwrap();
        let from: [f64; 3] = at.into();
        let rows = |l| super::super::pieces(from, 150., 0.12, l).unwrap();
        let (quiet, after) = (rows(None), rows(Some(text)));
        assert!(after.len() > quiet.len());
        // Crumbs carry a mark, and all move slowly past the ship but for the hit ones.
        assert!(after.chunks(16).any(|r| r[15] >= 2.));
        assert!(quiet.chunks(16).all(|r| r[15] < 2.));
        assert!(after.iter().all(|v| v.is_finite()));
        assert!(super::super::pieces(from, 150., 0.12, Some("{}")).is_err());
    }
}
