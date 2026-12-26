//! Pressure and friction by Mach number. The same functions serve every craft.
//!
//! They are set by simple shapes only. Pointed: the exact solution for sharp
//! cones of 10 to 30 degrees from Mach 1.2 up. Blunt: the pressure behind a
//! normal shock times the mean over a flat face, 0.8 at low speed and 0.91
//! above Mach 1.8 (AEDC-TR-72-180). Base: 0.12 + 0.13 M^2 below the speed of
//! sound and 0.25 / M above. Sources are listed in docs/design/aerodynamics.md.

/// Sums that a table holds for each section and direction.
pub(super) const SUMS: usize = 9;
pub(super) const BLUNT: usize = 0;
pub(super) const POINTED: usize = 1;
pub(super) const SLIGHT: usize = 2;
pub(super) const LEE: usize = 3;
pub(super) const FRICTION: usize = 4;
pub(super) const SHADOW: usize = 5;
pub(super) const BROAD: usize = 6;
pub(super) const LEAD: usize = 7;
pub(super) const RIM: usize = 8;

/// A curved face keeps the full pressure that a flat face loses at its edge.
pub(super) const ROUND: f64 = 1. / 0.91;
/// Mean free path times density. Air at 288 K, and close for most gases.
const FREE_PATH_KG_M2: f64 = 8.1e-8;
/// Drag of the shadow area in gas so thin that molecules do not meet.
const THIN: f64 = 2.1;

/// Upper limits of the shares over all Mach numbers, for a safe bound.
pub(super) const MOST_PRESSURE: f64 = 2.8;
pub(super) const MOST_SUCTION: f64 = 0.25;
pub(super) const MOST_FRICTION: f64 = 0.0028;

fn line(knots: &[(f64, f64)], x: f64) -> f64 {
    let i = knots.partition_point(|k| k.0 <= x);
    if i == 0 {
        return knots[0].1;
    }
    if i == knots.len() {
        return knots[i - 1].1;
    }
    let ((a, p), (b, q)) = (knots[i - 1], knots[i]);
    p + (q - p) * (x - a) / (b - a)
}

pub(super) fn fade(x: f64) -> f64 {
    let x = x.clamp(0., 1.);
    x * x * (3. - 2. * x)
}

/// Pressure coefficient where the flow comes to rest, behind a normal shock
/// above the speed of sound. Heat ratio 1.4.
pub fn stagnation(mach: f64) -> f64 {
    let m2 = mach * mach;
    if mach < 0.05 {
        return 1. + 0.25 * m2;
    }
    let ratio = if mach <= 1. {
        (1. + 0.2 * m2).powf(3.5)
    } else {
        (1.2 * m2).powf(3.5) * (6. / (7. * m2 - 1.)).powf(2.5)
    };
    (ratio - 1.) / (0.7 * m2)
}

/// Share of each sum in the force, for a dynamic pressure of one. `knudsen` is
/// the free path of the molecules over the length of the craft.
pub fn weights(mach: f64, knudsen: f64) -> [f64; SUMS] {
    let base = if mach < 1. {
        0.12 + 0.13 * mach * mach
    } else {
        // The pressure behind a body cannot fall below vacuum.
        (0.25 / mach).min(1. / (0.7 * mach * mach))
    };
    let square = [
        (0.6, 1.3),
        (0.8, 1.4),
        (1., 1.8),
        (1.2, 2.3),
        (1.5, 2.48),
        (2., 2.12),
        (3., 1.99),
        (5., 2.),
        (10., 2.06),
    ];
    let plain = [
        (0.6, 0.),
        (0.8, 0.08),
        (1., 0.45),
        (1.2, 0.48),
        (1.5, 0.28),
        (2., 0.23),
        (3., 0.156),
        (5., 0.085),
        (10., 0.028),
        (30., 0.),
    ];
    let thin = if knudsen <= 1e-3 {
        0.
    } else if knudsen >= 10. {
        1.
    } else {
        (std::f64::consts::PI * (0.375 + 0.125 * knudsen.log10()))
            .sin()
            .powi(2)
    };
    let mut out = [0.; SUMS];
    out[BLUNT] = stagnation(mach) * line(&[(0.8, 0.8), (1.5, 0.89), (1.8, 0.91)], mach);
    // Below the speed of sound a tilted blunt face keeps more of its pressure.
    let broad = 1. - fade((mach - 1.) / 2.);
    // A tilted face has more pressure near its leading edge. The amount is set
    // by the trim angles of the capsule. Rayleigh's flat plate, with its centre
    // of pressure 0.21 of a half chord ahead for a small tilt, would give 0.37.
    let lead = [(0.4, 0.8), (0.9, 0.62), (1.2, 0.5), (2., 0.2), (3., 0.07)];
    out[LEAD] = out[BLUNT] * line(&lead, mach);
    out[BROAD] = out[BLUNT] * broad;
    out[BLUNT] -= out[BROAD];
    out[RIM] = stagnation(mach) * line(&[(1., 0.), (2., 0.7), (3., 0.77)], mach);
    out[POINTED] = line(&square, mach);
    out[SLIGHT] = line(&plain, mach);
    out[LEE] = base;
    out[FRICTION] = 0.0028 * (1. + 0.15 * mach * mach).powf(-0.58);
    for w in &mut out {
        *w *= 1. - thin;
    }
    out[SHADOW] = THIN * thin;
    out
}

pub(super) fn knudsen(density_kg_m3: f64, length_m: f64) -> f64 {
    FREE_PATH_KG_M2 / (density_kg_m3 * length_m).max(1e-300)
}

/// Pressure share of one face that the flow meets at a sine of `sine`: how
/// much follows the blunt rule. Pointed below 30 degrees, blunt above 55.
pub(super) fn blunt(sine: f64) -> f64 {
    fade((sine - 0.5) / 0.3191520442889918)
}

/// How far a face has turned away from the flow. Full at 20 degrees.
pub(super) fn lee(sine: f64) -> f64 {
    fade(-sine / 0.3420201433256687)
}

/// Share of the wing model in the force of a lifting part.
pub(super) fn winged(mach: f64) -> f64 {
    1. - fade((mach - 1.2) / 1.8)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pressure_laws_are_smooth_and_inside_their_bounds() {
        let mut last = weights(0., 0.);
        for i in 0..40_000 {
            let mach = i as f64 * 0.001;
            for knudsen in [0., 0.03, 1., 100.] {
                let w = weights(mach, knudsen);
                let pressure =
                    ((w[BLUNT] + w[BROAD]) * ROUND).max(w[POINTED] + w[SLIGHT]) + w[SHADOW];
                assert!(w.iter().all(|v| *v >= 0.) && pressure <= MOST_PRESSURE);
                assert!(w[LEE] <= MOST_SUCTION + 1e-12 && w[FRICTION] <= MOST_FRICTION);
            }
            let now = weights(mach, 0.);
            assert!(
                now.iter().zip(last).all(|(a, b)| (a - b).abs() < 0.01),
                "{mach}"
            );
            last = now;
        }
        assert!((stagnation(1.) - 1.276).abs() < 1e-3);
        assert!((stagnation(5.) - 1.809).abs() < 1e-3);
        assert_eq!(weights(20., 100.)[SHADOW], THIN);
    }

    #[test]
    fn cones_match_the_exact_solution() {
        // Taylor-Maccoll surface pressure, heat ratio 1.4.
        let exact = [
            (1.5, [0.124, 0.387, 0.838]),
            (2., [0.104, 0.326, 0.645]),
            (3., [0.087, 0.284, 0.575]),
            (5., [0.075, 0.260, 0.542]),
            (10., [0.067, 0.249, 0.529]),
        ];
        for (mach, row) in exact {
            let w = weights(mach, 0.);
            for (degrees, expected) in [10_f64, 20., 30.].into_iter().zip(row) {
                let s = degrees.to_radians().sin();
                let got = w[POINTED] * s * s + w[SLIGHT] * s;
                assert!(
                    (got / expected - 1.).abs() < 0.1,
                    "{mach} {degrees} {got} {expected}"
                );
            }
        }
    }
}
