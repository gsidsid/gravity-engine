//! Parts that turn: elevons, rudders, body flaps and whole fins.
use super::{NODES, Piece, SUMS, Section, empty};
use gravity_spatial::{Rotation, Vec3};
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

/// Hinged parts on one craft.
pub const HINGES: usize = 12;

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Hinge {
    /// A point on the hinge line and its direction, design axes.
    pub pivot_m: Vec3,
    pub axis: Vec3,
    /// Lowest and highest angle about `axis` from the drawn position. The
    /// first is zero or less and the second zero or more.
    pub travel_rad: [f64; 2],
    pub rate_rad_s: f64,
    /// Share of the travel for a stick that asks for torque about body +X, +Y
    /// and +Z. Leave it out to derive it from the torques that all hinged parts give
    /// in slow flight nose first. A craft that flies tail first needs its own.
    #[serde(default)]
    pub mix: Option<Vec3>,
}

impl Hinge {
    pub fn validate(&self) -> Result<(), String> {
        let [low, high] = self.travel_rad;
        if !(0.0..=1e-9).contains(&(self.axis.norm() - 1.).abs())
            || !(0.0..=1e4).contains(&self.pivot_m.norm())
            || !(-3.2..=0.).contains(&low)
            || !(0.0..=3.2).contains(&high)
            || high - low < 1e-3
            || !(1e-3..=100.).contains(&self.rate_rad_s)
            || self
                .mix
                .is_some_and(|m| !m.iter().all(|v| (-1.0..=1.).contains(v)))
        {
            return Err("invalid hinge line, travel, rate or mix".into());
        }
        Ok(())
    }
    pub fn rotation(&self, angle: f64) -> Rotation {
        Rotation::from_scaled_axis(self.axis * angle)
    }
    pub(super) fn moved(&self, at: Vec3, angle: f64) -> Vec3 {
        self.pivot_m + self.rotation(angle) * (at - self.pivot_m)
    }
    /// Angle that a stick asks for.
    pub fn target(&self, stick: Vec3) -> f64 {
        let x = self.mix.unwrap_or_default().dot(&stick).clamp(-1., 1.);
        if x < 0. {
            -x * self.travel_rad[0]
        } else {
            x * self.travel_rad[1]
        }
    }
}

/// Sums of one hinged part, in its own frame, at both ends and in between.
pub(super) struct Table {
    pub part: usize,
    pub section: usize,
    pub hinge: Hinge,
    pub angles: [f64; 3],
    pub nodes: [Vec<OnceLock<[[f32; 6]; SUMS]>>; 3],
}

impl Table {
    /// Two stored angles around the present one, and their shares.
    pub fn places(&self, angle: f64) -> [(usize, f64); 2] {
        let [a, b, c] = self.angles;
        if angle <= b {
            let x = ((b - angle) / (b - a)).clamp(0., 1.);
            [(0, x), (1, 1. - x)]
        } else {
            let x = ((angle - b) / (c - b)).clamp(0., 1.);
            [(1, 1. - x), (2, x)]
        }
    }
}

pub(super) fn check(pieces: &[Piece]) -> Result<(), String> {
    let hinged = pieces.iter().filter_map(|p| Some((p.id, p.hinge?)));
    let mut count = 0;
    for (id, h) in hinged {
        h.validate().map_err(|e| format!("part {id}: {e}"))?;
        count += 1;
    }
    if count > HINGES || count == pieces.len() && count > 0 {
        return Err(format!(
            "a craft takes at most {HINGES} hinged parts and needs a fixed one"
        ));
    }
    Ok(())
}

pub(super) fn tables(pieces: &[Piece], sections: &[Section]) -> Vec<Table> {
    let hinged = sections
        .iter()
        .enumerate()
        .filter(|(_, s)| s.hinge.is_some());
    hinged
        .filter_map(|(section, s)| {
            let part = s.parts[0];
            let hinge = pieces[part].hinge?;
            let [low, high] = hinge.travel_rad;
            let middle = if low < 0. && high > 0. {
                0.
            } else {
                0.5 * (low + high)
            };
            debug_assert!(empty::<u8>().len() == NODES);
            Some(Table {
                part,
                section,
                hinge,
                angles: [low, middle, high],
                nodes: std::array::from_fn(|_| empty()),
            })
        })
        .collect()
}
