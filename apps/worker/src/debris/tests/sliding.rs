use super::*;

// The same thirtieth of a second at 30, 60, 120 and 240 Hz, with
// 64 short steps as the reference. Compare vectors, not just speeds.
fn advance(input: &Value, steps: u32) -> Value {
    let mut q = input.clone();
    let dt = 1. / (30. * f64::from(steps));
    q["step_s"] = json!(dt);
    for i in 0..steps {
        q["time_s"] = json!(dt * f64::from(i));
        q["debris"] = run(&q)["debris"].take();
    }
    q["debris"].take()
}

fn errors(a: &Value, b: &Value) -> (f64, f64) {
    let drift = |field: &str| (v(&a[field]) - v(&b[field])).norm();
    (drift("velocity_m_s"), drift("spin_rad_s"))
}

#[test]
fn both_corners_can_strike_another_fast_panel_in_one_step() {
    let mut q = request();
    q["wear"][1]["away"] = json!(2);
    q["debris"] = run(&q)["debris"].take();
    q["release"] = json!(false);
    q["mass_kg"] = json!(600.);
    let origin = v(&q["from"]["position_m"]) + Vec3::z() * 100.;
    q["debris"][0]["at_m"] = json!(origin);
    q["debris"][0]["armed"] = json!(true);
    let d = &mut q["debris"][1];
    d["armed"] = json!(true);
    d["turn"] = json!(canonical(&Rotation::from_axis_angle(&Vec3::y_axis(), -0.2)));
    d["at_m"] = json!(origin + Vec3::x() * 2.9);
    let speed = Vec3::new(-140., 0., -40.);
    d["velocity_m_s"] = json!(speed);
    let reference = advance(&q, 64);
    for steps in [1, 2, 4, 8] {
        let rows = advance(&q, steps);
        let (dv, dw) = errors(&rows[1], &reference[1]);
        assert!(dv < 0.05 && dw < 2., "{steps} steps: {dv} m/s, {dw} rad/s");
        // Each group is 200 kg. Opposite impulses transfer speed but
        // only the common fall changes their combined linear momentum.
        assert!(v(&rows[0]["velocity_m_s"]).norm() > 50.);
        let total = v(&rows[0]["velocity_m_s"]) + v(&rows[1]["velocity_m_s"]);
        let gravity = origin * (-Pull::OLDER.mu / origin.norm().powi(3));
        assert!((total - speed - gravity * (2. / 30.)).norm() < 1e-5);
    }
    let expected = advance(&q, 2);
    q["debris"].as_array_mut().unwrap().reverse();
    assert_eq!(advance(&q, 2), expected);
}

#[test]
fn a_spinning_panel_slides_onto_the_roof_across_a_frame_boundary() {
    let mut q = released();
    q["world"] =
        json!({"theme":"alpine","seed":2026,"port":true,"place":[45309500,118462900],"globe":true});
    let w = serde_json::from_value::<WorldKey>(q["world"].clone())
        .unwrap()
        .resolve()
        .unwrap();
    let pull = Pull::GLOBE;
    // From 80 cm beyond the north lip of the Range 04 roof to 1 m
    // inside it. The first corner starts the spin. On a coarse step
    // the other corner used to pass through the roof unchecked.
    for (z, tilt) in [(-0.8, 0.1), (0., 0.1), (1., -0.2)] {
        let up = w.on_planet(Vec3::new(pull.r, 1502., 1081. - z).normalize());
        let south = w.on_planet(Vec3::y()).cross(&up).normalize();
        let turn = Rotation::from_matrix(&Matrix3::from_columns(&[up.cross(&south), up, south]));
        let p = up * (pull.r + 209.5);
        let d = &mut q["debris"][0];
        d["at_m"] = json!(p);
        d["turn"] = json!(canonical(
            &(turn * Rotation::from_euler_angles(tilt, 0., 0.))
        ));
        d["velocity_m_s"] = json!(pull.turn().cross(&p) - up * 80. + south * 120.);
        d["armed"] = json!(true);
        let reference = advance(&q, 64);
        for steps in [1, 2, 4, 8] {
            let rows = advance(&q, steps);
            let (dv, dw) = errors(&rows[0], &reference[0]);
            assert!(
                dv < 9. && dw < 8.,
                "z={z}, {steps} steps: {dv} m/s, {dw} rad/s"
            );
            let at = v(&rows[0]["at_m"]);
            let relative = v(&rows[0]["velocity_m_s"]) - pull.turn().cross(&at);
            assert!(at.norm() >= pull.r + 209. && relative.dot(&up) > -5.);
        }
    }
}
