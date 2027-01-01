//! Browser composition. The renderer never writes authoritative state.
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn timer(input: &str) -> Result<String, String> {
    gravity_timers::batch(input)
}

#[cfg(feature = "contact")]
#[wasm_bindgen]
pub fn probe() -> Result<String, String> {
    contact::run()
}
#[cfg(feature = "contact")]
mod contact;
#[cfg(feature = "trajectory")]
mod pull;
#[cfg(feature = "surface")]
mod rings;
#[cfg(feature = "trajectory")]
mod sandbox;
#[cfg(feature = "surface")]
mod surface;

/// Pieces of the rings to draw from a place in space, as rows of 16 numbers.
#[cfg(feature = "surface")]
#[wasm_bindgen]
pub fn ring_pieces(
    x: f64,
    y: f64,
    z: f64,
    sight: f64,
    time_s: f64,
    loosened: Option<String>,
) -> Result<Vec<f32>, String> {
    rings::pieces([x, y, z], sight, time_s, loosened.as_deref())
}

/// What a ship hits in a step of flight through the rings, and what comes loose.
#[cfg(feature = "surface")]
#[wasm_bindgen]
pub fn ring_bump(input: &str) -> Result<Option<String>, String> {
    rings::bump(input)
}

/// One outline of a piece as corners and normals of its triangles.
#[cfg(feature = "surface")]
#[wasm_bindgen]
pub fn ring_shape(kind: u32, level: u32) -> Result<Vec<f32>, String> {
    rings::shape(kind, level)
}

/// How much light the rings stop, from the inner to the outer edge.
#[cfg(feature = "surface")]
#[wasm_bindgen]
pub fn ring_cover(count: u32) -> Result<Vec<u8>, String> {
    rings::cover(count)
}

/// The planet inside the rings as a chart of its clouds.
#[cfg(feature = "surface")]
#[wasm_bindgen]
pub fn ring_planet(width: u32) -> Result<Vec<u8>, String> {
    rings::planet(width)
}

/// Evaluate a bounded atmospheric or surface scenario using the native model.
#[cfg(feature = "surface")]
#[wasm_bindgen]
pub fn surface(input: &str) -> Result<String, String> {
    surface::run(input)
}

/// Advance body orientation, angular rates and reaction-control propellant.
#[cfg(feature = "trajectory")]
#[wasm_bindgen]
pub fn steer(input: &str) -> Result<String, String> {
    sandbox::steer(input)
}

#[cfg(all(feature = "trajectory", feature = "surface"))]
mod airframe;
#[cfg(all(feature = "trajectory", feature = "surface"))]
mod debris;
/// Release or advance the separated assemblies of a flight.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn debris(input: &str) -> Result<String, String> {
    debris::debris(input)
}

/// Same surveyed trunk records as bump_nearby, ordered with loose bodies.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn debris_nearby(input: &str, packed: &[f64]) -> Result<String, String> {
    debris::debris_nearby(input, packed)
}
#[cfg(feature = "surface")]
mod harm;

/// Compile the parts of a craft and describe how the air holds and steers it.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn airframe(input: &str) -> Result<String, String> {
    airframe::run(input)
}

#[cfg(all(feature = "trajectory", feature = "surface"))]
mod descent;
#[cfg(all(feature = "trajectory", feature = "surface"))]
mod planet;
#[cfg(all(feature = "trajectory", feature = "surface"))]
pub use planet::{
    body_rows, bump, ground_ahead, haven, outlook, planet_rows, planet_sky, planet_tile,
    seek_haven, solid_rocks,
};

/// Versioned little-endian contact mesh, material layers and common wave phases.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn landscape(input: &str, detail: bool, east: f64, south: f64) -> Result<Vec<u8>, String> {
    planet::landscape(input, detail, east, south)
}

/// Some rows of the contact survey, for workers that share it.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn landscape_share(
    input: &str,
    part: u32,
    parts: u32,
    east: f64,
    south: f64,
) -> Result<Vec<u8>, String> {
    planet::share(input, part, parts, [east, south])
}

/// Heights and what the ground is like on an even grid, for whatever stands and
/// grows there.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn ground_seat(
    input: &str,
    stride: u32,
    half: u32,
    from: u32,
    to: u32,
    east: f64,
    south: f64,
) -> Result<Vec<u8>, String> {
    planet::seat(input, stride, half, from, to, [east, south])
}

/// One tile of the ground to draw, on the vertices that contact uses.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn ground_tile(input: &str, level: i32, x: i32, z: i32) -> Result<Vec<u8>, String> {
    planet::tile(input, level, x, z)
}

/// Triangles of the loose rock on one square of ground.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn ground_stones(input: &str, level: u8, x: i32, z: i32) -> Result<Vec<u8>, String> {
    planet::stones(input, level, x, z)
}

/// Colour and share of the gravel around a place.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn ground_gravel(input: &str, x: i32, z: i32) -> Result<Vec<u8>, String> {
    planet::gravel(input, x, z)
}

/// The rocks that those stones are made of, as names joined by commas.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn ground_rocks(input: &str) -> Result<String, String> {
    planet::rocks(input)
}

#[cfg(all(feature = "trajectory", feature = "surface"))]
mod hardware;

/// Evaluate the vehicle's component temperatures, integrity and control authority.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn hardware(input: &str) -> Result<String, String> {
    hardware::run(input)
}

#[cfg(all(feature = "trajectory", feature = "surface"))]
mod skin;

/// Outer temperature, ice, snow and water on each patch of a ship's surface.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn skin(input: &str) -> Result<String, String> {
    skin::run(input)
}

/// Apply the live attitude and engine controls to an atmospheric interval.
#[cfg(all(feature = "trajectory", feature = "surface"))]
#[wasm_bindgen]
pub fn descent(input: &str) -> Result<String, String> {
    descent::run(input)
}

/// Increment a browser-owned two-body state and predict its unpowered arc.
/// Held retrograde brakes to inertial rest (within 1e-7 m/s), then expends
/// propellant to balance gravity up to the commanded thrust. A weaker engine
/// permits descent. Releasing the brake or exhausting the fuel resumes coast.
#[cfg(feature = "trajectory")]
#[wasm_bindgen]
pub fn sandbox(input: &str) -> Result<String, String> {
    sandbox::run(input)
}

#[cfg(feature = "trajectory")]
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
struct Orbit {
    at_us: String,
    altitude_m: f64,
    eccentricity: f64,
    samples: usize,
}
#[cfg(feature = "trajectory")]
#[wasm_bindgen]
pub fn orbit(input: &str) -> Result<String, String> {
    if input.len() > 2048 {
        return Err("oversize request".into());
    }
    let q: Orbit = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let t = gravity_runtime::decimal(&q.at_us)?;
    if !(0.0..=50_000_000.).contains(&q.altitude_m)
        || !(0.0..=0.85).contains(&q.eccentricity)
        || q.samples > 4096
    {
        return Err("orbit outside preview limits".into());
    }
    let mu = 3.986004418e14;
    let r = 6371000. + q.altitude_m;
    let a = r / (1. - q.eccentricity);
    let period = std::f64::consts::TAU * (a.powi(3) / mu).sqrt();
    if period > 604800. {
        return Err("period exceeds seven days".into());
    }
    let period_us = (period * 1e6).round() as i64;
    let speed = (mu * (1. + q.eccentricity) / r).sqrt();
    let at = |dt: f64| gravity_dynamics::coast(mu, [r, 0., 0.], [0., speed, 0.], dt);
    let (p, v) = at((t % period_us) as f64 / 1e6)?;
    let mut path = Vec::with_capacity(q.samples + 1);
    if q.samples > 0 {
        for i in 0..=q.samples {
            path.push(at(period * i as f64 / q.samples as f64)?.0);
        }
    }
    let radius = p[0].hypot(p[1]).hypot(p[2]);
    Ok(serde_json::json!({"at_us":q.at_us,"position_m":p,"velocity_m_s":v,"period_us":period_us.to_string(),"radius_m":radius,"path_m":path}).to_string())
}

#[cfg(feature = "flight")]
#[wasm_bindgen]
pub fn flight(input: &str) -> Result<String, String> {
    if input.len() > 4194304 {
        return Err("oversize input".into());
    }
    serde_json::to_string(&gravity_dynamics::flight::batch(input.as_bytes())?)
        .map_err(|e| e.to_string())
}

#[cfg(all(feature = "trajectory", test))]
mod tests {
    use super::*;
    use serde_json::{Value, json};
    #[test]
    fn circular_measurement_and_elliptic_path_are_self_consistent() {
        for ecc in [0., 0.21, 0.45] {
            let mut q = json!({"at_us":"0","altitude_m":1350000,"eccentricity":ecc,"samples":128});
            let initial: Value = serde_json::from_str(&orbit(&q.to_string()).unwrap()).unwrap();
            let path = initial["path_m"].as_array().unwrap();
            assert_eq!(path.len(), 129);
            assert!((path[128][0].as_f64().unwrap() - 7721000.).abs() < 1e-4);
            assert!(
                (path[64][0].as_f64().unwrap() + 7721000. * (1. + ecc) / (1. - ecc)).abs() < 1e-4
            );
            q["at_us"] = initial["period_us"].clone();
            q["samples"] = json!(0);
            let next: Value = serde_json::from_str(&orbit(&q.to_string()).unwrap()).unwrap();
            assert_eq!(initial["position_m"], next["position_m"]);
            q["at_us"] = json!(9007199254740993_i64);
            assert!(orbit(&q.to_string()).is_err());
        }
    }
}
#[cfg(feature = "predictive")]
mod planner;
#[cfg(feature = "predictive")]
pub use planner::Planner;
#[cfg(feature = "stream")]
mod stream;
#[cfg(feature = "stream")]
pub use stream::Receiver;
