//! How craft in one region look from another, whose clock may differ.
use super::*;
use crate::breakup::{Debris, Wreck};
use gravity_fleet::Outside;
use gravity_spatial::Rotation;

/// The longest time that a published state is continued, for want of a newer one.
const AHEAD_US: f64 = 200_000.;
/// The same for craft between two regions, where no newer state can come.
const BETWEEN_US: f64 = 2_000_000.;

/// One region at its latest published state.
#[derive(Clone, Copy)]
pub struct Region<'a, W = ()> {
    pub world: &'a Space<W>,
    /// The time of the universe when this state was due.
    pub universe_us: i64,
    /// How fast its clock runs, where 1 is as fast as the universe.
    pub rate: f64,
    /// Its clock is the time of the universe.
    pub sky: bool,
    /// Its craft have left it since, and are on their way to another region.
    pub left: bool,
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
impl<W: Wear> Space<W> {
    /// All pieces in this region. Debris falls freely since it left.
    pub fn wreckage(&self) -> Vec<Fragment<'_>> {
        let Some(all) = self.wear.damage() else {
            return vec![];
        };
        let wrecks = all.wreckage.wrecks().iter().map(|(&id, w)| Fragment {
            id: Some(id),
            of: Piece::Wreck(w),
            now: Pose {
                body: w.body,
                orientation: w.orientation,
                spin: w.spin,
            },
            here: true,
        });
        let debris = all.wreckage.debris(i64::MIN).filter_map(|d| {
            let since = (self.now() - d.at_us) as f64;
            Some(Fragment {
                id: None,
                of: Piece::Debris(d),
                now: Pose::of(d).later(self.reference.mu, since).ok()?,
                here: true,
            })
        });
        wrecks.chain(debris).collect()
    }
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
impl<W: Wear> Region<'_, W> {
    /// The orbit of `other` carries what is there to the time of the universe, and the
    /// orbit of this region from there to its own time. Speeds are those of the places
    /// shown, on the clock of this region. A client that draws or predicts with them is
    /// right until the next state comes.
    fn sight(&self, other: &Region<W>) -> Result<Sight, String> {
        let since = (self.universe_us - other.universe_us) as f64;
        // The two were not published at the same moment. Its clock went on since.
        let most = if other.left { BETWEEN_US } else { AHEAD_US };
        let on_us = (since.clamp(-most, most) * other.rate.clamp(0., 1.)).round();
        let theirs = other.world.now() + on_us as i64;
        let there = if other.sky {
            None
        } else {
            let guide = &other.world.reference;
            Some((Way::along(guide, theirs, self.universe_us)?, other.rate))
        };
        let here = if self.sky {
            None
        } else {
            let guide = &self.world.reference;
            let way = Way::along(guide, self.universe_us, self.world.now())?;
            Some((way, 1. / self.rate))
        };
        Ok(Sight {
            mu: other.world.reference.mu,
            on_us,
            there,
            here,
        })
    }
    /// The craft of `other` as this region sees them.
    pub fn sees(&self, other: &Region<W>) -> Result<BTreeMap<u64, Outside>, String> {
        let sight = self.sight(other)?;
        let mut seen = BTreeMap::new();
        for (&id, ship) in &other.world.fleet.ships {
            let rig = &other.world.rigs[&id];
            let pose = Pose {
                body: ship.vehicle.state()?,
                orientation: rig.orientation,
                spin: rig.spin,
            };
            let pose = sight.see(pose, other.world.is_grounded(id))?;
            let craft = Outside {
                body: pose.body,
                beacon_w: ship.beacon_w,
                frame: ship.vehicle.frame.clone(),
                orientation: pose.orientation,
                spin: pose.spin,
                radius_m: other.world.radius_m(id).unwrap_or_default(),
                design: rig.hardware,
            };
            seen.insert(id, craft);
        }
        Ok(seen)
    }
}
impl<'a, W: Wear> Region<'a, W> {
    /// The wrecks and debris of `other` as this region sees them.
    pub fn sees_wreckage(&self, other: &Region<'a, W>) -> Result<Vec<Fragment<'a>>, String> {
        let mut pieces = other.world.wreckage();
        if pieces.is_empty() {
            return Ok(pieces);
        }
        let sight = self.sight(other)?;
        for p in &mut pieces {
            p.now = sight.see(p.now, false)?;
            p.here = false;
        }
        Ok(pieces)
    }
}
