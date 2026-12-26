//! How craft in one region look from another, whose clock may differ.
use super::*;
use damage::{Record, Wear};
use gravity_fleet::Outside;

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
    /// Only of craft that were harmed, and whether each is lost.
    damage: BTreeMap<u64, (Record, bool)>,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
struct Craft {
    id: u64,
    r_m: [f64; 3],
    v_m_s: [f64; 3],
    beacon_w: f64,
    frame: u16,
    grounded: bool,
}
impl<W: Wear> Space<W> {
    pub fn outline(&self) -> Result<Outline, String> {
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
            craft.push(Craft {
                id,
                r_m: body.r_m.into(),
                v_m_s: body.v_m_s.into(),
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
            damage: self.records(),
        })
    }
    fn records(&self) -> BTreeMap<u64, (Record, bool)> {
        let Some(damage) = self.wear().damage() else {
            return BTreeMap::new();
        };
        let ships = self.rigs.iter();
        ships
            .filter_map(|(&id, rig)| Some((id, (damage.ship(id)?.clone(), rig.failed))))
            .collect()
    }
}
impl Outline {
    pub fn shows(&self, id: u64) -> bool {
        self.craft.binary_search_by_key(&id, |c| c.id).is_ok()
    }
    /// The damage of a craft and whether it is lost. `None` if it was never harmed.
    pub fn damage(&self, id: u64) -> Option<(&Record, bool)> {
        self.damage.get(&id).map(|(record, lost)| (record, *lost))
    }
    /// The same craft on their way to the region of `guide`, whose orbit carries them.
    pub fn guided(self, guide: &Self) -> Self {
        Self {
            orbit: guide.orbit,
            ..self
        }
    }
}

impl Outline {
    /// The same craft on their way to the region of `guide`, whose orbit carries them.
    pub fn guided(self, guide: &Self) -> Self {
        Self {
            orbit: guide.orbit,
            ..self
        }
    }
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
impl Region<'_> {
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
        let since = (self.universe_us - universe_us) as f64;
        // The two were not published at the same moment. Its clock went on since.
        let most = ahead_us.max(0) as f64;
        let on = (since.clamp(-most, most) * rate.clamp(0., 1.)).round();
        let theirs = other
            .now
            .checked_add(on as i64)
            .ok_or("region time overflow")?;
        let there = if sky {
            None
        } else {
            Some(Way::along(&other.orbit, theirs, self.universe_us)?)
        };
        let here = if self.sky {
            None
        } else {
            Some(Way::along(self.orbit, self.universe_us, self.now)?)
        };
        let mut seen = BTreeMap::new();
        for craft in &other.craft {
            let (mut r_m, mut v_m_s) = (craft.r_m, craft.v_m_s);
            if !craft.grounded {
                let (r, v) = coast(other.orbit.mu, r_m, v_m_s, on / 1e6)?;
                (r_m, v_m_s) = (r, v);
            }
            let mut body = Body {
                r_m: r_m.into(),
                v_m_s: v_m_s.into(),
                // Nobody learns the mass of a craft by looking at it.
                mass_kg: 1.,
            };
            if let Some(there) = &there {
                body = there.seen(&body, rate);
            }
            if let Some(here) = &here {
                body = here.seen(&body, 1. / self.rate);
            }
            let frame = other.frames.get(usize::from(craft.frame));
            let craft_seen = Outside {
                body,
                beacon_w: craft.beacon_w,
                frame: frame.ok_or("unknown frame")?.clone(),
            };
            seen.insert(craft.id, craft_seen);
        }
        Ok(seen)
    }
}
