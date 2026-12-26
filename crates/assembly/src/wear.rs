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
/// A blow is used up once less than one part in this many is left of it for the part it
/// reached. That is the finest damage that shared worlds record.
const FINEST: f64 = u16::MAX as f64;

/// Solid pieces of one craft at a time, with the craft itself.
pub const PIECES: usize = 8;
/// Smallest solid piece, as a share of the mass of its design.
pub const SOLID: f64 = 0.01;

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
/// Parts that still hold together, as lists in ascending order. `joints` are those that
/// did not let go, and only parts that `hold` count.
pub fn groups(
    count: usize,
    joints: &[[usize; 2]],
    holds: impl Fn(usize) -> bool,
) -> Vec<Vec<usize>> {
    let mut seen = vec![false; count];
    let mut out = vec![];
    for first in (0..count).filter(|&i| holds(i)) {
        if seen[first] {
            continue;
        }
        let mut group = order(count, joints.iter().copied(), first, &holds);
        group.iter().for_each(|&i| seen[i] = true);
        group.sort_unstable();
        out.push(group);
    }
    out
}
/// Which of the masses stays the craft: the heaviest, and the first among equals.
pub fn heaviest(masses: impl IntoIterator<Item = f64>) -> Option<usize> {
    let masses = masses.into_iter().enumerate();
    masses
        .reduce(|a, b| if b.1 > a.1 { b } else { a })
        .map(|m| m.0)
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
        if left * FINEST < share {
            break;
        }
    }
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
    fn a_broken_row_falls_into_groups_and_the_first_heaviest_stays() {
        let joints = [[0, 1], [1, 2], [2, 3], [3, 4]];
        let left = groups(5, &joints, |i| i != 2);
        assert_eq!(left, [vec![0, 1], vec![3, 4]]);
        assert_eq!(heaviest(left.iter().map(|g| g.len() as f64)), Some(0));
        assert_eq!(heaviest([1., 3., 2., 3.]), Some(1));
        assert_eq!(heaviest([]), None);
    }
    #[test]
    fn heat_darkens_before_it_weakens() {
        assert_eq!((scorch(0.6), fatigue(0.8)), (0., 0.));
        assert!(scorch(0.8) > 0.4 && scorch(2.) == 1.);
        assert!((fatigue(0.9) - 0.05).abs() < 1e-12);
    }
}
