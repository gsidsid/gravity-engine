//! Air loads on a craft that is given as convex parts. The parts are compiled
//! once and kept by their text, so a caller can send them with every request.
use crate::harm::{Frame, Shape, System};
use gravity_aero::hull::{Block, Condition, HINGES, Hinge, Hull, Loss, Reading};
use gravity_assembly::{Form, Pose};
use gravity_environment::Air;
use gravity_spatial::{Point, Rotation, Vec3, rotation};
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;
use std::cell::{OnceCell, RefCell};
use std::rc::Rc;

pub(crate) const PARTS_LIMIT: usize = 32_768;
/// Designs kept at once. A flight and its forecasts share one.
const KEPT: usize = 4;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Part {
    /// Corners in body axes about the mass centre, +X nose, +Y up, +Z right.
    points_m: Vec<Vec3>,
    /// Thin part that carries lift as a wing or fin.
    #[serde(default)]
    lifting: bool,
    #[serde(default)]
    hinge: Option<Line>,
    /// Attachment parent, independent of mesh export order.
    #[serde(default)]
    on: Option<usize>,
    /// The occupant of this part. Independent of its thermal station.
    system: Option<System>,
    /// Relative dry mass. Omit on every part to infer from exposed area.
    mass_share: Option<f64>,
    /// Work in J per kg at which the mounting bolts shear.
    release_j_kg: Option<f64>,
    /// Relative full-power rating of a propulsion bank.
    thrust_share: Option<f64>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Line {
    /// Both ends of the hinge line. A positive angle turns about the
    /// direction from the first to the second.
    ends_m: [Vec3; 2],
    travel_rad: [f64; 2],
    rate_rad_s: f64,
}

/// What an assist or an autopilot needs to know, for 1 Pa of dynamic pressure
/// in slow flight nose first.
#[derive(Clone, Copy, Serialize)]
struct Summary {
    /// Torque of full stick about each axis.
    reach_m3: Vec3,
    /// Torque that turns the nose back to the wind in pitch and yaw, per radian.
    stiffness_m3: [f64; 2],
    /// Lift and side force per radian while the controls hold the angle.
    slope_m2: [f64; 2],
    /// Lift nose first while the stick holds that angle, for 1 Pa.
    rest_m2: f64,
}

// The wing and pressure laws overlap most strongly between Mach 1.2 and 3.
// A small table of measured control moments gives the pilot assist the
// gain of this particular hull without six extra reads per flight step.
const MACH: [f64; 11] = [1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3., 4., 6., 10., 25.];

// Half the difference between opposing stick commands per unit pressure.
// Cache about a fixed datum. Fuel use shifts the centre of mass, so the
// control computer translates the response to the current centre below.
struct Response {
    moment: Vec3,
    force: [Vec3; 3],
}
impl Response {
    fn about(&self, center: Vec3) -> Vec3 {
        let mut result = self.moment;
        for (axis, force) in self.force.iter().enumerate() {
            result[axis] -= center.cross(force)[axis];
        }
        result
    }
}

type Controls = [OnceCell<Response>; MACH.len()];

struct Remaining {
    loss: Option<Rc<Loss>>,
    servo: Vec<f64>,
    control: Controls,
}

pub(crate) struct Design {
    control: Controls,
    // One alternate table per design. A sequence of fractures or changes
    // in actuator health cannot accumulate an unbounded history.
    remaining: RefCell<Option<Remaining>>,
    hull: Hull,
    pub frame: Frame,
    hinges: Vec<Hinge>,
    /// Points at the tail, middle and nose, and at both sides.
    probes: [Vec3; 5],
    summary: Summary,
    /// The parts that were last seen missing, and what the air finds without them.
    bare: RefCell<Option<(Vec<usize>, Rc<Loss>)>>,
    // A group keeps its exposed faces until it breaks again. Keep these
    // separate so debris sampling does not evict the parent every step.
    detached: RefCell<Vec<(u32, Loss)>>,
}

thread_local! {
    static KNOWN: RefCell<Vec<(String, Rc<Design>)>> = const { RefCell::new(vec![]) };
}

pub(crate) fn design(text: &str) -> Result<Rc<Design>, String> {
    let known = KNOWN.with_borrow_mut(|list| {
        let i = list.iter().position(|(key, _)| key == text)?;
        let found = list.remove(i);
        list.push(found);
        Some(list.last()?.1.clone())
    });
    if let Some(found) = known {
        return Ok(found);
    }
    if text.len() > PARTS_LIMIT {
        return Err("oversize airframe".into());
    }
    let parts = serde_json::from_str(text).map_err(|e| e.to_string())?;
    let made = Rc::new(Design::new(parts)?);
    KNOWN.with_borrow_mut(|list| {
        if list.len() >= KEPT {
            list.remove(0);
        }
        list.push((text.into(), made.clone()));
    });
    Ok(made)
}

impl Part {
    fn block(self, id: u32) -> Result<Block, String> {
        let count = self.points_m.len();
        let near = |v: &Vec3| v.iter().all(|x| x.abs() <= 100.);
        if !(4..=128).contains(&count) || !self.points_m.iter().all(near) {
            return Err("an airframe part needs 4 to 128 points within 1 km".into());
        }
        let middle = self.points_m.iter().sum::<Vec3>() / count as f64;
        let hinge = self
            .hinge
            .map(|h| {
                let line = h.ends_m[1] - h.ends_m[0];
                Ok::<_, String>(Hinge {
                    pivot_m: h.ends_m[0],
                    axis: line.try_normalize(1e-3).ok_or("hinge line too short")?,
                    travel_rad: h.travel_rad,
                    rate_rad_s: h.rate_rad_s,
                    mix: None,
                })
            })
            .transpose()?;
        let points = self.points_m.iter().map(|p| Point::from(p - middle));
        Ok(Block {
            id,
            pose: Pose::translation(middle.x, middle.y, middle.z),
            half_extents_m: Vec3::repeat(1.),
            form: Some(Form::Convex {
                vertices_m: points.collect(),
            }),
            lifting: self.lifting,
            hinge,
        })
    }
}

impl Design {
    fn new(parts: Vec<Part>) -> Result<Self, String> {
        if !(1..=32).contains(&parts.len()) {
            return Err("an airframe needs 1 to 32 parts".into());
        }
        // Exports may append a new parent (e.g. a nacelle) without
        // renumbering old parts in flight records and saved damage.
        for i in 0..parts.len() {
            let mut walk = Some(i);
            let mut visited = 0u32;
            while let Some(j) = walk {
                if j >= parts.len() || visited & (1 << j) != 0 {
                    return Err("unknown or cyclic attachment parent".into());
                }
                visited |= 1 << j;
                walk = parts[j].on;
            }
        }
        if parts.iter().any(|p| p.mass_share.is_some())
            && !parts
                .iter()
                .all(|p| p.mass_share.is_some_and(|w| (1e-9..=1e9).contains(&w)))
        {
            return Err("supply positive mass shares for every part or none".into());
        }
        if parts.iter().any(|p| {
            p.release_j_kg
                .is_some_and(|j| p.on.is_none() || !(1.0..400.).contains(&j))
                || p.thrust_share.is_some_and(|w| {
                    p.system != Some(System::Engine) || !(1e-9..=1e12).contains(&w)
                })
        }) {
            return Err("invalid mount strength or engine rating".into());
        }
        let shapes = parts.iter().map(|p| Shape {
            points_m: p.points_m.clone(),
            foil: p.lifting,
            on: p.on,
            system: p.system,
            mass_share: p.mass_share,
            release_j_kg: p.release_j_kg,
            thrust_share: p.thrust_share,
        });
        let shapes = shapes.collect();
        let blocks: Vec<Block> = parts
            .into_iter()
            .zip(1..)
            .map(|(p, id)| p.block(id))
            .collect::<Result<_, _>>()?;
        let mut hinges: Vec<Hinge> = blocks.iter().filter_map(|b| b.hinge).collect();
        if hinges.len() > HINGES {
            return Err("too many control surfaces".into());
        }
        let hull = Hull::compile(blocks)?;
        for (h, mix) in hinges.iter_mut().zip(hull.mixes(Vec3::zeros())?) {
            h.mix = Some(mix);
        }
        let [rear, front] = hull.ends();
        let middle = 0.5 * (rear + front);
        let side = |out: f64| {
            let far = hull.patches().iter().map(|p| out * p.at_m.z);
            Vec3::new(middle.x, middle.y, out * far.fold(f64::MIN, f64::max))
        };
        let mut made = Self {
            control: Default::default(),
            remaining: Default::default(),
            probes: [rear, middle, front, side(-1.), side(1.)],
            hinges,
            frame: Frame::new(&hull, shapes),
            hull,
            summary: Summary {
                reach_m3: Vec3::zeros(),
                stiffness_m3: [0.; 2],
                slope_m2: [0.; 2],
                rest_m2: 0.,
            },
            bare: RefCell::default(),
            detached: RefCell::default(),
        };
        made.summary = made.measure()?;
        Ok(made)
    }

    fn measure(&self) -> Result<Summary, String> {
        const SMALL: f64 = 0.05;
        let still = Air {
            density_kg_m3: 1.2,
            sound_m_s: 340.,
            temperature_k: 288.,
            velocity_m_s: Vec3::zeros(),
            until_us: i64::MAX,
        };
        let read = |flow: Vec3, stick: Vec3| {
            let turns: Vec<f64> = self.hinges.iter().map(|h| h.target(stick)).collect();
            let r = self.read(
                [still; 5],
                flow * 100.,
                Vec3::zeros(),
                &turns,
                None,
                Vec3::zeros(),
            )?;
            let q = r.dynamic_pressure_pa;
            Ok::<_, String>((r.load.force_n / q, r.load.torque_nm / q))
        };
        let ahead = |stick: Vec3| read(Vec3::x(), stick);
        let mut reach_m3 = Vec3::zeros();
        let mut moved = [Vec3::zeros(); 3];
        for i in 0..3 {
            let mut stick = Vec3::zeros();
            stick[i] = 1.;
            let (a, b) = (ahead(stick)?, ahead(-stick)?);
            moved[i] = 0.5 * (a.0 - b.0);
            reach_m3[i] = 0.5 * (a.1 - b.1)[i];
        }
        let mut stiffness_m3 = [0.; 2];
        let mut slope_m2 = [0.; 2];
        // Nose up and nose left, seen as flow from below and from the right.
        for (k, (from, axis)) in [(-Vec3::y(), 2), (Vec3::z(), 1)].into_iter().enumerate() {
            let at = |s: f64| {
                let flow = Vec3::x() * SMALL.cos() + from * (s * SMALL.sin());
                read(flow, Vec3::zeros())
            };
            let (a, b) = (at(1.)?, at(-1.)?);
            let force = (a.0 - b.0).dot(&-from) / (2. * SMALL);
            let torque = (a.1 - b.1)[axis] / (2. * SMALL);
            stiffness_m3[k] = -torque;
            // Deflection that holds the angle, and the lift that it costs.
            let hold = if reach_m3[axis] > 1e-6 {
                -torque / reach_m3[axis]
            } else {
                0.
            };
            slope_m2[k] = force + hold * moved[axis].dot(&-from);
        }
        let rest = ahead(Vec3::zeros())?;
        let hold = if reach_m3.z > 1e-6 {
            -rest.1.z / reach_m3.z
        } else {
            0.
        };
        Ok(Summary {
            rest_m2: rest.0.y + hold * moved[2].y,
            reach_m3,
            stiffness_m3,
            slope_m2,
        })
    }

    /// Full-stick moment per Pa, nose first. This is used for control
    /// allocation only. The actual moment always comes from the moving
    /// parts in the local flow, including any loss or damage.
    fn reach(
        &self,
        mach: f64,
        loss: Option<&Rc<Loss>>,
        servo: &[f64],
        center: Vec3,
    ) -> Result<Vec3, String> {
        let altered = loss.is_some() || servo.iter().any(|&x| x < 1.) || center != Vec3::zeros();
        if !altered && mach <= MACH[0] {
            return Ok(self.summary.reach_m3);
        }
        if !servo.is_empty() && servo.iter().all(|&x| x == 0.) {
            return Ok(Vec3::zeros());
        }
        let mut cache = self.remaining.borrow_mut();
        let table = if altered {
            let same = cache.as_ref().is_some_and(|row| {
                let same_parts = match (loss, &row.loss) {
                    (Some(current), Some(old)) => Rc::ptr_eq(current, old),
                    (None, None) => true,
                    _ => false,
                };
                same_parts && row.servo == servo
            });
            if !same {
                *cache = Some(Remaining {
                    loss: loss.cloned(),
                    servo: servo.to_vec(),
                    control: Default::default(),
                });
            }
            &cache.as_ref().unwrap().control
        } else {
            &self.control
        };
        let node = |i: usize| {
            if i == 0 && !altered {
                return Ok::<_, String>(self.summary.reach_m3);
            }
            if let Some(r) = table[i].get() {
                return Ok(r.about(center));
            }
            let air = Air {
                density_kg_m3: 1.2,
                sound_m_s: 340.,
                temperature_k: 288.,
                velocity_m_s: Vec3::zeros(),
                until_us: i64::MAX,
            };
            let sample = |stick: Vec3| {
                let mut turns = [0.; HINGES];
                for (k, h) in self.hinges.iter().enumerate() {
                    turns[k] = h.target(stick) * servo.get(k).copied().unwrap_or(1.);
                }
                let speed = Vec3::x()
                    * if i == 0 {
                        100.
                    } else {
                        air.sound_m_s * MACH[i]
                    };
                let r = self.read(
                    [air; 5],
                    speed,
                    Vec3::zeros(),
                    &turns[..self.hinges.len()],
                    loss.map(|r| r.as_ref()),
                    Vec3::zeros(),
                )?;
                Ok::<_, String>((
                    r.load.torque_nm / r.dynamic_pressure_pa,
                    r.load.force_n / r.dynamic_pressure_pa,
                ))
            };
            let mut response = Response {
                moment: Vec3::zeros(),
                force: [Vec3::zeros(); 3],
            };
            for axis in 0..3 {
                let mut stick = Vec3::zeros();
                stick[axis] = 1.;
                let (plus, minus) = (sample(stick)?, sample(-stick)?);
                response.moment[axis] = 0.5 * (plus.0 - minus.0)[axis];
                response.force[axis] = 0.5 * (plus.1 - minus.1);
            }
            Ok(table[i].get_or_init(|| response).about(center))
        };
        if mach <= MACH[0] {
            return node(0);
        }
        let i = MACH.partition_point(|&m| m < mach).min(MACH.len() - 1);
        let fraction = ((mach - MACH[i - 1]) / (MACH[i] - MACH[i - 1])).min(1.);
        Ok(node(i - 1)?.lerp(&node(i)?, fraction))
    }

    /// What the air finds without these parts.
    fn without(&self, lost: Vec<usize>) -> Result<Option<Rc<Loss>>, String> {
        if lost.is_empty() {
            return Ok(None);
        }
        if lost.iter().any(|&i| i >= self.frame.count()) {
            return Err("unknown part broke off".into());
        }
        let mut bare = self.bare.borrow_mut();
        if let Some((_, loss)) = bare.as_ref().filter(|(known, _)| *known == lost) {
            return Ok(Some(loss.clone()));
        }
        let loss = Rc::new(
            self.hull
                .lose(&lost.iter().map(|&i| i as u32 + 1).collect()),
        );
        *bare = Some((lost, loss.clone()));
        Ok(Some(loss))
    }

    /// The intact part geometry with everything *except* this group gone.
    /// This exposes the fracture faces and retains lift, stall and the
    /// velocity due to spin about the new mass centre. Body axes throughout.
    pub(crate) fn detached_load(
        &self,
        parts: &[usize],
        center_m: Vec3,
        mut air: Air,
        relative_m_s: Vec3,
        spin_rad_s: Vec3,
    ) -> Result<(Vec3, Vec3), String> {
        let n = self.frame.count();
        if parts.is_empty() || parts.iter().any(|&i| i >= n) {
            return Err("unknown detached airframe part".into());
        }
        let mask = parts.iter().fold(0u32, |bits, &i| bits | (1u32 << i));
        let mut cache = self.detached.borrow_mut();
        let index = cache
            .iter()
            .position(|(known, _)| *known == mask)
            .unwrap_or_else(|| {
                let missing = (0..n)
                    .filter(|&i| mask & (1u32 << i) == 0)
                    .map(|i| i as u32 + 1)
                    .collect();
                if cache.len() == n {
                    cache.remove(0);
                }
                cache.push((mask, self.hull.lose(&missing)));
                cache.len() - 1
            });
        air.velocity_m_s = Vec3::zeros();
        let now = Condition {
            loss: Some(&cache[index].1),
            turns_rad: &[],
        };
        let load = self
            .hull
            .read([&air; 3], relative_m_s, spin_rad_s, center_m, now)?
            .load;
        if !load.force_n.norm().is_finite() || !load.torque_nm.norm().is_finite() {
            return Err("invalid detached air load".into());
        }
        Ok((load.force_n, load.torque_nm))
    }

    /// Force and torque in body axes, for air at the probes in the same axes.
    fn read(
        &self,
        air: [Air; 5],
        velocity: Vec3,
        spin: Vec3,
        turns_rad: &[f64],
        loss: Option<&Loss>,
        center: Vec3,
    ) -> Result<Reading, String> {
        let [rear, middle, front, left, right] = air;
        // Air that rises on one side and sinks on the other rolls the craft
        // like a spin the other way.
        let width = (self.probes[4].z - self.probes[3].z).max(1e-3);
        let curl = (right.velocity_m_s.y - left.velocity_m_s.y) / width;
        let now = Condition { loss, turns_rad };
        self.hull.read(
            [&rear, &middle, &front],
            velocity,
            spin + Vec3::x() * curl,
            center,
            now,
        )
    }
}

/// Parts of a craft and the attitude that it is flown at.
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Input {
    #[serde(default)]
    center_m: Vec3,
    #[serde(default)]
    servo: Vec<f64>,
    /// Blend in the equivalent blunt forebody during entry. A general
    /// airframe does not carry the Kestrel's entry panel.
    #[serde(default)]
    entry_panel: bool,
    attitude_xyzw: [f64; 4],
    omega_rad_s: [f64; 3],
    /// Requested torque about body +X nose, +Y up, +Z right, -1 to 1.
    stick: [f64; 3],
    inertia_kg_m2: f64,
    parts: Box<RawValue>,
    /// Present angle of each hinged part in the order of the parts. Without
    /// it they start where the stick asks them to be.
    #[serde(default)]
    flaps_rad: Option<Vec<f64>>,
    /// Parts that broke off, by their place in `parts`.
    #[serde(default)]
    lost: Vec<usize>,
}

#[derive(Serialize)]
pub(crate) struct Loads {
    flaps_rad: Vec<f64>,
    /// Available full-stick torque per Pa at the measured Mach number.
    reach_m3: Vec3,
    /// Mean over the step, body axes. Pass it to `steer`.
    air_rad_s2: [f64; 3],
    /// Angle of attack and of slip. Both are zero nose first.
    angle_rad: [f64; 2],
    /// Force across the flow, and against it.
    lift_n: f64,
    drag_n: f64,
}

pub(crate) struct Airframe {
    center_m: Vec3,
    servo: Vec<f64>,
    pub entry_panel: bool,
    design: Rc<Design>,
    attitude: Rotation,
    omega: Vec3,
    stick: Vec3,
    inertia: f64,
    flaps_rad: Vec<f64>,
    loss: Option<Rc<Loss>>,
}

impl Airframe {
    pub fn new(q: Input, nose: Vec3) -> Result<Self, String> {
        let attitude = rotation(q.attitude_xyzw)?;
        if !(1. ..=1e12).contains(&q.inertia_kg_m2)
            || !q.omega_rad_s.iter().all(|v| v.abs() <= 30.)
            || !q.stick.iter().all(|v| (-1. ..=1.).contains(v))
            || (attitude * Vec3::x() - nose).norm() > 0.2
        {
            return Err("airframe attitude, stick or inertia outside limits".into());
        }
        let design = design(q.parts.get())?;
        if q.center_m.norm() > 100.
            || !q.servo.is_empty()
                && (q.servo.len() != design.hinges.len()
                    || q.servo.iter().any(|s| !(0. ..=1.).contains(s)))
        {
            return Err("invalid mass centre or hinge reserve".into());
        }
        let stick = Vec3::from(q.stick);
        let targets = || {
            design
                .hinges
                .iter()
                .enumerate()
                .map(|(k, h)| h.target(stick) * q.servo.get(k).copied().unwrap_or(1.))
                .collect()
        };
        let flaps_rad: Vec<f64> = q.flaps_rad.unwrap_or_else(targets);
        if flaps_rad.len() != design.hinges.len() || flaps_rad.len() > HINGES {
            return Err("one angle is needed for each hinged part".into());
        }
        for (h, a) in design.hinges.iter().zip(&flaps_rad) {
            if !(h.travel_rad[0]..=h.travel_rad[1]).contains(a) {
                return Err("hinged part outside its travel".into());
            }
        }
        Ok(Self {
            entry_panel: q.entry_panel,
            center_m: q.center_m,
            servo: q.servo,
            attitude,
            omega: q.omega_rad_s.into(),
            stick,
            inertia: q.inertia_kg_m2,
            flaps_rad,
            loss: design.without(q.lost)?,
            design,
        })
    }

    pub fn flaps(&self, elapsed: f64) -> Vec<f64> {
        let hinges = self.design.hinges.iter().zip(&self.flaps_rad);
        hinges
            .enumerate()
            .map(|(i, (h, &a))| {
                let drive = self.servo.get(i).copied().unwrap_or(1.);
                let reach = h.rate_rad_s * elapsed * drive;
                a + (h.target(self.stick) * drive - a).clamp(-reach, reach)
            })
            .collect()
    }

    /// The caller turns the craft after this step, so the rate is held in it.
    fn attitude(&self, elapsed: f64) -> Rotation {
        self.attitude * Rotation::from_scaled_axis(self.omega * elapsed)
    }

    /// Places to read the air at, from the mass centre in the axes of the
    /// flight.
    pub fn probes(&self, elapsed: f64) -> [Vec3; 5] {
        let turn = self.attitude(elapsed);
        self.design.probes.map(|p| turn * (p - self.center_m))
    }

    /// Force in the axes of the flight and torque in body axes.
    pub fn read(
        &self,
        velocity: Vec3,
        elapsed: f64,
        air: [Air; 5],
        entry: Option<(f64, Vec3)>,
    ) -> Result<(Vec3, Vec3), String> {
        let turn = self.attitude(elapsed);
        let air = air.map(|a| Air {
            velocity_m_s: turn.inverse_transform_vector(&a.velocity_m_s),
            ..a
        });
        let velocity = turn.inverse_transform_vector(&velocity);
        let flaps = self.flaps(elapsed);
        let r = self.design.read(
            air,
            velocity,
            self.omega,
            &flaps,
            self.loss.as_deref(),
            self.center_m,
        )?;
        let (mut force, mut torque) = (turn * r.load.force_n, r.load.torque_nm);
        if let Some((share, panel)) = entry {
            // Replace only the *neutral* load. The correction is the
            // difference made by the shield, not another layer of drag.
            // The moving hinges, rotational damping, gusts and lost parts
            // retain their own measured differences at every Mach number.
            let neutral = self.design.read(
                [air[1]; 5],
                velocity,
                Vec3::zeros(),
                &[],
                None,
                self.center_m,
            )?;
            force += (panel - turn * neutral.load.force_n) * share;
            torque -= neutral.load.torque_nm * share;
        }
        if !force.norm().is_finite() || !torque.norm().is_finite() {
            return Err("airframe load overflow".into());
        }
        Ok((force, torque))
    }

    pub fn most_force_n(&self, density_kg_m3: f64, speed_m_s: f64) -> f64 {
        self.design.hull.most_force_n(density_kg_m3, speed_m_s)
    }

    /// `flow` is the velocity through the air and `torque` the mean in body
    /// axes.
    pub fn loads(
        &self,
        elapsed: f64,
        flow: Vec3,
        sound_m_s: f64,
        force: Vec3,
        torque: Vec3,
    ) -> Result<Loads, String> {
        let along = flow.try_normalize(1e-9).unwrap_or_else(Vec3::zeros);
        let drag = -force.dot(&along);
        let v = self.attitude(elapsed).inverse_transform_vector(&flow);
        Ok(Loads {
            reach_m3: self.design.reach(
                flow.norm() / sound_m_s,
                self.loss.as_ref(),
                &self.servo,
                self.center_m,
            )?,
            flaps_rad: self.flaps(elapsed),
            air_rad_s2: (torque / self.inertia).into(),
            angle_rad: [(-v.y).atan2(v.x), v.z.atan2(v.x)],
            lift_n: (force + along * drag).norm(),
            drag_n: drag,
        })
    }
}

/// Compile the parts of a craft and describe how the air holds and steers it.
pub(super) fn run(input: &str) -> Result<String, String> {
    // Share Parry's exact convex mass integrals with the control mixer.
    // Only compiled once per design, never a vertex pass in the pilot loop.
    let design = design(input)?;
    let parts = crate::planet::solid::hull(input)?;
    let mut centers = Vec::new();
    let mut inertia = Vec::new();
    for part in parts.iter() {
        let mut mass = part.shape.mass_properties(1.);
        mass.set_mass(1., true);
        centers.push(mass.local_com.coords);
        inertia.push(mass.reconstruct_inertia_matrix().diagonal());
    }
    #[derive(Serialize)]
    struct Description {
        #[serde(flatten)]
        summary: Summary,
        centers_m: Vec<Vec3>,
        gyration_m2: Vec<Vec3>,
    }
    serde_json::to_string(&Description {
        summary: design.summary,
        centers_m: centers,
        gyration_m2: inertia,
    })
    .map_err(|e| e.to_string())
}
