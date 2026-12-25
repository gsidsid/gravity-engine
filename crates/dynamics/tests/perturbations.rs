//! Optional force fields against analytic rates, invariants and a SciPy reference.
use gravity_dynamics::eclipse::{Phase, Search, Shadow};
use gravity_dynamics::perturbations::{
    Circle, Fields, Fixed, LIGHT_M_S, Motion, Oblate, Sunlight, ThirdBody,
};
use gravity_dynamics::{Body, Field, PointMass, coast, integrate};
use gravity_spatial::Vec3;
use serde_json::Value;
use std::f64::consts::{PI, TAU};

const MU: f64 = 3.986004418e14;
const R: f64 = 6378137.;
const J2: f64 = 1.08262668e-3;
const AU: f64 = 1.495978707e11;
const SUN_W: f64 = 3.828e26;

fn craft(r_m: Vec3, v_m_s: Vec3) -> Body {
    Body {
        r_m,
        v_m_s,
        mass_kg: 200.,
    }
}
fn bits(b: &Body) -> [u64; 7] {
    let (r, v) = (b.r_m, b.v_m_s);
    [r.x, r.y, r.z, v.x, v.y, v.z, b.mass_kg].map(f64::to_bits)
}

/// Mean node and periapsis rates, from averages over the first and last whole orbit.
/// Short-period terms cancel because both averages cover the same phases.
fn rates(j2: f64, incl: f64, a: f64, e: f64, orbits: u32) -> [f64; 2] {
    const N: u32 = 48;
    let argp: f64 = 0.7;
    let node_axis = Vec3::x();
    let ahead = Vec3::new(0., incl.cos(), incl.sin());
    let p = a * (1. - e * e);
    let mut s = craft(
        (node_axis * argp.cos() + ahead * argp.sin()) * a * (1. - e),
        (ahead * argp.cos() - node_axis * argp.sin()) * (MU / p).sqrt() * (1. + e),
    );
    let oblate = Oblate::new(MU, R, j2, Vec3::z()).unwrap();
    let field = Fields(vec![&PointMass(MU), &oblate]);
    let step = TAU * (a.powi(3) / MU).sqrt() / f64::from(N);
    let elements = |s: &Body| {
        let h = s.r_m.cross(&s.v_m_s);
        let ecc = s.v_m_s.cross(&h) / MU - s.r_m.normalize();
        let node = Vec3::z().cross(&h);
        let argp = node.cross(&ecc).dot(&h.normalize()).atan2(node.dot(&ecc));
        [node.y.atan2(node.x), argp]
    };
    let (mut first, mut last) = ([0.; 2], [0.; 2]);
    for i in 0..orbits * N {
        let sum = match i / N {
            0 => Some(&mut first),
            k if k == orbits - 1 => Some(&mut last),
            _ => None,
        };
        if let Some(sum) = sum {
            let now = elements(&s);
            sum[0] += now[0];
            sum[1] += now[1];
        }
        s = integrate(s, &field, step, None, 60).unwrap();
    }
    let span = f64::from((orbits - 1) * N * N) * step;
    [0, 1].map(|k| (last[k] - first[k]) / span)
}

#[test]
fn oblateness_turns_orbits_at_the_secular_rates() {
    let (a, e) = (8.0e6_f64, 0.1);
    let n = (MU / a.powi(3)).sqrt();
    let unit = |j2: f64| 1.5 * j2 * n * (R / (a * (1. - e * e))).powi(2);
    let critical = (0.8_f64).sqrt().asin();
    let cases = [
        0.3,
        28.5_f64.to_radians(),
        critical,
        PI / 2.,
        97.8_f64.to_radians(),
        PI - critical,
        2.6,
    ];
    let error = |j2: f64, incl: f64, orbits| {
        let got = rates(j2, incl, a, e, orbits);
        let want = [-incl.cos(), 2. - 2.5 * incl.sin().powi(2)];
        [0, 1].map(|k| (got[k] / unit(j2) - want[k]).abs())
    };
    let mut worst = [0_f64; 2];
    for incl in cases {
        // The analytic rates are first order in J2, so the gap must shrink with J2.
        let real = error(J2, incl, 31);
        let small = error(J2 / 100., incl, 31);
        println!("{:7.3} deg: {real:?} {small:?}", incl.to_degrees());
        for k in 0..2 {
            worst[0] = worst[0].max(real[k]);
            worst[1] = worst[1].max(small[k]);
        }
    }
    println!("worst, in units of 1.5 J2 n (R/p)^2: {worst:?}");
    assert!(worst[0] < 1e-2 && worst[1] < 1e-4);
}

#[test]
fn oblateness_is_the_gradient_of_its_potential() {
    let pole = Vec3::new(0.3, -0.5, 0.8);
    let field = Oblate::new(MU, R, J2, pole).unwrap();
    let up = pole.normalize();
    let potential = |r: Vec3| {
        let s = r.normalize().dot(&up);
        -MU * J2 * R * R / r.norm().powi(3) * (1.5 * s * s - 0.5)
    };
    for r in [
        Vec3::new(7e6, 1e6, -2e6),
        Vec3::new(-1e6, 6e6, 9e6),
        up * 7e6,
        Vec3::new(5., 3., 0.) * 2e6,
    ] {
        let h = 200.;
        let slope = Vec3::from_fn(|k, _| {
            let mut d = Vec3::zeros();
            d[k] = h;
            (potential(r + d) - potential(r - d)) / (2. * h)
        });
        let a = field.acceleration(0., &craft(r, Vec3::zeros()));
        assert!((a - slope).norm() < 1e-7 * a.norm(), "{a} {slope}");
    }
    // Known signs: more pull over the equator, less over the poles.
    let level = pole.cross(&Vec3::x()).normalize();
    let a = |r: Vec3| field.acceleration(0., &craft(r, Vec3::zeros()));
    let unit = 1.5 * J2 * MU * R * R / 7e6_f64.powi(4);
    assert!((a(level * 7e6) + level * unit).norm() < 1e-14);
    assert!((a(up * 7e6) - up * 2. * unit).norm() < 1e-14);
}

#[test]
fn oblateness_conserves_energy_and_polar_momentum() {
    let mut s = craft(Vec3::new(7e6, 0., 1e6), Vec3::new(500., 4500., 6000.));
    let oblate = Oblate::new(MU, R, J2, Vec3::z()).unwrap();
    let field = Fields(vec![&oblate, &PointMass(MU)]);
    let held = |s: &Body| {
        let r = s.r_m.norm();
        let sine = s.r_m.z / r;
        let oblate = MU * J2 * R * R / r.powi(3) * (1.5 * sine * sine - 0.5);
        [
            s.v_m_s.norm_squared() / 2. - MU / r + oblate,
            s.r_m.cross(&s.v_m_s).z,
        ]
    };
    let before = held(&s);
    for _ in 0..24 {
        s = integrate(s, &field, 3600., None, 60).unwrap();
    }
    let after = held(&s);
    for k in 0..2 {
        assert!(
            (after[k] / before[k] - 1.).abs() < 1e-10,
            "{before:?} {after:?}"
        );
    }
}

#[test]
fn a_distant_body_leaves_only_its_tide() {
    let source = Vec3::new(0., 3.844e8, 0.);
    let mu = 4.9028e12;
    let at = |r: Vec3, source: Vec3| {
        ThirdBody::new(mu, Fixed(source))
            .unwrap()
            .acceleration(0., &craft(r, Vec3::zeros()))
    };
    // Where the plain difference is accurate, both forms agree.
    for r in [
        Vec3::new(3e8, 2e8, -1e8),
        Vec3::new(-4e8, 9e8, 0.),
        Vec3::new(1e7, 3.5e8, 2e6),
    ] {
        let d = source - r;
        let plain = mu * (d / d.norm().powi(3) - source / source.norm().powi(3));
        assert!((at(r, source) - plain).norm() < 1e-12 * plain.norm());
    }
    assert_eq!(at(Vec3::zeros(), source), Vec3::zeros());
    // Far away only the linear tide is left, which the plain difference loses.
    let far = Vec3::new(0., 1e17, 0.);
    let tide = mu / 1e17_f64.powi(3);
    let r = Vec3::new(3., 2., 1.) * 1e3;
    let want = Vec3::new(-r.x, 2. * r.y, -r.z) * tide;
    assert!((at(r, far) - want).norm() < 1e-12 * want.norm());
}

#[test]
fn sunlight_pushes_away_and_stops_in_shadow() {
    let sun = Fixed(Vec3::x() * -AU);
    let earth = Fixed(Vec3::zeros());
    let shadow = Shadow::new(&sun, 6.957e8, &earth, R).unwrap();
    let light = Sunlight::new(SUN_W, &sun, 40., 1.3)
        .unwrap()
        .shaded_by(shadow);
    let behind = |y: f64| craft(Vec3::new(4.2e7, y, 0.), Vec3::zeros());

    let open = behind(3e7);
    let flux = light.irradiance_w_m2(0., open.r_m).unwrap();
    assert!((flux - 1361.).abs() < 1.5, "{flux}");
    let away = open.r_m - sun.0;
    let push = light.acceleration(0., &open);
    let want = SUN_W / (4. * PI * away.norm_squared() * LIGHT_M_S) * 40. * 1.3 / 200.;
    assert!((push - away.normalize() * want).norm() < 1e-14 * want);
    assert!((push.norm() - 1.18e-6).abs() < 1e-8);

    assert_eq!(light.acceleration(0., &behind(0.)), Vec3::zeros());
    assert_eq!(light.irradiance_w_m2(0., Vec3::zeros()).unwrap(), 0.);
    let half = behind(R);
    let share = shadow.light(0., half.r_m).unwrap().fraction;
    assert!(share > 0.3 && share < 0.7, "{share}");
    let full = light.acceleration(0., &half).norm() / share;
    assert!((full / push.norm() - 1.).abs() < 1e-3);

    // Two bodies side by side each take their own part.
    let moon = Fixed(Vec3::new(-3e8, 7.5e6, 0.));
    let small = Shadow::new(&sun, 6.957e8, &moon, 1e5).unwrap();
    let place = Vec3::new(4.2e7, R + 1.2e5, 0.);
    let one = shadow.light(0., place).unwrap().fraction;
    let two = small.light(0., place).unwrap().fraction;
    assert!(one < 1. && two < 1., "{one} {two}");
    for pair in [[shadow, small], [small, shadow]] {
        let mut both = Sunlight::new(SUN_W, &sun, 40., 1.3).unwrap();
        for s in pair {
            both = both.shaded_by(s);
        }
        let share = both.fraction(0., place).unwrap();
        assert!((share - (one + two - 1.)).abs() < 1e-15);
    }
}

#[test]
fn fields_add_up_in_any_order() {
    let sun = Circle::new(Vec3::x() * AU, Vec3::z(), 1.99e-7).unwrap();
    let moon = Circle::new(Vec3::y() * 3.8e8, Vec3::new(0.1, 0., 1.), 2.66e-6).unwrap();
    let earth = Fixed(Vec3::zeros());
    let point = PointMass(MU);
    let oblate = Oblate::new(MU, R, J2, Vec3::z()).unwrap();
    let tide = ThirdBody::new(4.9e12, moon).unwrap();
    let light = Sunlight::new(SUN_W, &sun, 4., 1.5)
        .unwrap()
        .shaded_by(Shadow::new(&sun, 6.957e8, &earth, R).unwrap());
    let drag = |_: f64, s: &Body| s.v_m_s * -1e-9;
    let all: [&dyn Field; 5] = [&point, &oblate, &tide, &light, &drag];

    let start = craft(Vec3::new(7e6, 1e5, 3e5), Vec3::new(200., 5000., 5600.));
    let mut orders = vec![vec![]];
    for k in 0..5 {
        orders = orders
            .iter()
            .flat_map(|o: &Vec<usize>| {
                (0..=k).map(move |at| {
                    let mut o = o.clone();
                    o.insert(at, k);
                    o
                })
            })
            .collect();
    }
    assert_eq!(orders.len(), 120);
    let runs: std::collections::BTreeSet<_> = orders
        .iter()
        .map(|o| {
            let field = Fields(o.iter().map(|&i| all[i]).collect());
            bits(&integrate(start, &field, 5400., None, 60).unwrap())
        })
        .collect();
    assert_eq!(runs.len(), 1);
    // A plain sum in list order would not have this property here.
    let plain: std::collections::BTreeSet<_> = orders
        .iter()
        .map(|o| {
            let sum = o
                .iter()
                .fold(Vec3::zeros(), |a, &i| a + all[i].acceleration(0., &start));
            [sum.x, sum.y, sum.z].map(f64::to_bits)
        })
        .collect();
    assert!(plain.len() > 1);
}

#[test]
fn the_two_body_path_is_unchanged() {
    let start = craft(Vec3::new(7e6, 1e5, 3e5), Vec3::new(200., 5000., 5600.));
    let alone = integrate(start, &PointMass(MU), 5400., None, 60).unwrap();
    let listed = integrate(start, &Fields(vec![&PointMass(MU)]), 5400., None, 60).unwrap();
    assert_eq!(bits(&alone), bits(&listed));
    let still = Fields(vec![]).acceleration(0., &start);
    assert_eq!(still, Vec3::zeros());
}

#[test]
fn bad_parameters_are_refused() {
    let sun = Fixed(Vec3::x() * AU);
    let z = Vec3::z();
    for bad in [0., -1., f64::NAN, f64::INFINITY] {
        assert!(Oblate::new(bad, R, J2, z).is_err());
        assert!(Oblate::new(MU, bad, J2, z).is_err());
        assert!(ThirdBody::new(bad, sun).is_err());
        assert!(Sunlight::new(bad, &sun, 1., 1.).is_err());
        assert!(Sunlight::new(SUN_W, &sun, bad, 1.).is_err());
        assert!(Shadow::new(&sun, bad, &sun, 1.).is_err());
        assert!(Shadow::new(&sun, 1., &sun, bad).is_err());
    }
    for j2 in [1., f64::NAN] {
        assert!(Oblate::new(MU, R, j2, z).is_err());
    }
    assert!(Oblate::new(MU, R, J2, Vec3::zeros()).is_err());
    for k in [0.99, 2.01, f64::NAN] {
        assert!(Sunlight::new(SUN_W, &sun, 1., k).is_err());
    }
    assert!(Circle::new(Vec3::zeros(), z, 1.).is_err());
    assert!(Circle::new(Vec3::x(), Vec3::zeros(), 1.).is_err());
    assert!(Circle::new(Vec3::x(), Vec3::new(0.1, 0., 1.), 1.).is_err());
    assert!(Circle::new(Vec3::x(), z, f64::NAN).is_err());

    // A shadow without a meaning stops the integration instead of guessing.
    let inside = Fixed(Vec3::x() * (R + 1e8));
    let earth = Fixed(Vec3::zeros());
    let broken = Sunlight::new(SUN_W, &inside, 1., 1.)
        .unwrap()
        .shaded_by(Shadow::new(&inside, 6.957e8, &earth, R).unwrap());
    let start = craft(Vec3::new(7e6, 0., 0.), Vec3::new(0., 7500., 0.));
    let field = Fields(vec![&PointMass(MU), &broken]);
    assert!(integrate(start, &field, 60., None, 60).is_err());
    assert!(broken.irradiance_w_m2(0., start.r_m).is_err());
}

fn load() -> Value {
    serde_json::from_str(include_str!("perturbations.json")).unwrap()
}
fn num(v: &Value) -> f64 {
    v.as_f64().unwrap()
}
fn vec3(v: &Value) -> Vec3 {
    Vec3::from_fn(|k, _| num(&v[k]))
}
fn circle(v: &Value) -> Circle {
    Circle::new(
        vec3(&v["start_m"]),
        vec3(&v["normal"]),
        num(&v["rate_rad_s"]),
    )
    .unwrap()
}

/// Integrate to `stop`, ending a step at every contact. The sun's push has a kink there.
fn split(start: Body, field: &dyn Field, shadow: &Shadow, stop: f64) -> (Body, usize) {
    const LEG_S: f64 = 600.;
    let (mut s, mut contacts, mut t) = (start, 0, 0.);
    while t < stop {
        let leg = LEG_S.min(stop - t);
        let (from, at) = (s, t);
        let run = |s: Body, t0: f64, t1: f64| {
            let shifted = |t: f64, b: &Body| field.acceleration(t0 + t, b);
            integrate(s, &shifted, t1 - t0, None, 60).unwrap()
        };
        let path = |t: f64| run(from, at, t).r_m;
        let search = Search {
            speed_m_s: 1.2 * from.v_m_s.norm(),
            resolution_s: 1.,
            samples: 10_000,
        };
        for c in shadow.crossings(&path, at, at + leg, search).unwrap() {
            s = run(s, t, c.t_s);
            t = c.t_s;
            contacts += 1;
        }
        s = run(s, t, at + leg);
        t = at + leg;
    }
    (s, contacts)
}

#[test]
fn matches_the_scipy_reference() {
    let d = load();
    let (body, sun, moon, c) = (&d["body"], &d["sun"], &d["moon"], &d["craft"]);
    let (mu, radius) = (num(&body["mu_m3_s2"]), num(&body["radius_m"]));
    let sun_radius = num(&sun["radius_m"]);
    let sun_at = circle(&sun["path"]);
    let moon_at = circle(&moon["path"]);
    let earth = Fixed(Vec3::zeros());
    let shadow = Shadow::new(&sun_at, sun_radius, &earth, radius).unwrap();
    let point = PointMass(mu);
    let oblate = Oblate::new(mu, radius, num(&body["j2"]), vec3(&body["pole"])).unwrap();
    let solar = ThirdBody::new(num(&sun["mu_m3_s2"]), sun_at).unwrap();
    let lunar = ThirdBody::new(num(&moon["mu_m3_s2"]), moon_at).unwrap();
    let light = Sunlight::new(
        num(&sun["luminosity_w"]),
        &sun_at,
        num(&c["area_m2"]),
        num(&c["coefficient"]),
    )
    .unwrap()
    .shaded_by(shadow);

    let orbits = d["orbits"].as_array().unwrap();
    assert_eq!(orbits.len(), 8);
    for o in orbits {
        let mut fields: Vec<&dyn Field> = vec![&point];
        for f in o["forces"].as_array().unwrap() {
            match f.as_str().unwrap() {
                "j2" => fields.push(&oblate),
                "third" => fields.extend([&solar as &dyn Field, &lunar]),
                "light" => fields.push(&light),
                _ => unreachable!(),
            }
        }
        let start = Body {
            r_m: vec3(&o["r_m"]),
            v_m_s: vec3(&o["v_m_s"]),
            mass_kg: num(&c["mass_kg"]),
        };
        let stop = num(&o["stop_s"]);
        let field = Fields(fields);
        let whole = integrate(start, &field, stop, None, 60).unwrap();
        let lit = o["forces"].as_array().unwrap().iter().any(|f| f == "light");
        let (end, contacts) = if lit {
            split(start, &field, &shadow, stop)
        } else {
            (whole, 0)
        };
        let dr = (end.r_m - vec3(&o["end_m"])).norm();
        let dv = (end.v_m_s - vec3(&o["end_m_s"])).norm();
        let (r, _) = coast(mu, start.r_m.into(), start.v_m_s.into(), stop).unwrap();
        let effect = (end.r_m - Vec3::from(r)).norm();
        let unsplit = (whole.r_m - end.r_m).norm();
        println!(
            "{} {stop} s: {dr:.2e} m, {dv:.2e} m/s, effect {effect:.3e} m, \
             {contacts} contacts, unsplit {unsplit:.2e} m",
            o["forces"]
        );
        assert!(dr < 2e-4 && dv < 2e-7 && effect > 100. * dr);
    }

    let mut worst = 0_f64;
    for v in d["discs"].as_array().unwrap() {
        let sun = Fixed(vec3(&v["sun_m"]));
        let shadow =
            Shadow::new(&sun, num(&v["sun_radius_m"]), &earth, num(&v["radius_m"])).unwrap();
        let got = shadow.light(0., vec3(&v["r_m"])).unwrap().fraction;
        worst = worst.max((got - num(&v["fraction"])).abs());
    }
    println!("visible share: {worst:.2e}");
    assert!(worst < 1e-11);

    let k = &d["contacts"];
    let (r, v) = (vec3(&k["r_m"]), vec3(&k["v_m_s"]));
    let path = |t: f64| Vec3::from(coast(mu, r.into(), v.into(), t).unwrap().0);
    let search = Search {
        speed_m_s: 1.01 * v.norm(),
        resolution_s: 1.,
        samples: 100_000,
    };
    let found = shadow
        .crossings(&path, 0., num(&k["stop_s"]), search)
        .unwrap();
    let edges = k["edges"].as_array().unwrap();
    assert_eq!(found.len(), edges.len());
    assert!(found.len() >= 12);
    let mut worst = 0_f64;
    for (f, e) in found.iter().zip(edges) {
        worst = worst.max((f.t_s - num(&e["t_s"])).abs());
        let into = e["into"].as_bool().unwrap();
        let outer = if e["edge"] == "umbra" {
            Phase::Umbra
        } else {
            Phase::Sunlit
        };
        let deep = e["edge"] == "umbra";
        let pair = (f.from, f.to);
        let want = if into == deep {
            (Phase::Penumbra, outer)
        } else {
            (outer, Phase::Penumbra)
        };
        assert_eq!(pair, want);
    }
    println!("contacts: {} within {worst:.2e} s", found.len());
    assert!(worst < 1e-6);
    assert!(moon_at.position_m(0.).norm() > 3e8);
}
