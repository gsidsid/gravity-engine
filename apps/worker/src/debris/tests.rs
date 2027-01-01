use super::*;
use serde_json::{Value, json};

mod site;
mod sliding;

fn box_points(center: [f64; 3], half: [f64; 3]) -> [[f64; 3]; 8] {
    std::array::from_fn(|i| {
        std::array::from_fn(|k| center[k] + if i & (1 << k) == 0 { -half[k] } else { half[k] })
    })
}
fn v(q: &Value) -> Vec3 {
    serde_json::from_value(q.clone()).unwrap()
}
fn run(q: &Value) -> Value {
    let out = debris(&q.to_string()).unwrap();
    serde_json::from_str(&out).unwrap()
}
fn end(p: Vec3, v: Vec3) -> Value {
    json!({"position_m":p,"velocity_m_s":v,"attitude_xyzw":[0.,0.,0.,1.]})
}
/// Four entirely generic convex parts. The starboard wing carries a flap.
/// Use exact mass ratios to check both sides of the exchange of momentum.
fn request() -> Value {
    let p = Vec3::x() * 6_710_000.;
    let wing = |side, weight| {
        json!({
            "points_m":box_points([0.,0.,side],[1.,0.1,1.5]),"mass_share":weight,"lifting":true,"on":0
        })
    };
    let mut wear = vec![Level::default(); 4];
    wear[2].away = 1;
    wear[3].away = 1;
    json!({
        "parts":[
            {"points_m":box_points([0.;3],[2.,1.,1.]),"mass_share":60.},
            wing(-2.5,20.),wing(2.5,15.),
            {"points_m":box_points([-1.35,0.,2.5],[0.25,0.08,1.5]),"lifting":true,"on":2,"mass_share":5.}
        ],
        "release":true, "step_s":0., "time_s":0., "omega_rad_s":[0.,0.,0.],
        "from":end(p,Vec3::zeros()),"to":end(p,Vec3::zeros()),
        "mass_kg":800.,"inertia_kg_m2":3500.,"dry_kg":1000.,"wear":wear
    })
}

fn released() -> Value {
    let mut q = request();
    q["debris"] = run(&q)["debris"].clone();
    q["release"] = json!(false);
    q["step_s"] = json!(0.02);
    q
}

#[test]
fn release_preserves_pose_rigid_velocity_and_does_not_duplicate_children() {
    let mut q = request();
    let p = v(&q["to"]["position_m"]);
    let w = Vec3::new(0.1, 2., 0.5);
    let r = Rotation::from_euler_angles(0.4, 0.1, 0.8);
    let speed = Vec3::new(34., 7600., 3.);
    q["omega_rad_s"] = json!(w);
    q["to"]["attitude_xyzw"] = json!(canonical(&r));
    q["to"]["velocity_m_s"] = json!(speed);
    let out = run(&q);
    let d = &out["debris"][0];
    assert_eq!(d["id"], 3);
    assert_eq!(d["parts"], json!([2, 3]));
    let center = Vec3::new(-1.35 * 0.25, 0., 2.5);
    assert!((v(&d["center_m"]) - center).norm() < 1e-7, "{d}");
    assert!((v(&d["at_m"]) - p - r * center).norm() < 1e-7);
    assert!((v(&d["velocity_m_s"]) - speed - r * w.cross(&center)).norm() < 1e-7);
    q["debris"] = out["debris"].clone();
    q["step_s"] = json!(10.);
    assert_eq!(
        run(&q)["debris"],
        out["debris"],
        "release must not advance older rows"
    );
    q["debris"] = json!([d, d]);
    assert!(
        debris(&q.to_string()).is_err(),
        "duplicate mass must be rejected"
    );
}

#[test]
fn a_full_outboard_tank_shifts_the_mass_but_not_the_contact_surface() {
    let mut q = request();
    let p = v(&q["from"]["position_m"]);
    let mut sweep = |kg, shift| {
        q["release"] = json!(true);
        q["step_s"] = json!(0.);
        q["debris"] = json!([]);
        q["outlets"] = json!([{"part":2,"at_m":[0.,0.,2.5],"force_n":[0.,0.,0.],
            "fuel_kg":kg,"exhaust_m_s":1000.,"tanks":[[3,1.]]}]);
        let mut row = run(&q)["debris"][0].clone();
        let center = v(&row["center_m"]);
        assert!((center - Vec3::new(shift, 0., 2.5)).norm() < 1e-8);
        // Same points in the same world poses. Recentring a contact
        // hull on the tank would move this blow by more than half a metre.
        row["at_m"] = json!(p + Vec3::x() * 20. + center);
        row["velocity_m_s"] = json!([-3000., 0., 0.]);
        q["debris"] = json!([row]);
        q["step_s"] = json!(0.015);
        q["release"] = json!(false);
        let hit = &run(&q)["hits"][0];
        assert_eq!(hit["part"], 0);
        hit["fraction"].as_f64().unwrap()
    };
    let empty = sweep(0., -1.35 * 0.25);
    let full = sweep(200., -1.35 * 0.625);
    assert!((full - empty).abs() < 1e-7, "{full} vs {empty}");
}

#[test]
fn newly_opened_seam_is_safe_then_a_return_strikes_the_retained_part() {
    let mut q = released();
    let p = v(&q["from"]["position_m"]);
    let out = run(&q);
    assert_eq!(out["hits"], json!([]), "shared seam is not an impact");
    // At this point the wing still touches the root. Debiting a second
    // hit to an adjacent panel on the same separation would be spurious.
    let mut tearing = q.clone();
    tearing["debris"][0]["velocity_m_s"] = json!([0., 0., -200.]);
    assert_eq!(run(&tearing)["hits"], json!([]));
    let mut d = out["debris"][0].clone();
    d["at_m"] = json!(p + Vec3::x() * 20.);
    d["velocity_m_s"] = json!([-3000., 0., 0.]);
    q["debris"] = json!([d]);
    q["step_s"] = json!(0.015);
    let out = run(&q);
    let hit = &out["hits"][0];
    assert_eq!(hit["kind"], "debris", "{out}");
    assert_eq!(hit["part"], 0);
    assert!(hit["speed_m_s"].as_f64().unwrap() > 2999.);
    assert!(hit["fraction"].as_f64().unwrap() < 0.5);
    assert!(hit["energy_j"].as_f64().unwrap() > 1e6);
    let bulk = v(&out["velocity_m_s"]);
    let detached = v(&out["debris"][0]["velocity_m_s"]);
    let gravity = -Pull::OLDER.mu / p.norm_squared() * 0.015;
    assert!(
        (bulk * 800. + (detached - Vec3::x() * (gravity - 3000.)) * 200.).norm() < 0.02,
        "{out}"
    );
    assert!(bulk.x < 0. && detached.x > -3000.);
    assert_eq!(out["debris"][0]["armed"], true);
    let design = airframe::design(&q["parts"].to_string()).unwrap();
    let wear: Vec<Level> = serde_json::from_value(q["wear"].clone()).unwrap();
    let mut damage = harm::Harm::new(&design.frame, &wear, &[], [1.; 4]).unwrap();
    damage.hit(
        &design.frame,
        &serde_json::from_value(hit.clone()).unwrap(),
        1000.,
    );
    assert!(damage.parts[0].damage > 0.);
}

#[test]
fn returning_panel_transfers_momentum_at_the_remaining_centre_or_the_ground() {
    let mut q = released();
    let p = v(&q["from"]["position_m"]);
    let c = Vec3::new(0., 0.4, -0.625);
    q["balance"] = json!({"center":c, "rotational":[2200.,3200.,3800.]});
    q["debris"][0]["at_m"] = json!(p + Vec3::x() * 7.);
    q["debris"][0]["velocity_m_s"] = json!([-350., 0., 0.]);

    // Identical coast under gravity with no ship in the way.
    let mut alone = q.clone();
    alone["orphaned"] = json!(true);
    let free = run(&alone);
    assert_eq!(free["hits"], json!([]));
    let out = run(&q);
    assert_eq!(out["hits"][0]["part"], 0, "{out}");
    let turn = rotation(serde_json::from_value(out["attitude_xyzw"].clone()).unwrap()).unwrap();
    let omega = v(&out["omega_rad_s"]);
    assert!(omega.norm() > 0.1);
    let move_of = |key: &str| v(&out["debris"][0][key]) - v(&free["debris"][0][key]);
    let dx = v(&out["position_m"]) - p + turn * c - c;
    let dv = v(&out["velocity_m_s"]) + turn * omega.cross(&c);
    assert!((dx * 800. + move_of("at_m") * 200.).norm() < 1e-4);
    assert!((dv * 800. + move_of("velocity_m_s") * 200.).norm() < 1e-4);

    q["grounded"] = json!(true);
    let parked = run(&q);
    for key in ["position_m", "velocity_m_s", "attitude_xyzw"] {
        assert_eq!(parked[key], q["to"][key]);
    }
    assert_eq!(parked["omega_rad_s"], q["omega_rad_s"]);
    assert_eq!(parked["hits"][0]["at_m"], out["hits"][0]["at_m"]);
    assert!(parked["hits"][0]["energy_j"].as_f64().unwrap() > 0.);
    assert!(v(&parked["debris"][0]["velocity_m_s"]).x > v(&out["debris"][0]["velocity_m_s"]).x);
    q["balance"]["rotational"][2] = json!(0.);
    assert!(debris(&q.to_string()).is_err());
}

#[test]
fn only_an_unpiloted_wreck_may_include_the_whole_remaining_hull() {
    let mut q = released();
    q["step_s"] = json!(0.);
    let mut body = q["debris"][0].clone();
    body["id"] = json!(1);
    body["parts"] = json!([0, 1]);
    q["debris"].as_array_mut().unwrap().push(body);
    assert!(debris(&q.to_string()).is_err());
    q["orphaned"] = json!(true);
    assert_eq!(run(&q)["debris"].as_array().unwrap().len(), 2);
    q["debris"][1]["parts"] = json!([0]);
    assert!(debris(&q.to_string()).is_err());
    q["debris"][1]["parts"] = json!([0, 2]);
    assert!(debris(&q.to_string()).is_err());
}

#[test]
fn a_returning_group_can_tear_off_the_other_wing_but_not_a_missing_one() {
    let mut q = released();
    let p = v(&q["from"]["position_m"]);
    let d = &mut q["debris"][0];
    d["at_m"] = json!(p + Vec3::new(6., 0., -3.9));
    d["velocity_m_s"] = json!([-500., 0., 0.]);
    let result = run(&q);
    let hits = result["hits"].as_array().unwrap();
    assert_eq!(hits.len(), 1, "{result}");
    let hit: harm::Hit = serde_json::from_value(hits[0].clone()).unwrap();
    let design = airframe::design(&q["parts"].to_string()).unwrap();
    assert_eq!(hit.part, 1);
    let limit = design
        .frame
        .break_j(1, Level::default(), hit.normal, 1000.)
        .unwrap();
    assert!((hit.energy_j - limit).abs() < 1e-6);
    assert!(v(&result["velocity_m_s"]).norm() < 2.);
    q["wear"][1]["away"] = json!(2);
    assert_eq!(run(&q)["hits"], json!([]));
}

#[test]
fn broken_pieces_keep_separate_ids_and_exchange_impulses() {
    let mut q = request();
    q["wear"][1]["away"] = json!(255);
    q["wear"][2]["away"] = json!(255);
    q["wear"][3]["away"] = json!(255);
    let mut rows = run(&q)["debris"].clone();
    assert_eq!(rows.as_array().unwrap().len(), 3);
    let p = v(&q["from"]["position_m"]) + Vec3::z() * 80.;
    for (k, s) in [(0, -1.), (1, 1.), (2, 8.)] {
        rows[k]["at_m"] = json!(p + Vec3::x() * (10. * s));
        rows[k]["velocity_m_s"] = json!(Vec3::x() * (-s * 100.));
    }
    q["step_s"] = json!(0.11);
    q["release"] = json!(false);
    q["debris"] = rows;
    let answer = run(&q);
    let out = &answer["debris"];
    assert_eq!(answer["hits"], json!([]));
    let a = v(&out[0]["velocity_m_s"]);
    let b = v(&out[1]["velocity_m_s"]);
    let c = v(&out[2]["velocity_m_s"]);
    assert!(a.x < 90. && c.x > -790., "{out}");
    let gravity = -Pull::OLDER.mu / p.norm_squared() * 0.11;
    let momentum = a * 200. + b * 150. + c * 50.;
    assert!(
        (momentum - Vec3::x() * (-35000. + gravity * 400.)).norm() < 0.01,
        "{momentum}"
    );
    q["debris"].as_array_mut().unwrap().reverse();
    assert_eq!(run(&q), answer);
}

#[test]
fn a_newly_released_motor_spends_only_the_unpaid_part_of_its_first_burn() {
    let mut q = request();
    q["step_s"] = json!(0.02);
    q["hits"] = json!([{"part":2,"at_m":[0.,0.,2.5],"normal":[1.,0.,0.],
        "fraction":0.25,"speed_m_s":20.,"energy_j":100.,"width_m":0.3}]);
    q["outlets"] = json!([{"part":2,"force_n":[10000.,0.,0.],"at_m":[0.,0.,3.],
        "fuel_kg":0.3,"exhaust_m_s":1000.}]);
    // 10 kg/s for the final 15 ms. No credit can add to the
    // end-of-step fuel, and the physical impulse is always delivered.
    for (paid, left) in [(0., 0.15), (0.08, 0.23), (0.2, 0.3)] {
        q["paid_burn_kg"] = json!(paid);
        let d = &run(&q)["debris"][0];
        let fuel = d["outlets"][0]["fuel_kg"].as_f64().unwrap();
        assert!((fuel - left).abs() < 1e-10);
        assert!(v(&d["spin_rad_s"]).y > 0.1);
    }
    q["paid_burn_kg"] = json!(-1.);
    assert!(debris(&q.to_string()).is_err());
}

#[test]
fn a_powered_piece_turns_under_an_off_center_burn_and_runs_out_of_fuel() {
    let mut q = released();
    let p = v(&q["from"]["position_m"]) + Vec3::z() * 50.;
    let d = &mut q["debris"][0];
    d["at_m"] = json!(p);
    let center = v(&d["center_m"]);
    d["outlets"] = json!([{"part":2,"force_n":[10000.,0.,0.],"at_m":center+Vec3::z(),"fuel_kg":0.15,"exhaust_m_s":1000.}]);
    let out = run(&q);
    let row = &out["debris"][0];
    assert!(row.get("outlets").is_none());
    assert!(v(&row["spin_rad_s"]).y > 0.1);
    let gravity = -Pull::OLDER.mu / p.norm_squared() * 0.02;
    let dv = v(&row["velocity_m_s"]) - Vec3::x() * gravity;
    assert!((dv.norm() - 150. / 200.075).abs() < 1e-6, "{row}");
    q["debris"] = out["debris"].clone();
    let coast = run(&q);
    assert!((v(&coast["debris"][0]["velocity_m_s"]) - dv - Vec3::x() * gravity * 2.).norm() < 2e-5);
}

#[test]
fn a_remote_fragment_coasts_and_a_resting_one_rotates_with_the_planet() {
    let mut q = released();
    let p = Vec3::y() * 7_100_000.;
    let speed = Vec3::z() * (Pull::OLDER.mu / p.norm()).sqrt();
    q["debris"][0]["at_m"] = json!(p);
    q["debris"][0]["velocity_m_s"] = json!(speed);
    q["step_s"] = json!(120.);
    let coast = run(&q);
    let expected = gravity_dynamics::coast(Pull::OLDER.mu, p.into(), speed.into(), 120.).unwrap();
    assert!((v(&coast["debris"][0]["at_m"]) - Vec3::from(expected.0)).norm() < 1e-6);
    let p = Vec3::z().cross(&Vec3::x()) * (Pull::OLDER.r + 0.1);
    let at = Rotation::from_scaled_axis(Pull::OLDER.turn() * 120.) * p;
    q["debris"][0]["at_m"] = json!(p);
    q["debris"][0]["resting"] = json!(true);
    q["world"] = json!({"theme":"alpine","seed":7,"place":[0,-90_000_000]});
    let rest = run(&q);
    assert_eq!(rest["debris"][0]["resting"], true);
    assert!((v(&rest["debris"][0]["at_m"]) - at).norm() < 1e-6);
    assert!((v(&rest["debris"][0]["velocity_m_s"]) - Pull::OLDER.turn().cross(&at)).norm() < 1e-7);
}

#[test]
fn orbital_guard_excludes_fast_tangential_coasts_but_promotes_descent_and_thrust() {
    for pull in [Pull::OLDER, Pull::GLOBE] {
        let p = Vec3::x() * (pull.r + AIR_M + 1200.);
        let v = Vec3::y() * (pull.mu / p.norm()).sqrt();
        assert!(vacuum_seconds(pull, p, v, 0.).is_infinite());
        assert!(vacuum_seconds(pull, p, v, 100.) < 12.);
        let inward = -Vec3::x() * 100.;
        let t = vacuum_seconds(pull, p, inward, 0.);
        let (r, _) = gravity_dynamics::coast(pull.mu, p.into(), inward.into(), t).unwrap();
        assert!(Vec3::from(r).norm() >= pull.r + AIR_M);
        assert!((7. ..12.).contains(&t));
        assert_eq!(vacuum_seconds(pull, Vec3::x() * pull.r, v, 0.), 0.);
    }
}

/// A thin face lands on rotating level ground, sleeps, and is awakened
/// by an actual return pass. All checks go through the checkpoint API.
#[test]
fn a_falling_piece_can_settle_and_be_struck_again() {
    let mut q = released();
    let pull = Pull::OLDER;
    let p = Vec3::x() * (pull.r + 8.);
    let turn = Rotation::from_scaled_axis(-Vec3::z() * std::f64::consts::FRAC_PI_2);
    q["debris"][0]["turn"] = json!(canonical(&turn));
    q["debris"][0]["at_m"] = json!(p);
    q["debris"][0]["velocity_m_s"] = json!(pull.turn().cross(&p) - Vec3::x() * 10.);
    q["debris"][0]["spin_rad_s"] = json!(turn.inverse_transform_vector(&pull.turn()));
    q["step_s"] = json!(0.025);
    for k in 0..240 {
        q["time_s"] = json!(0.025 * f64::from(k));
        let answer = run(&q);
        let row = &answer["debris"][0];
        assert!(v(&row["at_m"]).norm() > pull.r + 0.099, "{row}");
        q["debris"] = answer["debris"].clone();
        if row["resting"] == true {
            break;
        }
    }
    let row = &q["debris"][0];
    assert_eq!(row["resting"], true, "{row}");
    let p = v(&row["at_m"]);
    assert!(
        (p.norm() - pull.r - 0.1).abs() < 0.03,
        "height={}, {row}",
        p.norm() - pull.r
    );
    let speed = pull.turn().cross(&p);
    q["from"] = end(p + Vec3::x() * 8., speed - Vec3::x() * 500.);
    q["to"] = end(
        p + speed * 0.025 - Vec3::x() * 4.5,
        speed - Vec3::x() * 500.,
    );
    let awake = run(&q);
    assert_eq!(awake["hits"][0]["kind"], "debris", "{awake}");
    assert_ne!(awake["debris"][0]["resting"], true);
}

#[test]
fn a_tumbling_piece_conserves_inertial_angular_momentum_and_stays_bounded() {
    let q = request();
    let text = q["parts"].to_string();
    let design = airframe::design(&text).unwrap();
    let all = solid::hull(&text).unwrap();
    let shape = Shape::group(&design, &all, &[2, 3]).unwrap();
    let (mut r, mut spin) = (Rotation::identity(), Vec3::new(7., 1.8, 4.5));
    let l = shape.inertia * spin;
    let energy = spin.dot(&l);
    for _ in 0..1000 {
        (r, spin) = shape.turn(r, spin, 0.01);
        let momentum = shape.inertia * spin;
        assert!((r * momentum - l).norm() / l.norm() < 1e-8);
        assert!((spin.dot(&momentum) - energy).abs() / energy < 0.005);
    }
}

/// The Range 04 industrial podium catches loose panels above the apron.
/// A 3 m wide wing with its centre 1.2 m past the north lip must tip.
/// The gap between pylons and the space below the first skybridge remain
/// open at the same places where the piloted craft can pass.
#[test]
fn thin_panels_settle_on_roofs_but_tip_off_edges_and_fall_through_gaps() {
    let mut q = released();
    q["world"] = json!({"theme":"alpine","seed":2026,"port":true,
        "place":[45309500,118462900],"globe":true});
    q["globe"] = json!(true);
    let key: WorldKey = serde_json::from_value(q["world"].clone()).unwrap();
    let w = key.resolve().unwrap();
    let pull = Pull::GLOBE;
    let drop = |x: f64, z: f64, height: f64, sink: f64, hz: i32, frames: i32| {
        let mut q = q.clone();
        let up = w.on_planet(Vec3::new(pull.r, x, -z).normalize());
        let south = w.on_planet(Vec3::y()).cross(&up).normalize();
        let turn = Rotation::from_matrix(&Matrix3::from_columns(&[up.cross(&south), up, south]));
        let p = up * (pull.r + height);
        let row = &mut q["debris"][0];
        row["turn"] = json!(canonical(&turn));
        row["at_m"] = json!(p);
        row["velocity_m_s"] = json!(pull.turn().cross(&p) - up * sink);
        row["spin_rad_s"] = json!(turn.inverse_transform_vector(&pull.turn()));
        let dt = 1. / f64::from(hz);
        q["step_s"] = json!(dt);
        for k in 0..frames {
            q["time_s"] = json!(f64::from(k) * dt);
            q["debris"] = run(&q)["debris"].take();
            if q["debris"][0]["resting"] == true {
                break;
            }
        }
        let row = &q["debris"][0];
        (row["resting"] == true, v(&row["at_m"]).norm() - pull.r)
    };
    for hz in [30, 60, 120] {
        let (asleep, h) = drop(1502., -997., 209.099, 0.5, hz, hz);
        assert!(
            asleep && (h - 209.1).abs() < GAP_M,
            "roof {hz} Hz h={h} asleep={asleep}"
        );
        let (asleep, h) = drop(1502., -1082.2, 209.099, 0.08, hz, hz / 6);
        assert!(!asleep && h < 209.09, "ledge {hz} Hz h={h} asleep={asleep}");
    }
    for h in [255., 446.1] {
        let (asleep, end) = drop(1237., -989., h, 0.08, 60, 12);
        assert!(
            !asleep && end < h - 0.15,
            "opening h={h} end={end} asleep={asleep}"
        );
    }
}
