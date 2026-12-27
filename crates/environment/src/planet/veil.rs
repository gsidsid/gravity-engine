//! What hangs between the ground and the sky: clouds of any substance, haze and
//! the gas itself. It says what there is as a mean over the whole planet. Weather
//! decides where, and whoever draws it decides how.
use crate::medium::Substance;
use serde::{Deserialize, Serialize};

/// Linear red, green and blue.
pub type Light = [f64; 3];

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Veil {
    /// The lowest first.
    pub decks: Vec<Deck>,
    pub haze: Option<Haze>,
    /// Height over which the gas thins to 1/e.
    pub gas_m: f64,
    /// Vertical optical depth of the gas, which scatters blue light best.
    pub scatters: Light,
    /// Vertical optical depth of what the gas swallows: methane red, chlorine
    /// blue.
    pub swallows: Light,
}

/// One kind of cloud.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Deck {
    pub substance: Substance,
    /// Above the mean height of the ground, or above the sea.
    pub base_m: f64,
    pub top_m: f64,
    /// Temperature at the base. Below the melting point it is made of crystals.
    pub base_k: f64,
    /// Share of the sky, as a mean over the planet and the year.
    pub cover: f64,
    /// Vertical optical depth where there is a cloud.
    pub depth: f64,
    /// Share of the light that a thick cloud sends back.
    pub hue: Light,
    /// Whether what falls from it reaches the ground before it is vapour again.
    /// What lies there is always the condensate of the `Medium`.
    pub lands: bool,
}

/// Fine smoke that covers everything evenly.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Haze {
    pub base_m: f64,
    pub top_m: f64,
    /// Vertical optical depth.
    pub depth: Light,
    /// Share of the light that a thick layer sends back.
    pub hue: Light,
}

impl Veil {
    pub fn validate(&self) -> Result<(), String> {
        let share = |v: &f64| (0. ..=1.).contains(v);
        let depth = |v: &f64| (0. ..=1e5).contains(v);
        let span = |low: f64, high: f64| (-1e5..high).contains(&low) && high <= 1e7;
        let deck = |d: &Deck| {
            d.substance.validate()
                && span(d.base_m, d.top_m)
                && (1. ..=1e4).contains(&d.base_k)
                && share(&d.cover)
                && depth(&d.depth)
                && d.hue.iter().all(share)
        };
        let haze = |h: &Haze| {
            span(h.base_m, h.top_m) && h.depth.iter().all(depth) && h.hue.iter().all(share)
        };
        let gas = self.scatters.iter().chain(&self.swallows).all(depth);
        if self.decks.len() > 8
            || !(1. ..=1e7).contains(&self.gas_m)
            || !gas
            || !self.decks.iter().all(deck)
            || !self.haze.iter().all(haze)
        {
            return Err("invalid clouds, haze or gas".into());
        }
        Ok(())
    }

    /// The light that comes up through all of it, where `ground` comes up below.
    /// `view` and `sun` are the cosines of the ways of sight and light against
    /// the vertical, and `cloudy` says how much of each deck is there, 0 to 1.
    pub fn over(
        &self,
        ground: Light,
        [view, sun]: [f64; 2],
        cloudy: impl Fn(usize) -> f64,
    ) -> Light {
        // Low light comes in along a curve and not for ever.
        let slant = |c: f64| 1. / (c.max(0.) + 0.08);
        let (up, down) = (slant(view), slant(sun));
        // A layer that sends back `hue` when it is thick, seen over `below`.
        let layer = |below: f64, depth: f64, hue: f64| {
            // Scattering forward lets more through than a thin sheet would.
            let back = 1. - 1. / (1. + 0.12 * depth * up.min(5.));
            let through = (-0.12 * depth * (1. - hue) * (up + down)).exp() * (1. - back);
            hue * back + below * through
        };
        // What lies between two heights of the gas, whose lower end is `from`.
        let gas = |below: Light, from: f64, to: f64| -> Light {
            let above = |h: f64| (-h.max(0.) / self.gas_m).exp();
            let part = above(from) - above(to);
            std::array::from_fn(|c| {
                layer(below[c], 6. * part * self.scatters[c], 0.78)
                    * (-0.5 * part * self.swallows[c] * (up + down)).exp()
            })
        };
        let (mut out, mut at) = (ground, 0.);
        for (i, deck) in self.decks.iter().enumerate() {
            let middle = 0.5 * (deck.base_m + deck.top_m);
            out = gas(out, at, middle);
            at = middle.max(at);
            let here = cloudy(i);
            for (c, v) in out.iter_mut().enumerate() {
                *v += (layer(*v, deck.depth, deck.hue[c]) - *v) * here;
            }
        }
        if let Some(haze) = &self.haze {
            let middle = at.max(0.5 * (haze.base_m + haze.top_m));
            out = gas(out, at, middle);
            at = middle;
            out = std::array::from_fn(|c| layer(out[c], 3. * haze.depth[c], haze.hue[c]));
        }
        gas(out, at, f64::INFINITY)
    }
}
