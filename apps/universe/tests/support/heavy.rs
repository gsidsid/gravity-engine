//! The real physical world, in which every step of some regions takes a set time more.
//! So a region is slow by the same amount on every machine.
use anyhow::Result;
use gravity_authority::*;
use gravity_coupling::Physical;
use gravity_fleet::{Action, Manual};
use gravity_runtime::Phase;
use gravity_transport::{Adapter, Sections, Seen, wire};
use gravity_universe::{
    FEATURE,
    physical::{Combined, ENGINEERING},
};
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use std::time::Duration;

pub const RULES: &str = "gravity.tests.heavy.1";
pub const CONTENT: &str = "heavy.1";
/// What each step of a heavy region takes besides its own work, in milliseconds. A replay
/// should not wait like the server did.
pub static WAIT_MS: AtomicU64 = AtomicU64::new(0);

/// The real physical world, where a region besides the sky has too much to do.
#[derive(Clone, Serialize, Deserialize)]
pub struct Heavy {
    pub world: Physical,
    pub heavy: bool,
}
type Checked<T> = std::result::Result<T, String>;
impl Model for Heavy {
    type Action = Action;
    type Control = Manual;
    fn validate(&self, at: i64) -> Checked<()> {
        self.world.validate(at)
    }
    fn permit(&self, actor: Actor, slot: Slot, op: &Op<Action>) -> Option<Permit> {
        self.world.permit(actor, slot, op)
    }
    fn phase(a: &Action) -> Phase {
        Physical::phase(a)
    }
    fn next(&self, from: i64, limit: i64) -> Checked<i64> {
        self.world.next(from, limit)
    }
    fn arrive(&mut self, from: i64, out: &mut Emit) -> Checked<()> {
        if self.heavy {
            std::thread::sleep(Duration::from_millis(WAIT_MS.load(Relaxed)));
        }
        self.world.arrive(from, out)
    }
    fn apply(&mut self, c: Call<Action>, a: &Action, out: &mut Emit) -> Checked<&'static str> {
        self.world.apply(c, a, out)
    }
    fn neutral(value: &Manual) -> bool {
        Physical::neutral(value)
    }
    fn control(&mut self, s: Slot, v: Option<&Manual>, out: &mut Emit) -> Checked<bool> {
        self.world.control(s, v, out)
    }
    fn resolve(&mut self, phase: Phase, out: &mut Emit) -> Checked<()> {
        self.world.resolve(phase, out)
    }
    fn members(&self) -> Vec<u64> {
        self.world.members()
    }
    fn region(&self, now: i64, ids: &[u64]) -> Checked<Self> {
        let world = self.world.region(now, ids)?;
        Ok(Self { world, heavy: true })
    }
    fn depart(&mut self, ids: &[u64], guide: bool) -> Checked<(Vec<u8>, Vec<Actor>)> {
        self.world.depart(ids, guide)
    }
    fn admit(&mut self, body: &[u8], left: i64, now: i64) -> Checked<()> {
        self.world.admit(body, left, now)
    }
}
#[derive(Clone)]
pub struct Wrapped;
fn plain(d: &Domain<Heavy>) -> Domain<Physical> {
    Domain {
        epoch_us: d.epoch_us,
        hz: d.hz,
        tick: d.tick,
        now: d.now,
        model: d.model.world.clone(),
        leases: d.leases.clone(),
        cursors: d.cursors.clone(),
    }
}
impl Adapter for Wrapped {
    type Simulation = Heavy;
    fn features(&self) -> &[&str] {
        &[FEATURE, ENGINEERING]
    }
    fn rules(&self) -> &str {
        RULES
    }
    fn content(&self) -> &str {
        CONTENT
    }
    fn action(&self, p: &wire::Payload) -> Result<Action> {
        Combined::Physical.action(p)
    }
    fn control(&self, p: &wire::Payload) -> Result<Manual> {
        Combined::Physical.control(p)
    }
    fn project(&self, d: &Domain<Heavy>, actor: Actor) -> Result<Sections> {
        Combined::Physical.project(&plain(d), actor)
    }
    fn home(&self, d: &Domain<Heavy>, actor: Actor) -> bool {
        d.model.world.fleet.subject(actor).is_some()
    }
    fn look(
        &self,
        own: Seen<Heavy>,
        all: &[Seen<Heavy>],
        actor: Actor,
        ahead: bool,
    ) -> Result<Sections> {
        fn other<'a>(s: &Seen<'a, Heavy>, state: &'a Domain<Physical>) -> Seen<'a, Physical> {
            Seen {
                state,
                universe_us: s.universe_us,
                rate: s.rate,
                sky: s.sky,
                only: s.only,
            }
        }
        let states: Vec<_> = all.iter().map(|s| plain(s.state)).collect();
        let others: Vec<_> = all.iter().zip(&states).map(|(s, d)| other(s, d)).collect();
        let state = plain(own.state);
        Combined::Physical.look(other(&own, &state), &others, actor, ahead)
    }
}
