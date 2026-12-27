//! Plains between the volcanoes of a globe: ash that fell from all of them, and
//! floods of lava out of long cracks.
//!
//! A flood froze in sheets with fronts of a few metres. Its skin was pushed up
//! in ridges and swelled to low mounds where lava welled up below, and where it
//! ran on under a skin already hard, it broke to a rubble of blocks. Ash
//! drifts, and rain cuts washes in it. What reaches a height uses only + - * /, square root and floor.
use super::super::{fire::Fire, globe::wave};
use super::{Grad, V, ramp, shown};

/// How deep the fronts, ridges, mounds, blocks, drifts and washes are, metres.
const FRONT_M: f64 = 3.8;
const RIDGE_M: f64 = 3.6;
const MOUND_M: f64 = 3.;
const BLOCK_M: f64 = 1.5;
const DRIFT_M: f64 = 3.;
const WASH_M: f64 = 2.8;

/// What covers the ground between the cones.
#[derive(Clone, Copy)]
pub struct Plains {
    /// Above zero ash fell here, below it lava ran.
    at: Grad,
    share: f64,
}

impl Plains {
    pub fn at(seed: u32, field: V, fire: Fire) -> Option<Self> {
        (fire.share > 0.).then(|| Self {
            at: wave(seed, 26, field, 27_000.)
                .plus(wave(seed, 27, field, 7100.).scale(0.5))
                .plus(wave(seed, 28, field, 1300.).scale(0.2)),
            share: fire.share,
        })
    }
    /// Share of the ground under ash. Each cloud of it fell somewhere else and
    /// ended in a thin edge, which `stray` frays.
    pub fn ash(&self, stray: f64) -> f64 {
        let at = self.at.v + stray;
        ramp(self.share + 0.4 * at, 0.2, 0.5) * ramp(at, -0.03, 0.13)
    }
    /// How black the sand and soil around are, even without a cover of ash.
    pub fn dark(&self, stray: f64) -> f64 {
        ramp(self.share + 0.6 * (self.at.v + stray), 0.22, 0.57)
    }
    /// Share of the ground under lava.
    pub fn flood(&self, stray: f64) -> f64 {
        let at = self.at.v + stray;
        ramp(self.share - 0.35 * at, 0.3, 0.6) * ramp(-at, 0.1, 0.2)
    }
    /// Smooth lava or a rubble of blocks, 0 to 1.
    pub fn blocks(seed: u32, field: V) -> Grad {
        wave(seed, 29, field, 2900.)
            .plus(wave(seed, 30, field, 610.).scale(0.3))
            .fade(-0.12, 0.04)
    }

    /// Height that they add to the land below, in metres.
    pub fn relief(&self, seed: u32, field: V, spacing: f64) -> Grad {
        let mut out = Grad::default();
        // The share of a place changes over tens of kilometres, so its own
        // slope doesn't matter here.
        let ash = self
            .at
            .fade(-0.03, 0.13)
            .scale(ramp(self.share + 0.4 * self.at.v, 0.2, 0.5));
        let part = shown(24., spacing);
        if ash.v > 0. && part > 0. {
            let drift = wave(seed, 40, field, 173.)
                .plus(wave(seed, 41, field, 47.).scale(0.3))
                .soft_abs(0.05);
            // Rain runs off in shallow washes with steep banks, that come and go.
            let some = wave(seed, 50, field, 390.).fade(-0.2, 0.15);
            let wash = wave(seed, 51, field, 270.)
                .plus(wave(seed, 52, field, 62.).scale(0.22))
                .soft_abs(0.01)
                .fade(0.01, 0.17);
            let by = drift.scale(2. * DRIFT_M);
            let by = by.plus(wash.shift(-1.).times(some).scale(WASH_M));
            out = out.plus(by.times(ash).scale(part));
        }
        let flood =
            self.at
                .scale(-1.)
                .fade(0.1, 0.2)
                .scale(ramp(self.share - 0.35 * self.at.v, 0.3, 0.6));
        if flood.v == 0. {
            return out;
        }
        let blocks = Self::blocks(seed, field);
        let mut lava = Grad::default();
        // Each sheet froze in its own way, some of them almost level.
        let own = wave(seed, 49, field, 260.).fade(-0.25, 0.3);
        let part = shown(70., spacing);
        if part > 0. {
            // One sheet ended on top of another.
            let edge = wave(seed, 42, field, 310.).plus(wave(seed, 43, field, 47.).scale(0.16));
            let front = edge.fade(-0.02, 0.05).plus(edge.fade(0.24, 0.3));
            lava = lava.plus(front.scale(part * FRONT_M));
        }
        let part = shown(26., spacing);
        if part > 0. {
            // Ridges come and go along their length, or they would close to rings.
            let some = wave(seed, 44, field, 130.).fade(-0.05, 0.3);
            let ridge = wave(seed, 45, field, 88.).soft_abs(0.03).blade(0.07);
            lava = lava.plus(ridge.times(some).scale(part * RIDGE_M));
            let mound = wave(seed, 46, field, 37.).fade(0.05, 0.5);
            lava = lava.plus(mound.times(own.scale(-1.).shift(1.2)).scale(part * MOUND_M));
        }
        let part = shown(9., spacing);
        if part > 0. && blocks.v > 0. {
            let rubble = wave(seed, 47, field, 13.)
                .soft_abs(0.06)
                .plus(wave(seed, 48, field, 5.3).soft_abs(0.06).scale(0.4));
            lava = lava.plus(rubble.times(blocks).times(own).scale(part * 2. * BLOCK_M));
        }
        out.plus(lava.times(flood))
    }
}
