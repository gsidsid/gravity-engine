//! Colours of a world without weather. A few materials make its ground, and
//! they are mixed anew at every place, so no body has one tint all over.
use super::{V, mix, mul, noise, ramp, shown};
use serde::{Deserialize, Serialize};

/// Colours in linear red, green and blue, each with a brightness of 1. How
/// bright the ground is comes from elsewhere, see [`super::History::pale`].
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Hues {
    /// What makes ground dark: two kinds, each in regions of its own.
    pub dark: [V; 2],
    /// What makes it bright.
    pub bright: [V; 2],
    /// What impacts throw out from below.
    pub fresh: V,
    /// Frost or salt that has filled low land, and ice at the poles.
    pub ice: V,
    /// What volcanoes throw far.
    pub fallout: V,
}

pub(super) fn blend(a: V, b: V, k: f64) -> V {
    std::array::from_fn(|i| a[i] + (b[i] - a[i]) * k)
}

/// Whether a colour can be one: no part below zero, and as bright as white.
pub(super) fn valid(v: &V) -> bool {
    v.iter().all(|c| (0. ..=10.).contains(c)) && (brightness(*v) - 1.).abs() < 1e-6
}

/// How bright an eye sees linear light.
pub fn brightness([r, g, b]: V) -> f64 {
    0.3 * r + 0.59 * g + 0.11 * b
}

impl Hues {
    pub(super) fn validate(&self) -> bool {
        self.dark
            .iter()
            .chain(&self.bright)
            .chain([&self.fresh, &self.ice, &self.fallout])
            .all(valid)
    }

    /// The colour of ground as bright as `pale` on a body whose plain ground is
    /// as bright as `usual`.
    pub(super) fn at(
        &self,
        seed: u32,
        radius_m: f64,
        field: V,
        [pale, usual]: [f64; 2],
        spacing: f64,
    ) -> V {
        // Which of two kinds lies there. Patches have torn edges down to small
        // sizes, and near an edge both are mixed.
        let kind = |salt: u32| {
            let (mut sum, mut long, mut high) = (0., 0.85 * radius_m, 0.8);
            for octave in 0..6_u32 {
                let seen = shown(0.5 * long, spacing);
                if seen == 0. {
                    break;
                }
                let own = seed ^ mix(salt + octave);
                sum += high * seen * noise(own, mul(field, 1. / long)).v;
                long *= 0.41;
                high *= 0.66;
            }
            ramp(sum, -0.38, 0.38)
        };
        let k = ramp(
            pale,
            usual - 0.7 * usual.max(0.2),
            usual + 0.42 * (1. - usual),
        );
        let dark = blend(self.dark[0], self.dark[1], kind(0x4a10));
        let bright = blend(self.bright[0], self.bright[1], kind(0x4a20));
        blend(dark, bright, k)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Dark and bright ground get their own materials, and each has both of its
    /// kinds somewhere. A mixture is never brighter or darker than its parts.
    #[test]
    fn all_materials_show_somewhere() {
        let of = |r: f64, b: f64| {
            let k = brightness([r, 1., b]);
            [r / k, 1. / k, b / k]
        };
        let hues = Hues {
            dark: [of(2., 0.4), of(1., 1.)],
            bright: [of(0.7, 1.3), of(1.2, 0.3)],
            fresh: [1.; 3],
            ice: [1.; 3],
            fallout: [1.; 3],
        };
        assert!(hues.validate());
        assert!(
            !Hues {
                fresh: [1.1; 3],
                ..hues
            }
            .validate()
        );
        let mut near = [0; 4];
        for i in 0..3000 {
            let (s, c) = (f64::from(i) * 2.399_963).sin_cos();
            let z = 1. - (2. * f64::from(i) + 1.) / 3000.;
            let r = (1. - z * z).sqrt();
            let field = mul([r * c, r * s, z], 1e6);
            for (part, pale) in [(0, 0.05), (2, 0.95)] {
                let at = hues.at(3, 1e6, field, [pale, 0.5], 100.);
                assert!((brightness(at) - 1.).abs() < 1e-9);
                let kinds = [hues.dark, hues.bright][part / 2];
                for (k, kind) in kinds.iter().enumerate() {
                    let off = (0..3).map(|i| (at[i] - kind[i]).abs()).fold(0., f64::max);
                    near[part + k] += usize::from(off < 0.05);
                }
            }
        }
        assert!(near.iter().all(|n| *n > 200), "{near:?}");
    }
}
