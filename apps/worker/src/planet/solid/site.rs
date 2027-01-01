//! Surveyed solids for one accepted flight step. Cast once along the
//! entire remaining path, even when loose bodies need many short legs.
//! Only an impulse on the piloted hull can invalidate that forecast.
use super::*;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Site {
    pub structures: bool,
    pub rocks: Vec<[u32; 2]>,
}

pub(crate) struct FlightLeg {
    pub time_s: f64,
    pub step_s: f64,
    pub from: End,
    pub to: End,
    pub omega_rad_s: Vec3,
    pub bulk: Bulk,
    pub balance: Option<Balance>,
}

enum Forecast {
    Unchecked,
    Clear,
    Contact(strike::Touch, Thing),
}

pub(crate) struct Survey {
    world: Rc<World>,
    buildings: bool,
    built: Vec<Obstacle>,
    rocks: usize,
    things: Vec<Thing>,
    obstacles: Vec<Obstacle>,
    trees: Vec<Tree>,
    standing: Vec<usize>,
    shortcut: bool,
    pub felled: Vec<Felled>,
    pub(super) turn: Rotation,
    pub(super) path: Path,
    pub(super) motion: Motion,
    bulk: Bulk,
    duration: f64,
    left: f64,
    count: usize,
    forecast: Forecast,
}

pub(crate) struct Impact {
    pub hit: Hit,
    pub(super) thing: Thing,
    /// Changes to the inertial path, in flight axes.
    pub impulse: (Vec3, Vec3),
    pub shift: Vec3,
}

impl Survey {
    pub(crate) fn nearby(
        w: Rc<World>,
        site: Site,
        leg: FlightLeg,
        packed: &[f64],
    ) -> Result<Self, String> {
        if !leg.from.surveyed() || !leg.to.surveyed() {
            return Err("contact request outside limits".into());
        }
        Self::new(w, site, leg, unpack(packed)?, true)
    }

    pub(super) fn new(
        w: Rc<World>,
        site: Site,
        q: FlightLeg,
        trees: Vec<Tree>,
        shortcut: bool,
    ) -> Result<Self, String> {
        if site.rocks.len() + trees.len() > 512 {
            return Err("contact request outside limits".into());
        }
        let mut things = vec![];
        let mut obstacles = vec![];
        if !site.rocks.is_empty() {
            ROCKS.with_borrow_mut(|slot| {
                let kept = slot.as_mut().filter(|r| r.world == w.key);
                let kept = kept.ok_or("ask for the rocks of this world first")?;
                for (i, &[low, high]) in site.rocks.iter().enumerate() {
                    let key = u64::from(low) | u64::from(high) << 32;
                    let (rock, made) = kept.known.get_mut(&key).ok_or("unknown rock")?;
                    if made.is_none() {
                        *made = Some(rock.obstacle()?);
                    }
                    obstacles.extend(made.clone());
                    things.push(Thing::Rock(i, rock.width()));
                }
                Ok::<_, String>(())
            })?;
        }
        let chart = Chart::new(&w, q.from.position_m, q.time_s);
        let turned = |e: &End| {
            let [x, y, z, s] = e.attitude_xyzw;
            chart.turn * Rotation::new_normalize(nalgebra::Quaternion::new(s, x, y, z))
        };
        let pose = |e: &End, later| {
            Isometry::from_parts(chart.place(e.position_m, later).into(), turned(e))
        };
        let path = Path {
            from: pose(&q.from, 0.),
            to: pose(&q.to, q.step_s),
            velocity: [chart.motion(&q.from), chart.motion(&q.to)],
            spin: turned(&q.from) * q.omega_rad_s,
        };
        let motion = Motion::new(&path, q.omega_rad_s, q.balance);
        Ok(Self {
            turn: chart.turn,
            buildings: site.structures && w.key.port,
            world: w,
            built: vec![],
            rocks: obstacles.len(),
            things,
            obstacles,
            standing: (0..trees.len()).collect(),
            trees,
            shortcut,
            felled: vec![],
            path,
            motion,
            bulk: q.bulk,
            duration: q.step_s,
            left: q.step_s,
            count: 0,
            forecast: Forecast::Unchecked,
        })
    }

    fn cast(&mut self, parts: &[Part]) -> Result<Forecast, String> {
        if self.count >= BLOWS {
            return Ok(Forecast::Clear);
        }
        let wall = if self.buildings {
            structures(&self.world, parts, &self.path, &mut self.built)?
        } else {
            None
        };
        if !self.trees.is_empty() {
            // Each forecast keeps the rocks, then only the stems within
            // reach. A wall, rock, tree or debris impulse can put a
            // previously clear stem in the path, so start from the full
            // standing order again after every change of course.
            self.things.truncate(self.rocks);
            self.obstacles.truncate(self.rocks);
            // Use contact's conservative bound for each rotating part.
            // A wingtip should not widen the entire fuselage.
            let bounds = self.shortcut.then(|| {
                parts
                    .iter()
                    .map(|part| part.swept_bounds(&self.path))
                    .collect::<Vec<_>>()
            });
            let mut near = Vec::new();
            for &i in &self.standing {
                let tree = &self.trees[i];
                if let Some(bounds) = &bounds
                    && !near_trunk(&self.world, bounds, tree)?
                {
                    continue;
                }
                self.things.push(Thing::Trunk(i));
                near.push(tree);
            }
            if !near.is_empty() {
                TRUNKS.with_borrow_mut(|prior| {
                    plant(
                        &self.world,
                        near,
                        prior,
                        &mut self.obstacles,
                        TRUNK_SEGMENTS,
                    )
                })?;
            }
        }
        let other = if self.obstacles.is_empty() {
            None
        } else {
            strike::first(parts, &self.path, &self.obstacles)
        };
        Ok(match (wall, other) {
            (Some(t), other) if other.is_none_or(|o| t.fraction <= o.fraction) => {
                Forecast::Contact(t, Thing::Structure(t.obstacle))
            }
            (_, Some(t)) => Forecast::Contact(t, self.things[t.obstacle]),
            _ => Forecast::Clear,
        })
    }

    fn fraction(&self, t: &strike::Touch) -> f64 {
        if self.duration == 0. {
            0.
        } else {
            (1. - self.left / self.duration * (1. - t.fraction)).clamp(0., 1.)
        }
    }

    /// Seconds from the start of the accepted step, including previous blows.
    pub(crate) fn next(&mut self, parts: &[Part]) -> Result<Option<f64>, String> {
        if matches!(self.forecast, Forecast::Unchecked) {
            self.forecast = self.cast(parts)?;
        }
        Ok(match &self.forecast {
            Forecast::Contact(t, _) => Some(self.duration * self.fraction(t)),
            _ => None,
        })
    }

    /// A loose body hit the ship before the predicted static contact.
    pub(crate) fn redirect(&mut self, dv: Vec3, dw: Vec3, rest: f64) {
        let rest = rest.min(self.left);
        let f = if self.left == 0. {
            0.
        } else {
            1. - rest / self.left
        };
        self.path.from = self.path.at(f);
        self.path.velocity[0] = self.path.velocity(f);
        self.motion.apply(
            &mut self.path,
            (self.turn * dv, self.turn * dw),
            rest,
            Vec3::zeros(),
        );
        self.left = rest;
        self.forecast = Forecast::Unchecked;
    }

    /// Consume the blow just selected by next(), then recast after the
    /// caller updates the surviving hull and its joints.
    pub(crate) fn accept(&mut self, joints: Option<&Joints>) -> Impact {
        let Forecast::Contact(t, thing) = self.forecast else {
            unreachable!("no surveyed contact selected");
        };
        self.forecast = Forecast::Unchecked;
        self.count += 1;
        let (limit, width_m) = match thing {
            Thing::Rock(_, width) => (None, width),
            Thing::Structure(i) => (
                None,
                self.built[i].shape.compute_local_aabb().extents().min(),
            ),
            Thing::Trunk(i) => {
                let foot = self.obstacles[t.obstacle].place.translation.vector;
                let wide = width(&self.trees[i], t.point.y - foot.y);
                (Some(breaks_j(wide)), wide)
            }
        };
        let response = self.motion.response(self.bulk, &self.path, &t);
        let mut falls = limit.is_some_and(|e| response.closing_j() > e);
        let mut blow = response.blow(limit.filter(|_| falls), FRICTION);
        let here = self.path.at(t.fraction);
        let body = |v: Vec3| here.rotation.inverse_transform_vector(&v);
        let normal = body(t.normal);
        let share = if matches!(thing, Thing::Trunk(_)) {
            SHARE
        } else {
            1.
        };
        let mut energy_j = blow.energy_j * share;
        let mut broke = false;
        if let Some(cap) = joints.and_then(|j| j.limit(t.part, normal))
            && energy_j >= cap
            && energy_j > 0.
        {
            fracture(&response, &mut blow, cap / share);
            energy_j = cap;
            broke = true;
            falls = false;
        }
        let hit = Hit {
            fraction: self.fraction(&t),
            part: t.part,
            at_m: body(t.point.coords - here.translation.vector),
            normal,
            speed_m_s: t.speed_m_s,
            energy_j,
            width_m,
            kind: thing.name().0,
        };
        // What is left of the step goes on with the new motion.
        let rest = self.left * (1. - t.fraction);
        let away = if t.depth_m > 0.01 && !falls && !broke {
            t.normal * (0.2 * t.depth_m).min(0.05)
        } else {
            Vec3::zeros()
        };
        self.path.from = here;
        self.path.velocity[0] = self.path.velocity(t.fraction);
        self.motion
            .apply(&mut self.path, (blow.velocity, blow.spin), rest, away);
        self.left = rest;
        if let (true, Thing::Trunk(i)) = (falls, thing) {
            let way = nalgebra::Vector2::new(-t.normal.x, -t.normal.z);
            let way = way.try_normalize(1e-9).unwrap_or(nalgebra::Vector2::x());
            self.felled.push(Felled {
                id: self.trees[i].id,
                way: way.into(),
                speed_m_s: t.speed_m_s,
            });
            // Match the unfiltered obstacle list's swap order even when
            // the last tree was out of reach. Exact ties depend on it.
            let slot = self.standing.iter().position(|&tree| tree == i).unwrap();
            self.standing.swap_remove(slot);
        }
        let back = |v: Vec3| self.turn.inverse_transform_vector(&v);
        Impact {
            hit,
            thing,
            impulse: (back(blow.velocity), back(blow.spin)),
            shift: back(away),
        }
    }
}
