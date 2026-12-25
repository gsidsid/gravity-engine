//! Free-space radio link estimate for a declared transmitter and receiver.
//! Gains, losses and ratios are linear, not decibels. Only basic arithmetic, so
//! native and WASM builds agree.
use crate::delay::LIGHT_M_S;
use serde::{Deserialize, Serialize};
use std::f64::consts::{LN_2, PI};

pub const BOLTZMANN_J_K: f64 = 1.380649e-23;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Transmitter {
    pub watts: f64,
    /// Toward the receiver, over an isotropic antenna.
    pub gain: f64,
    pub hz: f64,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Listener {
    /// Toward the transmitter, over an isotropic antenna.
    pub gain: f64,
    pub noise_k: f64,
    pub bandwidth_hz: f64,
    /// Every other loss as a factor of at least one.
    pub loss: f64,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Demand {
    pub bits_s: f64,
    /// Energy per bit over noise density that the coding needs. Nothing works
    /// below the Shannon limit, ln 2.
    pub eb_n0: f64,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Budget {
    pub received_w: f64,
    pub noise_w: f64,
    /// Shannon limit for this bandwidth.
    pub capacity_bits_s: f64,
    /// The most this coding carries here, never above the capacity.
    pub supported_bits_s: f64,
    /// Received energy per bit over what the demand needs. One is just enough.
    pub margin: f64,
}
impl Budget {
    pub fn carries(&self, demand: &Demand) -> bool {
        demand.bits_s <= self.supported_bits_s
    }
}
/// The distance is from emission to reception, such as `Detection::distance_m`.
/// A blocked source has no budget: ask only about one that is in view.
pub fn budget(
    tx: &Transmitter,
    rx: &Listener,
    demand: &Demand,
    distance_m: f64,
) -> Result<Budget, String> {
    let within = |x: f64, lo: f64, hi: f64| (lo..=hi).contains(&x);
    if !within(tx.watts, 0., 1e30)
        || !within(tx.gain, 0., 1e12)
        || !within(tx.hz, 1., 1e18)
        || !within(rx.gain, 0., 1e12)
        || !within(rx.noise_k, 1e-3, 1e9)
        || !within(rx.bandwidth_hz, 1e-3, 1e15)
        || !within(rx.loss, 1., 1e12)
        || !within(demand.bits_s, 1e-6, 1e18)
        || !within(demand.eb_n0, LN_2, 1e9)
        || !within(distance_m, 0., 1e17)
    {
        return Err("invalid link".into());
    }
    // Friis. Up close the far-field law would deliver more than was sent.
    let spread = LIGHT_M_S / tx.hz / (4. * PI * distance_m.max(1.));
    let coupling = (tx.gain * rx.gain * spread * spread).min(1.);
    let received_w = tx.watts * coupling / rx.loss;
    let density = BOLTZMANN_J_K * rx.noise_k;
    let noise_w = density * rx.bandwidth_hz;
    let capacity_bits_s = rx.bandwidth_hz * ln_1p(received_w / noise_w) / LN_2;
    let coded = received_w / (density * demand.eb_n0);
    Ok(Budget {
        received_w,
        noise_w,
        capacity_bits_s,
        supported_bits_s: coded.min(capacity_bits_s),
        margin: coded / demand.bits_s,
    })
}
/// A ratio in decibels, for display. Zero gives negative infinity.
pub fn decibels(ratio: f64) -> f64 {
    if ratio <= 0. {
        return f64::NEG_INFINITY;
    }
    if !ratio.is_finite() {
        return ratio;
    }
    ln(ratio) * 10. / std::f64::consts::LN_10
}
/// Platform logarithms may differ in the last bit. These do not.
fn ln_1p(x: f64) -> f64 {
    if x < 0.4 {
        series(x / (2. + x))
    } else {
        ln(1. + x)
    }
}
fn ln(mut x: f64) -> f64 {
    let mut twos = 0.;
    while x > std::f64::consts::SQRT_2 {
        x /= 2.;
        twos += 1.;
    }
    while x < std::f64::consts::FRAC_1_SQRT_2 {
        x *= 2.;
        twos -= 1.;
    }
    twos * LN_2 + series((x - 1.) / (x + 1.))
}
/// 2 atanh(z) = ln((1 + z) / (1 - z)), for |z| below 0.18.
fn series(z: f64) -> f64 {
    let mut sum = 0.;
    for n in (0..14).rev() {
        sum = sum * z * z + 1. / (2 * n + 1) as f64;
    }
    2. * z * sum
}
