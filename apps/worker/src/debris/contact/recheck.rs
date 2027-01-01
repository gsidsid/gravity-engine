//! Additional casts for fast sliding contacts between detached pieces
//! or against a wall. No fresh atmospheric or fuel integration.
use super::*;

// A rotating panel can slide onto a second corner within one short
// leg. Revisit once per millisecond while the contact persists.
pub(super) const RECHECK_S: f64 = 0.001;
pub(super) struct Contacts {
    pub(super) done: Vec<u64>,
    // A pair and its next check in seconds left in the leg.
    // As in done, matching indices mean a stationary obstacle.
    pairs: Vec<(usize, usize, f64)>,
    budget: usize,
}
impl Contacts {
    pub(super) fn new(n: usize) -> Self {
        // Each extra impulse can invalidate n * n other pairs. Bound
        // the work over the whole step, particularly in a large breakup.
        Self {
            done: vec![0; n],
            pairs: vec![],
            budget: (128 / (n * n).max(1)).min(32),
        }
    }

    pub(super) fn reset(&mut self) {
        self.done.fill(0);
        self.pairs.clear();
    }

    pub(super) fn available(&self, dt: f64) -> bool {
        self.budget != 0 && dt > RECHECK_S
    }

    // Record previous touches even if additional casts are disabled.
    // Surveyed ship contacts and floor support have separate solvers.
    pub(super) fn record(&mut self, event: Event, remaining: f64, speed: f64) -> bool {
        let n = self.done.len();
        let a = event.a;
        let b = event.other().unwrap_or(a);
        let first = a == n || self.done[a] & (1 << b) == 0;
        if a < n && !matches!(event.target, Target::Floor { .. }) {
            self.note(a, b, remaining, speed);
        }
        if a < n {
            self.done[a] |= 1 << b;
        }
        if b < n {
            self.done[b] |= 1 << a;
        }
        first
    }

    pub(super) fn note(&mut self, a: usize, b: usize, remaining: f64, speed: f64) {
        if self.budget == 0 {
            return;
        }
        let next = remaining - RECHECK_S;
        if let Some(pair) = self.pairs.iter_mut().find(|(i, j, _)| (*i, *j) == (a, b)) {
            pair.2 = next;
        } else if next > 1e-10 && speed * RECHECK_S > GAP_M {
            self.pairs.push((a, b, next));
        }
    }

    // Recast the affected pair only. No second burn, no change to the
    // airborne forces already integrated over this leg.
    pub(super) fn consider(
        &mut self,
        scene: &Scene,
        groups: &[Group],
        legs: &[Leg],
        end: f64,
        dt: f64,
        best: &mut Option<Event>,
    ) -> Result<(), String> {
        for &(a, b, when) in &self.pairs {
            let mut left = when.min(dt);
            while left > 1e-10 && self.budget != 0 {
                let f = 1. - left / dt;
                if best.is_some_and(|e| e.hit.fraction <= f) {
                    break;
                }
                self.budget -= 1;
                let clip = |i: usize| {
                    let mut path = groups[i].shape.hull_path(&legs[i]).unwrap_or(legs[i].path);
                    path.from = path.at(f);
                    path.velocity[0] = path.velocity(f);
                    path
                };
                let path = clip(a);
                let parts = &groups[a].shape.hull.parts;
                let (mut hit, target) = if a == b {
                    let Some(w) = &scene.world else {
                        break;
                    };
                    let Some(hit) =
                        w.debris_walls(parts, &path, end - left, left, groups[a].shape.radius)?
                    else {
                        break;
                    };
                    (
                        hit,
                        Target::Wall(scene.pull.turn().cross(&hit.point.coords)),
                    )
                } else {
                    let other = clip(b);
                    let against = &groups[b].shape.hull.parts;
                    let Some(hit) = strike::encounter((parts, &path), (against, &other))? else {
                        // An initial overlap can be opening at the first
                        // corner while a different face is rotating in.
                        if strike::separated((parts, &path.from), (against, &other.from), GAP_M)? {
                            break;
                        }
                        left -= RECHECK_S;
                        continue;
                    };
                    (hit, Target::Fragment(b))
                };
                hit.fraction = f + (1. - f) * hit.fraction;
                Event { a, hit, target }.sooner(best);
                break;
            }
        }
        Ok(())
    }
}
