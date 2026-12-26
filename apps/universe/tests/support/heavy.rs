//! The real physical world, in which every step of some regions takes a set time more.
//! So a region is slow by the same amount on every machine.
use anyhow::Result;
use gravity_authority::*;
use gravity_coupling::{Outline, Physical};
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
/// How long the next step of a region with somebody in it takes, once.
pub static ENTRY_MS: AtomicU64 = AtomicU64::new(0);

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
            let first = !self.world.members().is_empty();
            let more = if first { ENTRY_MS.swap(0, Relaxed) } else { 0 };
            std::thread::sleep(Duration::from_millis(WAIT_MS.load(Relaxed) + more));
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
    type Outline = Outline;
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
    fn outline(&self, d: &Domain<Heavy>) -> Result<Outline> {
        Combined::Physical.outline(&plain(d))
    }
    fn guided(&self, outline: Outline, guide: &Outline) -> Outline {
        outline.guided(guide)
    }
    fn look(
        &self,
        own: Seen<Domain<Heavy>>,
        others: &[Seen<Outline>],
        actor: Actor,
        ahead: bool,
    ) -> Result<Sections> {
        let own = Seen {
            state: &plain(own.state),
            universe_us: own.universe_us,
            rate: own.rate,
            sky: own.sky,
            ahead_us: own.ahead_us,
            only: own.only,
        };
        Combined::Physical.look(own, others, actor, ahead)
    }
}
