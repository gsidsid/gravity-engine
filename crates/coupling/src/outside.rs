//! How craft in one region look from another, whose clock may differ.
use super::*;
use gravity_fleet::Outside;
use gravity_spatial::Rotation;

/// The longest time that a published state is continued, for want of a newer one.
const AHEAD_US: f64 = 200_000.;
/// The same for craft between two regions, where no newer state can come.
const BETWEEN_US: f64 = 2_000_000.;

/// One region at its latest published state.
#[derive(Clone, Copy)]
pub struct Region<'a> {
    pub world: &'a Physical,
    /// The time of the universe when this state was due.
    pub universe_us: i64,
    /// How fast its clock runs, where 1 is as fast as the universe.
    pub rate: f64,
    /// Its clock is the time of the universe.
    pub sky: bool,
    /// Its craft have left it since, and are on their way to another region.
    pub left: bool,
}
impl Region<'_> {
    /// The craft of `other` as this region sees them. Its orbit carries them to the time
    /// of the universe, and the orbit of this region from there to its own time. Their
    /// speeds are those of the places shown, on the clock of this region. A client that
    /// draws or predicts with them is right until the next state comes.
    pub fn sees(&self, other: &Region) -> Result<BTreeMap<u64, Outside>, String> {
        let since = (self.universe_us - other.universe_us) as f64;
        // The two were not published at the same moment. Its clock went on since.
        let most = if other.left { BETWEEN_US } else { AHEAD_US };
        let on = (since.clamp(-most, most) * other.rate.clamp(0., 1.)).round();
        let theirs = other.world.now() + on as i64;
        let there = if other.sky {
            None
        } else {
            let guide = &other.world.reference;
            Some(Way::along(guide, theirs, self.universe_us)?)
        };
        let here = if self.sky {
            None
        } else {
            let guide = &self.world.reference;
            Some(Way::along(guide, self.universe_us, self.world.now())?)
        };
        let mut seen = BTreeMap::new();
        for (&id, ship) in &other.world.fleet.ships {
            let mut body = ship.vehicle.state()?;
            if !other.world.is_grounded(id) {
                let mu = other.world.reference.mu;
                let (r, v) = coast(mu, body.r_m.into(), body.v_m_s.into(), on / 1e6)?;
                (body.r_m, body.v_m_s) = (r.into(), v.into());
            }
            let rig = &other.world.rigs[&id];
            let since = Rotation::from_scaled_axis(rig.spin * (on / 1e6));
            let mut pose = (since * rig.orientation, rig.spin);
            if let Some(there) = &there {
                body = there.seen(&body, other.rate);
                pose = there.faced(pose.0, pose.1, other.rate);
            }
            if let Some(here) = &here {
                let pace = 1. / self.rate;
                body = here.seen(&body, pace);
                pose = here.faced(pose.0, pose.1, pace);
            }
            let craft = Outside {
                body,
                beacon_w: ship.beacon_w,
                frame: ship.vehicle.frame.clone(),
                orientation: pose.0,
                spin: pose.1,
                radius_m: other.world.radius_m(id).unwrap_or_default(),
            };
            seen.insert(id, craft);
        }
        Ok(seen)
    }
}
