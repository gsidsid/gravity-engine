//! Where a globe has volcanoes, and how old they are.
//!
//! Two causes, as on the Earth. A hot spot stays where it is while the crust
//! moves over it. It leaves a chain that is young and black at one end and
//! worn and green at the other. And where one plate dives below another, an arc
//! of steep cones stands beside the mountain belt. Both lift the crust, so the
//! same chain is a row of islands where it runs out to sea.
//!
//! What reaches a height uses only + - * /, square root and floor.
use super::globe::{Globe, V, wave_value};
use super::landform::spread_of;
use super::{fade, landform::value};

/// The fire below a place.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct Fire {
    /// How crowded the volcanoes are, 0 to 1.
    pub share: f64,
    /// 0 still burns, 1 went out long ago.
    pub age: f64,
    /// 1 runny lava of a hot spot, 0 the stiff lava of an arc.
    pub runny: f64,
    /// How far the crust is lifted, 0 to 1.
    pub swell: f64,
    /// Whether a volcano may stand within reach of here.
    pub near: bool,
}

/// Hot spots on a globe.
const SPOTS: u32 = 9;
/// Length and half the width of a chain, as shares of the radius.
const LONG: f64 = 0.42;
const WIDE: f64 = 0.036;
/// How far a mountain can reach beyond the place it stands on, in the same
/// measure and with room for the bends of the chain.
const REACH: f64 = 0.055;

fn dot(a: V, b: V) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn unit(a: V) -> V {
    let k = 1. / dot(a, a).sqrt().max(1e-9);
    a.map(|x| x * k)
}
/// 1 from `a` to `b`, falling to 0 over `soft` on both sides.
fn within(x: f64, a: f64, b: f64, soft: f64) -> f64 {
    fade((x - a) / soft + 1.) * (1. - fade((x - b) / soft))
}

impl Globe {
    pub fn fire(self, seed: u32, radius_m: f64, field: V) -> Fire {
        let mut out = Fire::default();
        if self.fire == 0. {
            return out;
        }
        let n = field.map(|x| x / radius_m);
        // Where two chains cross, the more crowded one counts for more.
        let (mut most, mut all, mut old, mut thin) = (0_f64, 0., 0., 0.);
        let mut blend = |share: f64, age: f64, runny: f64| {
            let w = share * share;
            most = most.max(share);
            all += w;
            old += w * age;
            thin += w * runny;
        };
        for i in 0..SPOTS {
            let up = unit(spread_of(seed ^ 0x51a7_0b5e, i));
            if dot(n, up) < 0.8 {
                continue;
            }
            let any = spread_of(seed ^ 0x0c4a_19d3, i);
            let lean = dot(any, up);
            let along = unit([0, 1, 2].map(|a| any[a] - lean * up[a]));
            let side = [
                up[1] * along[2] - up[2] * along[1],
                up[2] * along[0] - up[0] * along[2],
                up[0] * along[1] - up[1] * along[0],
            ];
            let s = dot(n, along);
            // The crust turned on its way, so no chain is straight.
            let bend = value(seed ^ 0x77e1, n.map(|x| x * 5.));
            let y = dot(n, side) + (0.5 * any[0]) * s * s + 0.035 * bend;
            let age = (s / LONG).clamp(0., 1.);
            // Young volcanoes come in a crowd. Later ones stand in one row.
            let wide = WIDE * (1.25 - 0.5 * age);
            let on = within(s, -0.02, 0.86 * LONG, 0.05);
            let share = on * (1. - fade((y.abs() - 0.35 * wide) / (0.65 * wide)));
            out.near |= y.abs() < wide + REACH && s > -0.07 - REACH && s < 0.91 * LONG + 0.05;
            blend(share, age, 1.);
            let lift = on * (1. - fade(y.abs() / (2.1 * wide)));
            out.swell = out.swell.max(lift * (1. - 0.55 * age));
        }
        // The arc keeps its distance to the belt.
        let b = wave_value(seed, 1, field, 0.31 * radius_m)
            + 0.3 * wave_value(seed, 2, field, 0.1 * radius_m);
        let off = (b - 0.2).abs();
        if off < 0.4 {
            let group = wave_value(seed, 16, field, 0.12 * radius_m);
            let live = fade((group + self.fire - 0.42) / 0.2);
            let share = live * (1. - fade((off - 0.03) / 0.06));
            out.near |= group + self.fire > 0.;
            let age = fade(0.45 + 1.1 * wave_value(seed, 17, field, 0.05 * radius_m));
            blend(share, age, 0.);
            out.swell = out.swell.max(0.8 * live * (1. - fade(off / 0.13)));
        }
        out.share = most;
        if all > 0. {
            out.age = old / all;
            out.runny = thin / all;
        }
        out
    }
}
