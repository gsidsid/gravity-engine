//! How craft in one region look from another, whose clock may differ.
use super::*;
use breakup::{Debris, Wreck};
use damage::{Record, Wear};
use gravity_fleet::Outside;
use gravity_spatial::Rotation;

/// All that the other regions of a world need of this one to show its craft. A server
/// can send it to another machine. It holds every craft, also those that no pilot may
/// see, so it must never reach a client.
#[derive(Clone, Serialize, Deserialize)]
pub struct Outline {
    now: i64,
    orbit: Reference,
    /// Few craft differ in their frame, so each one only has a place in this list.
    frames: Vec<String>,
    /// By ascending number.
    craft: Vec<Craft>,
    /// Only of craft that were harmed.
    damage: BTreeMap<u64, Harm>,
    /// Each with the ship that it goes along with when that leaves.
    wrecks: BTreeMap<u64, (Wreck, u64)>,
    debris: Vec<Debris>,
}
/// The damage of one craft.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Harm {
    pub record: Record,
    /// It has failed.
    pub lost: bool,
    /// The center of mass in the frame of the design, once parts have broken off.
    pub center_m: Option<Point>,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
struct Craft {
    id: u64,
    r_m: [f64; 3],
    v_m_s: [f64; 3],
    orientation: Rotation,
    spin: Vec3,
    radius_m: f32,
    design: u64,
    beacon_w: f64,
    frame: u16,
    grounded: bool,
}
impl<W: Wear> Space<W> {
    /// Refused for a world around a body, which stays in one region.
    pub fn outline(&self) -> Result<Outline, String> {
        W::empty()?;
        let mut frames: Vec<String> = vec![];
        let mut craft = Vec::with_capacity(self.fleet.ships.len());
        for (&id, ship) in &self.fleet.ships {
            let body = ship.vehicle.state()?;
            let name = &ship.vehicle.frame;
            let frame = match frames.iter().position(|f| f == name) {
                Some(place) => place,
                None => {
                    frames.push(name.clone());
                    frames.len() - 1
                }
            };
            let rig = self.rigs.get(&id).ok_or("missing equipment")?;
            craft.push(Craft {
                id,
                r_m: body.r_m.into(),
                v_m_s: body.v_m_s.into(),
                orientation: rig.orientation,
                spin: rig.spin,
                radius_m: self.radius_m(id).unwrap_or_default() as f32,
                design: rig.hardware,
                beacon_w: ship.beacon_w,
                frame: u16::try_from(frame).map_err(|_| "too many frames")?,
                grounded: self.is_grounded(id),
            });
        }
        Ok(Outline {
            now: self.now(),
            orbit: self.reference,
            frames,
            craft,
            damage: self
                .rigs
                .keys()
                .filter_map(|&id| Some((id, self.harm(id)?)))
                .collect(),
            wrecks: self.followers()?,
            debris: self.debris().cloned().collect(),
        })
    }
    /// `None` if it was never harmed.
    pub fn harm(&self, id: u64) -> Option<Harm> {
        let record = self.wear.damage()?.ship(id)?.clone();
        let broken = record.broken();
        Some(Harm {
            record,
            lost: self.rigs.get(&id)?.failed,
            center_m: self.center_of_mass(id).filter(|_| broken),
        })
    }
    fn followers(&self) -> Result<BTreeMap<u64, (Wreck, u64)>, String> {
        let Some(all) = self.wear.damage().map(|d| d.wreckage().wrecks()) else {
            return Ok(BTreeMap::new());
        };
        if all.is_empty() {
            return Ok(BTreeMap::new());
        }
        let with = self.follows(&[])?;
        let wrecks = all.iter();
        Ok(wrecks
            .map(|(&id, w)| (id, (w.clone(), with[&id])))
            .collect())
    }
    fn debris(&self) -> impl Iterator<Item = &Debris> {
        let all = self.wear.damage().into_iter();
        all.flat_map(|d| d.wreckage().debris(i64::MIN))
    }
    /// All pieces in this region.
    pub fn wreckage(&self) -> Vec<Fragment<'_>> {
        let wrecks = self.wear.damage().map(|d| d.wreckage().wrecks());
        let wrecks = wrecks.into_iter().flatten().map(|(&id, w)| (id, w));
        fragments(wrecks, self.debris(), self.now(), self.reference.mu)
    }
}
/// Debris falls freely since it left.
fn fragments<'a>(
    wrecks: impl Iterator<Item = (u64, &'a Wreck)>,
    debris: impl Iterator<Item = &'a Debris>,
    now: i64,
    mu: f64,
) -> Vec<Fragment<'a>> {
    let wrecks = wrecks.map(|(id, w)| Fragment {
        id: Some(id),
        of: Piece::Wreck(w),
        now: Pose {
            body: w.body,
            orientation: w.orientation,
            spin: w.spin,
        },
        here: true,
    });
    let debris = debris.filter_map(|d| {
        let since = (now - d.at_us) as f64;
        Some(Fragment {
            id: None,
            of: Piece::Debris(d),
            now: Pose::of(d).later(mu, since).ok()?,
            here: true,
        })
    });
    wrecks.chain(debris).collect()
}
impl Outline {
    pub fn shows(&self, id: u64) -> bool {
        self.craft.binary_search_by_key(&id, |c| c.id).is_ok()
    }
    /// The damage of a craft. `None` if it was never harmed.
    pub fn damage(&self, id: u64) -> Option<&Harm> {
        self.damage.get(&id)
    }
    /// Whether this wreck goes along when these craft leave.
    pub fn follows(&self, wreck: u64, ids: &[u64]) -> bool {
        ids.contains(&wreck)
            || self
                .wrecks
                .get(&wreck)
                .is_some_and(|(_, ship)| ids.contains(ship))
    }
    /// The same craft on their way to the region of `guide`, whose orbit carries them.
    pub fn guided(self, guide: &Self) -> Self {
        Self {
            orbit: guide.orbit,
            ..self
        }
    }
}

/// Where a body is, how it is turned, and how both change.
#[derive(Clone, Copy, Debug)]
pub struct Pose {
    pub body: Body,
    pub orientation: Rotation,
    pub spin: Vec3,
}
impl Pose {
    /// Where debris began.
    pub fn of(d: &Debris) -> Self {
        Self {
            body: d.body,
            orientation: d.orientation,
            spin: d.spin,
        }
    }
    /// In free fall for this long.
    fn later(self, mu: f64, by_us: f64) -> Result<Self, String> {
        let time_s = by_us / 1e6;
        let (r, v) = coast(mu, self.body.r_m.into(), self.body.v_m_s.into(), time_s)?;
        Ok(Self {
            body: Body {
                r_m: r.into(),
                v_m_s: v.into(),
                ..self.body
            },
            orientation: Rotation::from_scaled_axis(self.spin * time_s) * self.orientation,
            spin: self.spin,
        })
    }
}
#[derive(Clone, Copy, Debug)]
pub enum Piece<'a> {
    Wreck(&'a Wreck),
    Debris(&'a Debris),
}
/// A wreck or debris as a region sees it now.
#[derive(Clone, Copy, Debug)]
pub struct Fragment<'a> {
    /// The number of a wreck. Debris has none.
    pub id: Option<u64>,
    pub of: Piece<'a>,
    pub now: Pose,
    /// It is in the region that looks, so its times are on the same clock.
    pub here: bool,
}
/// Where and when one region is.
#[derive(Clone, Copy)]
pub struct Region<'a> {
    /// Its own time.
    pub now: i64,
    pub orbit: &'a Reference,
    /// The time of the universe when this state was due.
    pub universe_us: i64,
    /// How fast its clock runs, where 1 is as fast as the universe.
    pub rate: f64,
    /// Its clock is the time of the universe.
    pub sky: bool,
}
/// The way from one region at its latest state to the present of another.
struct Sight {
    mu: f64,
    on_us: f64,
    there: Option<(Way, f64)>,
    here: Option<(Way, f64)>,
}
impl Sight {
    fn see(&self, mut pose: Pose, rests: bool) -> Result<Pose, String> {
        let still = pose.body;
        pose = pose.later(self.mu, self.on_us)?;
        if rests {
            pose.body = still;
        }
        for (way, pace) in self.there.iter().chain(&self.here) {
            pose.body = way.seen(&pose.body, *pace);
            (pose.orientation, pose.spin) = way.faced(pose.orientation, pose.spin, *pace);
        }
        Ok(pose)
    }
}
impl Region<'_> {
    fn sight(
        &self,
        other: &Outline,
        universe_us: i64,
        rate: f64,
        sky: bool,
        ahead_us: i64,
    ) -> Result<Sight, String> {
        let since = (self.universe_us - universe_us) as f64;
        // The two were not published at the same moment. Its clock went on since.
        let most = ahead_us.max(0) as f64;
        let on_us = (since.clamp(-most, most) * rate.clamp(0., 1.)).round();
        let theirs = other
            .now
            .checked_add(on_us as i64)
            .ok_or("region time overflow")?;
        let there = if sky {
            None
        } else {
            let way = Way::along(&other.orbit, theirs, self.universe_us)?;
            Some((way, rate))
        };
        let here = if self.sky {
            None
        } else {
            let way = Way::along(self.orbit, self.universe_us, self.now)?;
            Some((way, 1. / self.rate))
        };
        Ok(Sight {
            mu: other.orbit.mu,
            on_us,
            there,
            here,
        })
    }
    /// The craft of `other` as this region sees them. Its orbit carries them to the time
    /// of the universe, and the orbit of this region from there to its own time. For want
    /// of a newer state, one is continued for at most `ahead_us`. Their speeds are those of
    /// the places shown, on the clock of this region. A client that draws or predicts with
    /// them is right until the next state comes.
    ///
    /// Craft between two regions have a `rate` of 0. Nobody computes them, so they only
    /// move with the orbit of their outline.
    pub fn sees(
        &self,
        other: &Outline,
        universe_us: i64,
        rate: f64,
        sky: bool,
        ahead_us: i64,
    ) -> Result<BTreeMap<u64, Outside>, String> {
        let sight = self.sight(other, universe_us, rate, sky, ahead_us)?;
        let mut seen = BTreeMap::new();
        for craft in &other.craft {
            let pose = Pose {
                body: Body {
                    r_m: craft.r_m.into(),
                    v_m_s: craft.v_m_s.into(),
                    // Nobody learns the mass of a craft by looking at it.
                    mass_kg: 1.,
                },
                orientation: craft.orientation,
                spin: craft.spin,
            };
            let pose = sight.see(pose, craft.grounded)?;
            let frame = other.frames.get(usize::from(craft.frame));
            let craft_seen = Outside {
                body: pose.body,
                beacon_w: craft.beacon_w,
                frame: frame.ok_or("unknown frame")?.clone(),
                orientation: pose.orientation,
                spin: pose.spin,
                radius_m: craft.radius_m.into(),
                design: craft.design,
            };
            seen.insert(craft.id, craft_seen);
        }
        Ok(seen)
    }
    /// The wrecks and debris of `other` in the same way.
    pub fn sees_wreckage<'a>(
        &self,
        other: &'a Outline,
        universe_us: i64,
        rate: f64,
        sky: bool,
        ahead_us: i64,
    ) -> Result<Vec<Fragment<'a>>, String> {
        let wrecks = other.wrecks.iter().map(|(&id, (w, _))| (id, w));
        let mut pieces = fragments(wrecks, other.debris.iter(), other.now, other.orbit.mu);
        if pieces.is_empty() {
            return Ok(pieces);
        }
        let sight = self.sight(other, universe_us, rate, sky, ahead_us)?;
        for p in &mut pieces {
            p.now = sight.see(p.now, false)?;
            p.here = false;
        }
        Ok(pieces)
    }
}
