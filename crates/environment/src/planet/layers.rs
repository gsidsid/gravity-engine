//! Which clouds stand over a place, in several layers at once. There is no list
//! of types: each number runs smoothly from 0 to 1, so that one kind of cloud
//! grows out of another as the weather passes.
//!
//! A coming low shows first as a thin veil of ice, then as a grey sheet at
//! middle height, then as rain. Damp air aloft without a low breaks into the
//! small heaps of a mackerel sky. Wind draws low cloud out into rolls, tall
//! storms flatten under the top of the weather, and high ground leaves standing
//! waves behind it.
use super::{Chart, Planet, Zone, fade, noise, sky::FRONT, sky::Regime};
use gravity_spatial::Vec3;
use serde::Serialize;

/// Cloud between the low clouds and the ice clouds.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
pub struct Middle {
    pub cover: f64,
    pub base_m: f64,
    pub top_m: f64,
    /// Size of its heaps or, without convection, of the folds in its sheet.
    pub cell_m: f64,
    /// From a grey sheet at 0 to small heaps at 1.
    pub convection: f64,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
pub struct Layers {
    /// How far the low cloud lies in long rolls along the wind.
    pub rolls: f64,
    /// How far a storm has spread out under the top of the weather.
    pub anvil: f64,
    pub middle: Middle,
    /// An even sheet of high ice, which draws a halo. `cirrus` is for wisps.
    pub veil: f64,
    /// Smooth lenses that stand still where wind has crossed high ground.
    pub wave: f64,
}

impl Layers {
    /// Less cloud where less can condense.
    pub(super) fn thinned(mut self, share: f64) -> Self {
        for v in [
            &mut self.rolls,
            &mut self.anvil,
            &mut self.middle.cover,
            &mut self.veil,
            &mut self.wave,
        ] {
            *v *= share;
        }
        self
    }
}

impl Planet {
    /// `tower` is the strength of a thunderstorm at this place, 0 to 1.
    pub(super) fn layers(
        &self,
        body: Vec3,
        zone: &Zone,
        regime: &Regime,
        tower: f64,
        t: i64,
    ) -> Result<Layers, String> {
        let d = &self.spec;
        let c = &d.climate;
        let chart = Chart::new(body, d.radius_m)?;
        // Upwind in the current that carries the weather lies what comes next.
        let current = [c.wind_east_m_s, c.wind_north_m_s];
        let speed = current[0].hypot(current[1]).max(1.);
        let size_m = FRONT * d.radius_m;
        let coming = |share: f64| {
            let k = -share * size_m / speed;
            let from = chart.direction(k * current[0], -k * current[1]);
            self.low(self.air(from, t), t)
        };
        let (near, far) = (coming(0.25), coming(0.5));
        let air = self.air(body, t);
        let damp = fade(zone.moist / 0.4);
        // Moisture aloft has a pattern of its own.
        let aloft = noise(
            &self.weather,
            air / (0.4 * FRONT) + Vec3::new(8.1, 2.6, -17.3),
        );
        let ruffled = noise(
            &self.weather,
            air / (0.15 * FRONT) + Vec3::new(-5.4, 19.2, 3.8),
        );
        // What people decided for this place comes last.
        let own = self.places.weather_at(body);
        let decided = |v: f64, name: &str| (v * own.cloud(name)).min(1.);
        let front = regime.track * fade((near + 0.1) / 0.8);
        let cover = fade((0.3 * damp + 0.65 * front * damp + 1.1 * aloft - 0.1) / 0.75);
        let heaps = ((1. - front) * (0.75 + 0.8 * ruffled)).clamp(0., 1.);
        let base_m = c.mixing_height_m * (0.25 + 0.1 * regime.warm);
        let middle = Middle {
            cover: decided(cover, "middle"),
            base_m,
            top_m: base_m + c.mixing_height_m * (0.02 + 0.09 * front * cover),
            cell_m: 450. + 7000. * (1. - heaps).powi(2),
            convection: heaps,
        };
        let veil = fade((regime.track * (0.75 * far + 0.45 * near) + 0.5 * aloft - 0.1) / 0.7)
            * (0.3 + 0.7 * damp);
        let wind = regime.wind_m_s;
        let blows = wind[0].hypot(wind[1]);
        // Rolls need some warmth from below, and a lid that a low takes away.
        let gentle = 1. - ((regime.convection - 0.3) / 0.6).powi(2).min(1.);
        let rolls = fade((blows - 3.) / 6.)
            * gentle.powi(2)
            * (1. - 0.8 * fade(regime.low / 0.6))
            * fade(regime.cloud / 0.15);
        // The wind that reaches the crests is that of the ground and the current.
        let over = [0, 1].map(|i| 0.5 * wind[i] + 0.8 * current[i]);
        let strong = over[0].hypot(over[1]);
        let ridge = d.globe.map_or(0., |g| {
            [9_000., 22_000.]
                .map(|m| {
                    let k = -m / strong.max(1.);
                    let from = chart.direction(k * over[0], -k * over[1]);
                    g.gain(d.seed, d.radius_m, (from * d.radius_m).into()).v
                })
                .iter()
                .sum::<f64>()
                / 2.
        });
        let wave = fade((ridge - 0.22) / 0.4)
            * fade((strong - 4.) / 8.)
            * (1. - 0.8 * regime.convection)
            * fade((0.4 * damp + 0.8 * aloft + 0.25) / 0.6);
        Ok(Layers {
            rolls,
            anvil: fade((tower - 0.2) / 0.45),
            middle,
            veil: decided(veil, "veil"),
            wave: decided(wave, "middle"),
        })
    }
}
