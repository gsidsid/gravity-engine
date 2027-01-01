//! A returning panel and a solid occupy the same flight interval.
use super::*;

// Same level patch as the standalone tests of the drawn trunk geometry.
const GROVE: [f64; 2] = [100., 1200.];

/// Aim the intact wing (negative body Z) either along the north edge of
/// a real roof at Range 04 or past surveyed stems in the alpine chart.
fn flight(roof: bool, dt: f64) -> Value {
    let mut q = released();
    q["world"] = if roof {
        json!({"theme":"alpine","seed":2026,"port":true,
            "place":[45309500,118462900],"globe":true})
    } else {
        json!({"theme":"alpine","seed":7})
    };
    q["site"] = json!({"structures":roof,"rocks":[]});
    q["balance"] = json!({"center":[0.,0.,-0.625],"rotational":[2500.,3100.,3400.]});
    let key: WorldKey = serde_json::from_value(q["world"].clone()).unwrap();
    let w = key.resolve().unwrap();
    let pull = Pull::of(key.globe);
    let [x, z] = if roof { [1502., -1083.] } else { GROVE };
    let up = w.on_planet(Vec3::new(pull.r, x, -z).normalize());
    let (h, side) = if roof {
        (210.6, -1.)
    } else {
        (w.support(up * pull.r, 0.).unwrap().height + 15., 1.)
    };
    let south = w.on_planet(Vec3::y()).cross(&up).normalize() * side;
    let turn = Rotation::from_matrix(&Matrix3::from_columns(&[up.cross(&south), up, south]));
    let p = up * (pull.r + h);
    let speed = if roof {
        -up * 200.
    } else {
        turn * Vec3::x() * 240.
    };
    let velocity = pull.turn().cross(&p) + speed;
    let pose = |p| {
        let mut e = end(p, velocity);
        e["attitude_xyzw"] = json!(canonical(&turn));
        e
    };
    q["from"] = pose(p);
    q["to"] = pose(p + velocity * dt);
    q["step_s"] = json!(dt);
    let row = &mut q["debris"][0];
    row["turn"] = json!(canonical(&turn));
    row["armed"] = json!(true);
    row["at_m"] = json!(p + up * 150.);
    row["velocity_m_s"] = json!(velocity);
    q
}

fn returning(q: &mut Value, offset: Vec3, speed: Vec3) {
    let p = v(&q["from"]["position_m"]);
    let velocity = v(&q["from"]["velocity_m_s"]);
    let row = &mut q["debris"][0];
    let turn = rotation(serde_json::from_value(row["turn"].clone()).unwrap()).unwrap();
    row["at_m"] = json!(p + turn * offset);
    row["velocity_m_s"] = json!(velocity + turn * speed);
}

fn stem(id: u32, x: f64, z: f64, radius: f64) -> [f64; 12] {
    [
        f64::from(id),
        GROVE[0] + x,
        GROVE[1] + z,
        2.,
        0.,
        0.,
        0.,
        radius,
        0.,
        30.,
        0.,
        radius,
    ]
}

fn mixed(q: &Value, trunks: &[f64]) -> Value {
    let out = debris_nearby(&q.to_string(), trunks).unwrap();
    serde_json::from_str(&out).unwrap()
}

/// In the absence of a returning blow all contact fields must match the
/// standalone solver, including material width, marks and fall direction.
fn compare(q: &Value, trunks: &[f64]) -> Value {
    let result = mixed(q, trunks);
    let mut direct = q.clone();
    for key in ["site", "debris", "release"] {
        direct.as_object_mut().unwrap().remove(key);
    }
    direct["structures"] = q["site"]["structures"].clone();
    direct["rocks"] = q["site"]["rocks"].clone();
    direct["lost"] = json!([]);
    direct["trunks"] = json!([]);
    let raw = solid::bump_nearby(&direct.to_string(), trunks)
        .unwrap()
        .unwrap();
    let only: Value = serde_json::from_str(&raw).unwrap();
    assert_eq!(result["hits"], only["hits"]);
    assert_eq!(result["felled"], only["felled"]);
    for key in ["position_m", "velocity_m_s", "omega_rad_s"] {
        assert!((v(&result[key]) - v(&only[key])).norm() < 1e-7, "{key}");
    }
    let turn =
        |r: &Value| rotation(serde_json::from_value(r["attitude_xyzw"].clone()).unwrap()).unwrap();
    assert!(turn(&result).angle_to(&turn(&only)) < 1e-9);
    result
}

#[test]
fn a_return_before_the_roof_edge_removes_the_predicted_wing_strike() {
    let mut q = flight(true, 0.02);
    let alone = compare(&q, &[]);
    assert_eq!(alone["hits"][0]["kind"], "structure");
    assert_eq!(alone["hits"][0]["part"], 1);
    returning(&mut q, Vec3::new(0., 1.5, -3.9), -Vec3::y() * 350.);
    let mixed = run(&q);
    assert_eq!(mixed["hits"].as_array().unwrap().len(), 1, "{mixed}");
    let first = &mixed["hits"][0];
    assert_eq!(first["kind"], "debris");
    assert_eq!(first["part"], 1);
    assert!(first["fraction"].as_f64().unwrap() < alone["hits"][0]["fraction"].as_f64().unwrap());
    assert_eq!(mixed["felled"], json!([]));
}

#[test]
fn only_the_first_collision_can_sever_the_wing() {
    let mut q = flight(false, 0.02);
    returning(&mut q, Vec3::new(6., 0., -3.9), -Vec3::x() * 500.);
    let early = compare(&q, &stem(1, 2.2, -3., 0.36));
    let late = mixed(&q, &stem(1, 5., -3., 0.36));
    for (result, kind) in [(&early, "trunk"), (&late, "debris")] {
        let hits = result["hits"].as_array().unwrap();
        assert_eq!(hits.len(), 1, "{result}");
        assert_eq!(hits[0]["kind"], kind);
        assert_eq!(hits[0]["part"], 1);
        assert_eq!(result["felled"], json!([]));
    }
    // Smaller wood breaks first. The next limit depends on which way
    // the damaged wing has bent relative to the returning blow.
    let both = mixed(&q, &stem(71, 2.2, -3., 0.05));
    let hits = both["hits"].as_array().unwrap();
    assert_eq!(hits.len(), 2, "{both}");
    assert_eq!(both["felled"][0]["id"], 71);
    assert_eq!(hits[0]["kind"], "trunk");
    assert_eq!(hits[1]["kind"], "debris");
    assert!(hits[0]["fraction"].as_f64().unwrap() < hits[1]["fraction"].as_f64().unwrap());
    let design = airframe::design(&q["parts"].to_string()).unwrap();
    let levels: Vec<Level> = serde_json::from_value(q["wear"].clone()).unwrap();
    let mut wear = harm::Harm::new(&design.frame, &levels, &[], [1.; harm::NODES]).unwrap();
    let first = serde_json::from_value(hits[0].clone()).unwrap();
    let next: harm::Hit = serde_json::from_value(hits[1].clone()).unwrap();
    wear.hit(&design.frame, &first, 1000.);
    let limit = |level| design.frame.break_j(1, level, next.normal, 1000.).unwrap();
    let remaining = limit(wear.parts[1]);
    assert!((remaining - limit(levels[1])).abs() > 1.);
    assert!((next.energy_j - remaining).abs() < 1e-6);
}

#[test]
fn a_static_and_returning_touch_at_the_start_use_a_stable_tie_break() {
    let mut q = flight(false, 0.02);
    returning(&mut q, Vec3::new(2.22, 0., -3.9), -Vec3::x() * 500.);
    let dynamic = run(&q);
    assert_eq!(dynamic["hits"][0]["kind"], "debris");
    assert_eq!(dynamic["hits"][0]["fraction"], 0.);
    let result = compare(&q, &stem(2, 1.27, -3., 0.36));
    assert_eq!(result["hits"][0]["kind"], "trunk");
    assert_eq!(result["hits"][0]["fraction"], 0.);
    assert_eq!(result["hits"].as_array().unwrap().len(), 1);
}

#[test]
fn a_return_can_turn_the_nose_into_a_previously_clear_stem() {
    let mut q = flight(false, 0.05);
    // The starboard wing is missing. This trunk clears the initial
    // straight path of every remaining part, even with the broad phase pad.
    let tree = stem(91, 10., 1.12, 0.06);
    assert_eq!(mixed(&q, &tree)["hits"], json!([]));
    returning(&mut q, Vec3::new(2.55, 0., -2.7), Vec3::z() * 40.);
    let out = mixed(&q, &tree);
    let hits = out["hits"].as_array().unwrap();
    assert_eq!(hits[0]["kind"], "debris");
    assert_eq!(hits[0]["part"], 0);
    assert!(hits.iter().skip(1).any(|h| h["kind"] == "trunk"), "{out}");
    assert_eq!(out["felled"][0]["id"], 91);
}

#[test]
fn a_stand_shares_one_six_blow_budget_across_short_fragment_legs() {
    let q = flight(false, 0.08);
    let trunks: Vec<_> = (0..9)
        .flat_map(|i| stem(i, 3. + 2. * f64::from(i), 0., 0.03))
        .collect();
    let out = compare(&q, &trunks);
    assert_eq!(out["hits"].as_array().unwrap().len(), 6);
    assert_eq!(out["felled"].as_array().unwrap().len(), 6);
    assert_eq!(out["felled"][5]["id"], 5);
}

#[test]
fn only_a_short_piloted_step_can_request_the_survey() {
    let mut q = flight(false, 0.02);
    let input = q.to_string();
    assert!(debris_nearby(&input, &[1., 2., 3., 4.]).is_err());
    let mut unknown = q.clone();
    unknown["site"]["rocks"] = json!([[0, 0]]);
    assert!(debris(&unknown.to_string()).unwrap_err().contains("rock"));
    for (field, value) in [
        ("release", json!(true)),
        ("grounded", json!(true)),
        ("orphaned", json!(true)),
        ("world", Value::Null),
        ("debris", json!([])),
        ("step_s", json!(0.)),
        ("step_s", json!(1.1)),
    ] {
        let mut bad = q.clone();
        bad[field] = value;
        assert!(debris(&bad.to_string()).is_err(), "{field}");
    }
    let mut clear = run(&q);
    assert_eq!(
        clear.as_object_mut().unwrap().remove("felled"),
        Some(json!([]))
    );
    q.as_object_mut().unwrap().remove("site");
    assert_eq!(run(&q), clear);
    assert!(debris_nearby(&q.to_string(), &stem(9, 2., 0., 0.1)).is_err());
}
