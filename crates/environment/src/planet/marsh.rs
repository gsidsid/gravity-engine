//! Still water in the lowest ground of a wet plain: swamps, bogs and lakes.
//!
//! Water in a plain without a slope finds one level. It drowns the ground
//! below it, and what grows there builds the rest up to just above it. So the
//! ground around the level is nearly flat, a maze of hummocks and pools, and
//! basins that have not filled up yet are open lakes. Roots hold the mud where trees
//! grow, so there the water keeps to winding creeks between firm banks. The level
//! is a slow field of place, so any tile can be sampled alone.
use super::fade;
use super::landform::noise;

/// `pool_m` of ground that no still water is near.
pub const DRY_M: f64 = -0.5;
/// Deeper water looks and works no different.
const DEEP_M: f64 = 1.5;
/// Height above the water over which plants and mud have levelled the land.
const MARGIN_M: f64 = 5.;
/// Height of the banks under trees above the water. Below `-DRY_M`, so that they
/// still count as wet ground.
const BANK_M: f64 = 0.46;
/// Depth in the middle of a creek.
const CREEK_M: f64 = 0.95;

pub(super) struct Wet {
    pub height_m: f64,
    /// Slope there, as a share of what it was before.
    pub slope: f64,
    pub pool_m: f64,
}

/// Height of the water over land of which a `share` is wet enough, where the
/// wettest has it at `full_m`. It touches no ground where the share is 0.
pub(super) fn level(full_m: f64, share: f64) -> f64 {
    (full_m + MARGIN_M) * fade(share / 0.9) - MARGIN_M
}

/// Share of the ground at `field` that lies in a grove. They are a few hundred
/// metres wide, with open marsh between.
fn grove(seed: u32, field: [f64; 3]) -> f64 {
    fade((noise(seed ^ 0x3c90_51ad, field.map(|v| v / 560.)).v + 0.2) / 0.2)
}

/// Height over the water of the ground under trees: firm banks and low islands
/// with creeks between them, which branch and join again. A `spacing` too wide
/// for them gives their mean.
fn banks(seed: u32, field: [f64; 3], uneven: f64, spacing: f64) -> f64 {
    let wave = |salt: u32, metres: f64| noise(seed ^ salt, field.map(|v| v / metres)).v;
    let mean = 0.2;
    let shown = 1. - fade((spacing - 14.) / 20.);
    if shown <= 0. {
        return mean;
    }
    // A creek runs where a slow field is near zero.
    let off = (wave(0x51c7_0e3d, 118.) + 0.22 * wave(0x0d92_77b1, 37.)).abs();
    let wide = 0.012 + 0.05 * (wave(0x74a3_1f59, 410.) + 0.5).clamp(0., 1.);
    let bank = fade((off - 0.3 * wide) / (0.058 + 0.8 * wide));
    // Highest beside the water, where floods drop their mud first.
    let back = 0.16 * fade((off - 0.2) / 0.25);
    let high = (BANK_M - back + 0.25 * uneven).min(BANK_M);
    mean + shown * (bank * (high + CREEK_M) - CREEK_M - mean)
}

/// Hummocks of roots and peat, as wide as a few trees. Gone in open water
/// and on the dry land. A mesh too wide for them leaves them out.
fn hummocks(seed: u32, field: [f64; 3], spacing: f64) -> f64 {
    let wave = |salt: u32, metres: f64| {
        let shown = 1. - fade((spacing / metres - 0.45) / 0.4);
        if shown <= 0. {
            return 0.;
        }
        shown * noise(seed ^ salt, field.map(|v| v / metres)).v
    };
    0.42 * wave(0x2f61_90ab, 23.) + 0.5 * wave(0x6b1c_44d7, 61.)
}

/// Height that a swamp filled with mud up to its water has at `field` from its
/// hummocks, creeks and banks. Between two places close together the depth of
/// any swamp differs by little else.
pub(super) fn relief(seed: u32, field: [f64; 3], spacing: f64) -> f64 {
    let raised = hummocks(seed, field, spacing);
    let share = grove(seed, field);
    if share > 0. {
        raised + share * (banks(seed, field, raised, spacing) - raised)
    } else {
        raised
    }
}

/// The land at `field` that stood at `height_m`, with water up to `level_m`.
pub(super) fn flood(seed: u32, field: [f64; 3], height_m: f64, level_m: f64, spacing: f64) -> Wet {
    let above = height_m - level_m;
    if above >= MARGIN_M {
        return Wet {
            height_m,
            slope: 1.,
            pool_m: DRY_M,
        };
    }
    let raised = hummocks(seed, field, spacing);
    if above > 0. {
        let part = above / MARGIN_M;
        let open = 1. - part * part;
        // Never steeper than twice as before, so the land still only rises.
        let bent = above * (1. - 0.75 * open * open);
        let dry = bent + raised * open * open;
        // The creeks end where the land has risen out of reach of the water.
        let wooded = grove(seed, field) * open * open;
        let floor = if wooded > 0. {
            dry + wooded * (bent + banks(seed, field, raised, spacing) - dry)
        } else {
            dry
        };
        return Wet {
            height_m: level_m + floor.max(0.),
            slope: if floor > 0. { 1. - 0.75 * open } else { 0. },
            pool_m: (-floor).clamp(DRY_M, DEEP_M),
        };
    }
    let below = -above;
    // Mud and peat have filled most basins almost up to the water. Those are
    // the swamps. Deep ones, and the middle of some others, are open lakes.
    let mud = fade((0.42 - noise(seed ^ 0x11d3_7e05, field.map(|v| v / 2300.)).v) / 0.2)
        * (1. - fade((below - 125.) / 60.));
    let lake = below * (1. - mud);
    let depth = 2.2 * lake / (lake + 4.) + 0.1 * mud * fade(below / 2.);
    let bare = raised * (1. - fade((lake - 3.) / 9.)) - depth;
    let wooded = grove(seed, field) * (1. - fade((lake - 0.5) / 4.));
    let floor = if wooded > 0. {
        bare + wooded * (banks(seed, field, raised, spacing) - bare)
    } else {
        bare
    };
    Wet {
        height_m: level_m + floor.max(0.),
        slope: if floor > 0. { 0.25 } else { 0. },
        pool_m: (-floor).clamp(DRY_M, DEEP_M),
    }
}

/// Share of the wet ground at `field` under trees. They stand on the banks of
/// warm swamps. A few kinds also stand in the shallows beside them.
pub(super) fn wood(seed: u32, field: [f64; 3], k: f64, pool_m: f64) -> f64 {
    0.95 * grove(seed, field) * fade((k - 279.) / 6.) * (1. - fade((pool_m + 0.12) / 0.3))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn water_is_level_and_the_ground_meets_it_without_a_step() {
        let at = |i: i32, h: f64| flood(7, [f64::from(i) * 0.05, 40., 3.], h, 100., 1.);
        let (mut pools, mut mud) = (0, 0);
        let mut last = at(0, 80.);
        for i in 1..80_000 {
            // A plain that rises by 30 m over 4 km.
            let next = at(i, 80. + f64::from(i) * 0.000_375);
            assert!((next.height_m - last.height_m).abs() < 0.035);
            assert!((next.pool_m - last.pool_m).abs() < 0.035);
            if next.pool_m > 0. {
                pools += 1;
                assert_eq!(next.height_m, 100.);
            } else if next.pool_m > DRY_M {
                mud += 1;
                assert!((next.height_m - 100. + next.pool_m).abs() < 1e-9);
            }
            last = next;
        }
        assert!(pools > 10_000 && mud > 3000, "{pools} {mud}");
        assert_eq!(at(0, 106.).height_m, 106.);
        // Trees have firm ground, and creeks run between them.
        let (mut wooded, mut firm, mut creek) = (0, 0, 0);
        for i in 0..40_000 {
            let place = [f64::from(i % 200) * 9., 40., f64::from(i / 200) * 9.];
            let wet = flood(7, place, 99., 100., 1.);
            assert!(wet.pool_m < 0.18 || wood(7, place, 300., wet.pool_m) == 0.);
            if grove(7, place) == 1. {
                wooded += 1;
                firm += i32::from(wet.height_m > 100.2);
                creek += i32::from(wet.pool_m > 0.3);
            }
        }
        assert!(wooded > 8000, "{wooded}");
        assert!(
            firm * 2 > wooded && creek * 7 > wooded,
            "{firm} {creek} of {wooded}"
        );
        // A basin of 200 m is too deep to have filled up.
        assert!(at(0, -100.).pool_m > 1.);
    }
}
