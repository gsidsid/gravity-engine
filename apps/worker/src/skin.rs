//! What the air leaves on the outside of a ship: heat, ice, snow and water on
//! each patch of its surface. For drawing. The structure behind a patch keeps
//! the temperature that `hardware` gives it, so nothing is heated twice.
//!
//! The caller keeps `frost` between calls. The same calls give the same result,
//! so a paused or replayed frame matches. Call it with steps of 0.1 to 1 s.
use crate::planet::{WeatherLevel, WorldKey};
use gravity_environment::skin::{Flow, Frost, Patch, share};
use gravity_spatial::{Vec3, rotation};
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Input {
    world: WorldKey,
    #[serde(default)]
    weather: WeatherLevel,
    /// Inertial, as in a flight state.
    position_m: [f64; 3],
    velocity_m_s: [f64; 3],
    time_s: f64,
    attitude_xyzw: [f64; 4],
    omega_rad_s: [f64; 3],
    /// Toward the sun in east, up and south, with the length of its light.
    #[serde(default)]
    sun_w_m2: [f64; 3],
    step_s: f64,
    /// Body axes: +X nose, +Y up, +Z right.
    patches: Vec<Patch>,
    /// Temperature of the structure behind each patch.
    inner_k: Vec<f64>,
    /// Conductance from the skin to that structure. A thin alloy panel is
    /// about 200 and a ceramic tile about 5.
    backing_w_m2_k: f64,
    /// Empty at the start of a flight.
    #[serde(default)]
    frost: Vec<Frost>,
}

#[derive(Serialize)]
struct Skin {
    temp_k: f64,
    /// Heat from the air. Negative when the air cools the skin.
    heat_w_m2: f64,
    /// Pressure over the rating of the patch.
    pressure_ratio: f64,
    /// Share of the stagnation heat that this patch takes.
    share: f64,
}

#[derive(Serialize)]
struct Output {
    /// The air as the ship meets it, in body axes.
    flow: Flow,
    /// Heat flux into a cold nose of 1 m radius.
    stagnation_w_m2: f64,
    recovery_k: f64,
    skin: Vec<Skin>,
    frost: Vec<Frost>,
}

pub fn run(input: &str) -> Result<String, String> {
    if input.len() > 65_536 {
        return Err("oversize skin request".into());
    }
    let q: Input = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let count = q.patches.len();
    if !(1..=128).contains(&count)
        || q.inner_k.len() != count
        || !(q.frost.is_empty() || q.frost.len() == count)
        || !(0. ..=1e12).contains(&q.time_s)
        || !(0. ..=1e5).contains(&q.backing_w_m2_k)
        || !q.inner_k.iter().all(|k| (1. ..=1e5).contains(k))
    {
        return Err("skin patches, temperatures or time outside limits".into());
    }
    q.weather.check(Some(q.world))?;
    let world = q.world.resolve()?;
    let r = Vec3::from(q.position_m);
    let up = r.try_normalize(1.).ok_or("invalid skin position")?;
    let (air, weather) = q
        .weather
        .observe(&world, r, (q.time_s * 1e6).round() as i64)?;
    let medium = world.planet.definition().medium();
    let turn = rotation(q.attitude_xyzw)?.inverse();
    let east = Vec3::z()
        .cross(&up)
        .try_normalize(1e-9)
        .unwrap_or_else(Vec3::y);
    let [e, u, s] = q.sun_w_m2;
    let sun = east * e + up * u + east.cross(&up) * s;
    let flow = Flow::new(
        &air,
        turn * (Vec3::from(q.velocity_m_s) - air.velocity_m_s),
        turn * up,
    )
    .in_medium(medium)
    .in_weather(&weather, turn * sun);
    flow.validate()?;
    let spin = Vec3::from(q.omega_rad_s);
    let (mut skin, mut frost) = (Vec::with_capacity(count), Vec::with_capacity(count));
    for (i, patch) in q.patches.iter().enumerate() {
        patch.validate()?;
        let load = patch.load(&flow, spin);
        let temp_k = patch.surface_in(
            load.as_ref(),
            q.inner_k[i],
            q.backing_w_m2_k,
            medium.around_k,
        );
        let old = q.frost.get(i).copied().unwrap_or_default();
        frost.push(old.advance(patch, &flow, spin, temp_k, q.step_s)?.0);
        let v = flow.velocity_m_s + spin.cross(&patch.offset_m);
        skin.push(Skin {
            temp_k,
            heat_w_m2: load.map_or(0., |l| l.heat_w(temp_k) / patch.area_m2),
            pressure_ratio: load.map_or(0., |l| l.pressure_ratio),
            share: share(v.dot(&patch.normal) / v.norm().max(1e-6)),
        });
    }
    serde_json::to_string(&Output {
        stagnation_w_m2: flow.stagnation_w_m2(),
        recovery_k: flow.recovery_k(),
        flow,
        skin,
        frost,
    })
    .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::run;
    use serde_json::{Value, json};

    fn ask(height: f64, speed: f64) -> Value {
        // The landing site is at +X. The ship flies east, belly down.
        let half = std::f64::consts::FRAC_1_SQRT_2;
        let patch = |normal: [f64; 3], radius: f64| {
            json!({"offset_m":[0.,0.,0.],"normal":normal,"area_m2":4.,"radius_m":radius,
                "rating_pa":60000.})
        };
        json!({"world":{"theme":"ice","seed":7,"port":false},"position_m":[6371000. + height,0.,0.],
            "velocity_m_s":[0.,speed + 465.,0.],"time_s":0.,"attitude_xyzw":[half,half,0.,0.],
            "omega_rad_s":[0.,0.,0.],"step_s":1.,"backing_w_m2_k":5.,"inner_k":[290.,290.,290.],
            "patches":[patch([1.,0.,0.],0.5),patch([0.,1.,0.],2.),patch([-1.,0.,0.],2.)]})
    }

    fn call(q: &Value) -> Value {
        serde_json::from_str(&run(&q.to_string()).unwrap()).unwrap()
    }

    #[test]
    fn the_leading_edge_glows_first_and_the_flow_is_in_body_axes() {
        let out = call(&ask(65_000., 6500.));
        let t = |i: usize| out["skin"][i]["temp_k"].as_f64().unwrap();
        println!("{} {} {}", t(0), t(1), t(2));
        assert!(t(0) > 1200. && t(0) > t(1) + 300. && t(1) > t(2));
        let v: [f64; 3] = serde_json::from_value(out["flow"]["velocity_m_s"].clone()).unwrap();
        assert!(
            v[0] > 6300. && v[1].abs() < 200. && v[2].abs() < 200.,
            "{v:?}"
        );
        assert!(out["flow"]["up"][1].as_f64().unwrap() > 0.999);
        assert!(out["flow"]["mach"].as_f64().unwrap() > 15.);
        assert!(out["stagnation_w_m2"].as_f64().unwrap() > 1e5);
        // Out of the air nothing is heated, and the skin settles near the hull.
        let space = call(&ask(400_000., 7000.));
        assert_eq!(space["skin"][0]["heat_w_m2"], json!(0.));
        assert!(space["skin"][0]["temp_k"].as_f64().unwrap() < 300.);
    }

    #[test]
    fn frost_carries_over_and_a_repeated_call_matches() {
        let mut q = ask(3000., 80.);
        q["frost"] = json!([
            {"ice_m":0.001,"snow_m":0.02,"wet":0.5},
            {"ice_m":0.,"snow_m":0.02,"wet":0.},
            {"ice_m":0.,"snow_m":0.,"wet":0.}]);
        let once = call(&q);
        assert_eq!(once, call(&q));
        let snow = |v: &Value| v["frost"][1]["snow_m"].as_f64().unwrap();
        assert!(snow(&once) < 0.02);
        q["frost"] = once["frost"].clone();
        assert!(snow(&call(&q)) < snow(&once));
        for (key, bad) in [
            ("step_s", json!(61.)),
            ("inner_k", json!([290.])),
            ("frost", json!([{"ice_m":1.,"snow_m":0.,"wet":0.}])),
            ("patches", json!([])),
            ("other", json!(1)),
        ] {
            let mut q = q.clone();
            q[key] = bad;
            assert!(run(&q.to_string()).is_err(), "{key}");
        }
    }
}
