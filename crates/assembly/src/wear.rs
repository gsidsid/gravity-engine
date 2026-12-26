//! Rules of lasting damage, one level for each part. Shared worlds and the flight
//! sandbox use the same ones and keep their own records.
//!
//! They ask only for the mass of a part and what it is joined to, so they hold for a
//! craft of any shape.
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

/// Temperature rise, as a share of the allowed rise, where parts begin to weaken.
const WEAKENS: f64 = 0.8;
/// The same share where the skin begins to darken.
const DARKENS: f64 = 0.6;
/// A blow is used up once less than this is left of it for the part it reached.
const LEAST: f64 = 1. / u16::MAX as f64;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[repr(u8)]
pub enum Cause {
    #[default]
    None = 0,
    Impact = 1,
    Heat = 2,
    /// Air pressure above the part's rating.
    AirLoad = 3,
    /// A joint or leg loaded above its strength. No rule yet.
    Overload = 4,
}

/// Strength lost each second at a share of the allowed temperature rise. At 90% of it
/// that is a twentieth.
pub fn fatigue(rise: f64) -> f64 {
    ((rise - WEAKENS).max(0.) * 5.).powi(2) / 5.
}
/// How black the skin gets at a share of its allowed rise, 0 to 1. It never recovers.
pub fn scorch(rise: f64) -> f64 {
    ((rise - DARKENS) / (1. - DARKENS)).clamp(0., 1.)
}

/// All parts in the order a blow reaches them: by joints from the struck part, then by
/// number. Parts that are not `held` pass nothing on.
pub fn order(
    count: usize,
    joints: impl IntoIterator<Item = [usize; 2]>,
    struck: usize,
    held: impl Fn(usize) -> bool,
) -> Vec<usize> {
    let mut next = vec![vec![]; count];
    for [a, b] in joints {
        if held(a) && held(b) {
            next[a].push(b);
            next[b].push(a);
        }
    }
    let mut seen = BTreeSet::from([struck]);
    let mut ring = vec![struck];
    let mut order = vec![];
    while !ring.is_empty() {
        let mut outer = BTreeSet::new();
        for part in ring {
            outer.extend(next[part].iter().copied().filter(|p| !seen.contains(p)));
            order.push(part);
        }
        seen.extend(&outer);
        ring = outer.into_iter().collect();
    }
    order
}
/// Gives a blow to the first part of `order`. What a part cannot take goes on to the
/// next, so a harder blow never does less harm. `severity` is the share of the craft
/// that the blow can destroy and `share` that of a part. `wear` adds damage to a part
/// and returns how much of it the part could still take.
pub fn absorb(
    severity: f64,
    order: &[usize],
    share: impl Fn(usize) -> f64,
    mut wear: impl FnMut(usize, f64) -> f64,
) {
    let mut left = severity;
    for &part in order {
        let share = share(part);
        left -= wear(part, left / share) * share;
        if left < share * LEAST {
            break;
        }
    }
}
/// Radius of the mark a blow leaves on a part, from half the length of that part.
pub fn mark_size_m(severity: f64, share: f64, half_m: f64) -> f64 {
    (severity / share).min(1.).sqrt() * half_m
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_blow_goes_from_joint_to_joint_and_nothing_is_lost() {
        // A row of four with a branch at the second, and one that broke off.
        let joints = [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5]];
        let held = |i| i != 4;
        let way = order(6, joints, 0, held);
        assert_eq!(way, [0, 1, 2, 3]);
        let share = [0.1, 0.2, 0.3, 0.1, 0.2, 0.1];
        let mut last = [0.; 6];
        for severity in [0.05, 0.1, 0.25, 0.65] {
            let mut damage = [0_f64; 6];
            absorb(
                severity,
                &way,
                |i| share[i],
                |i, amount| {
                    let taken = amount.min(1. - damage[i]);
                    damage[i] += taken;
                    taken
                },
            );
            let spent: f64 = damage.iter().zip(share).map(|(d, s)| d * s).sum();
            assert!((spent - severity).abs() < 1e-4);
            // The parts nearest to the blow always take the most.
            assert!(way.windows(2).all(|w| damage[w[0]] >= damage[w[1]]));
            assert!(damage.iter().zip(last).all(|(now, old)| *now >= old));
            last = damage;
        }
    }
    #[test]
    fn heat_darkens_before_it_weakens() {
        assert_eq!((scorch(0.6), fatigue(0.8)), (0., 0.));
        assert!(scorch(0.8) > 0.4 && scorch(2.) == 1.);
        assert!((fatigue(0.9) - 0.05).abs() < 1e-12);
    }
}
