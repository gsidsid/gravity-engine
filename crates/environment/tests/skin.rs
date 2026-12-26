use gravity_environment::skin::{Flow, Frost, Patch, share};
use gravity_spatial::Vec3;

fn nose(radius_m: f64) -> Patch {
    Patch {
        offset_m: Vec3::x() * 5.,
        normal: Vec3::x(),
        area_m2: 2.,
        radius_m,
        rating_pa: 50_000.,
    }
}
fn flow(speed: f64, density_kg_m3: f64, temperature_k: f64) -> Flow {
    Flow {
        velocity_m_s: Vec3::x() * speed,
        density_kg_m3,
        temperature_k,
        mach: speed / (1.4 * 287. * temperature_k).sqrt(),
        up: Vec3::y(),
        water_kg_m3: 0.,
        snow_kg_m3: 0.,
        humidity: 0.,
        sun_w_m2: Vec3::zeros(),
        ..Flow::default()
    }
}
fn run(from: Frost, p: &Patch, f: &Flow, skin_k: f64, seconds: usize) -> (Frost, f64) {
    let (mut frost, mut joules) = (from, 0.);
    for _ in 0..seconds {
        let (next, w) = frost.advance(p, f, Vec3::zeros(), skin_k, 1.).unwrap();
        (frost, joules) = (next, joules + w);
    }
    (frost, joules)
}

#[test]
fn heat_agrees_with_the_entry_law_and_with_slow_flight() {
    // 7.5 km/s at 70 km: Sutton and Graves for a 0.5 m nose.
    let f = flow(7500., 8.28e-5, 220.);
    let expected = 1.7415e-4 * (8.28e-5_f64 / 0.5).sqrt() * 7500_f64.powi(3);
    let q = |p: &Patch, skin| p.load(&f, Vec3::zeros()).unwrap().heat_w(skin) / p.area_m2;
    // The recovery factor of 0.9 and the warm skin take a little off.
    assert!((q(&nose(0.5), 300.) / expected - 0.9).abs() < 0.01);
    assert!((f.stagnation_w_m2() / 0.5_f64.sqrt() / expected - 1.).abs() < 1e-9);
    // Four times the radius has half the heat.
    assert!((q(&nose(2.), 300.) / q(&nose(0.5), 300.) - 0.5).abs() < 1e-9);

    // Slow flight cools a hot skin and Mach 2.5 warms a cold one.
    let slow = nose(0.5)
        .load(&flow(100., 1.2, 288.), Vec3::zeros())
        .unwrap();
    assert!(slow.heat_w(330.) < 0. && (slow.recovery_k - 292.5).abs() < 0.1);
    let fast = nose(0.5)
        .load(&flow(750., 0.2, 217.), Vec3::zeros())
        .unwrap();
    assert!(fast.heat_w(330.) > 0. && fast.recovery_k > 450.);
}

#[test]
fn heat_and_pressure_sit_on_the_windward_side() {
    let mut last = 0.;
    for i in 0..=100 {
        let s = share(-1. + 0.02 * i as f64);
        assert!(s > last && s <= 1.);
        last = s;
    }
    let f = flow(2000., 0.01, 230.);
    let at = |normal| {
        let p = Patch {
            normal,
            ..nose(0.5)
        };
        p.load(&f, Vec3::zeros()).unwrap()
    };
    let (front, side, back) = (at(Vec3::x()), at(Vec3::y()), at(-Vec3::x()));
    assert!(front.film_w_k > 15. * side.film_w_k && side.film_w_k > 3. * back.film_w_k);
    assert_eq!((side.pressure_pa, back.pressure_pa), (0., 0.));
    assert!((front.pressure_pa / (0.5 * 0.01 * 4e6) - 1.84).abs() < 0.01);
    assert!((front.force_n + Vec3::x() * front.pressure_pa * 2.).norm() < 1e-6);
    // Spin adds to the speed of a part far from the centre.
    let tip = Patch {
        offset_m: Vec3::z() * 10.,
        ..nose(0.5)
    };
    let spun = tip.load(&f, Vec3::y() * 5.).unwrap();
    assert!(spun.pressure_pa > front.pressure_pa * 1.04);
    assert!(
        nose(0.5)
            .load(&flow(2000., 0., 230.), Vec3::zeros())
            .is_none()
    );
}

#[test]
fn tile_temperature_balances_and_glows_only_when_fast() {
    let p = nose(0.5);
    let t = |f: &Flow, normal| {
        let p = Patch { normal, ..p };
        p.surface_k(p.load(f, Vec3::zeros()).as_ref(), 295., 5.)
    };
    let entry = flow(7500., 8.28e-5, 220.);
    let (front, back) = (t(&entry, Vec3::x()), t(&entry, -Vec3::x()));
    assert!((1500. ..2100.).contains(&front), "{front}");
    assert!(back < 900. && back > 300., "{back}");
    // Mach 2.5 is hot to touch and does not glow.
    let jet = t(&flow(750., 0.2, 217.), Vec3::x());
    assert!((350. ..500.).contains(&jet), "{jet}");
    let cold = t(&flow(100., 1., 255.), Vec3::x());
    assert!((250. ..270.).contains(&cold), "{cold}");
}

#[test]
fn ice_and_snow_build_up_where_the_weather_puts_them() {
    let mut cloud = flow(90., 1.1, 262.);
    (cloud.water_kg_m3, cloud.humidity) = (4e-4, 1.);
    let up = Patch {
        normal: Vec3::y(),
        ..nose(0.1)
    };
    let down = Patch {
        normal: -Vec3::y(),
        ..nose(0.1)
    };
    let clean = Frost::default();
    // Ten minutes in a freezing cloud: centimetres on the edge, little behind.
    let (edge, heat) = run(clean, &nose(0.1), &cloud, 262., 600);
    assert!(
        (0.008..0.025).contains(&edge.ice_m) && heat > 0.,
        "{edge:?}"
    );
    let (belly, _) = run(clean, &down, &cloud, 262., 600);
    assert!(belly.ice_m < 0.05 * edge.ice_m);

    // An hour of snow at 3 mm/h on a parked ship is about 3 cm deep on top.
    let mut parked = flow(0., 1.2, 265.);
    (parked.snow_kg_m3, parked.humidity) = (3. / 3600., 0.95);
    let (top, _) = run(clean, &up, &parked, 265., 3600);
    assert!((0.025..0.035).contains(&top.snow_m), "{top:?}");
    assert_eq!(run(clean, &down, &parked, 265., 3600).0.snow_m, 0.);
    // Take-off blows most of it away within a minute.
    let (left, _) = run(top, &up, &flow(80., 1.2, 265.), 265., 60);
    assert!(left.snow_m < 0.01 * top.snow_m);

    // Clear cold humid air leaves a thin white frost on a colder skin.
    let mut night = flow(0., 1.2, 268.);
    night.humidity = 1.;
    let (rime, _) = run(clean, &up, &night, 258., 3600);
    assert!((1e-5..1e-3).contains(&rime.ice_m), "{rime:?}");
    // Dry air takes it off again, without melting.
    night.humidity = 0.1;
    let (gone, heat) = run(rime, &up, &night, 268., 36_000);
    assert!(gone.is_clear() && heat < 0., "{gone:?}");
    // Nothing forms without air and moisture.
    assert!(run(clean, &up, &flow(0., 0., 100.), 100., 60).0.is_clear());
}

#[test]
fn a_warm_skin_melts_ice_and_pays_for_it() {
    let p = nose(0.5);
    let old = Frost {
        ice_m: 0.001,
        ..Frost::default()
    };
    // Damp air at the temperature of the skin neither adds nor takes water.
    let mut still = flow(0., 1.2, 283.);
    still.humidity = 1.;
    let (new, joules) = run(old, &p, &still, 283., 600);
    assert!(new.ice_m == 0. && new.wet > 0.3, "{new:?}");
    // 0.9 kg/m² over 2 m² at 334 kJ/kg.
    assert!((joules / -(1.8 * 334_000.) - 1.).abs() < 0.01, "{joules}");
}

#[test]
fn rain_wets_a_ship_and_conditions_dry_it() {
    let up = Patch {
        normal: Vec3::y(),
        ..nose(0.5)
    };
    let mut rain = flow(3., 1.2, 288.);
    (rain.water_kg_m3, rain.humidity) = (5e-4, 0.95);
    let (soaked, _) = run(Frost::default(), &up, &rain, 288., 300);
    assert!(soaked.wet > 0.4, "{soaked:?}");
    // Seconds until dry in a given flow.
    let dry = |f: &Flow, k: f64| {
        let mut now = soaked;
        (1..20_000)
            .find(|_| {
                now = now.advance(&up, f, Vec3::zeros(), k, 1.).unwrap().0;
                now.wet == 0.
            })
            .unwrap_or(20_000)
    };
    let mut fair = flow(3., 1.2, 288.);
    fair.humidity = 0.6;
    let base = dry(&fair, 288.);
    let arid = dry(
        &Flow {
            humidity: 0.2,
            ..fair
        },
        288.,
    );
    let damp = dry(
        &Flow {
            humidity: 0.9,
            ..fair
        },
        288.,
    );
    let sun = dry(
        &Flow {
            sun_w_m2: Vec3::y() * 800.,
            ..fair
        },
        288.,
    );
    let warm = dry(&fair, 310.);
    let mut fast = flow(120., 1.2, 288.);
    fast.humidity = 0.6;
    let flying = dry(&fast, 288.);
    println!(
        "dry after: fair {base} s, arid {arid}, damp {damp}, sun {sun}, warm skin {warm}, flying {flying}"
    );
    assert!((600..14_400).contains(&base));
    assert!(arid < base && base < damp && sun < base && warm < base);
    assert!(flying < 60);
    // Rain on a freezing skin leaves ice and no film.
    let (iced, _) = run(Frost::default(), &up, &rain, 260., 300);
    assert!(iced.ice_m > 1e-4 && iced.wet < 1e-3, "{iced:?}");
}

#[test]
fn long_and_short_steps_agree_and_bad_input_is_refused() {
    let mut f = flow(60., 1.1, 262.);
    (f.water_kg_m3, f.snow_kg_m3, f.humidity) = (2e-4, 5e-4, 1.);
    let p = nose(0.3);
    let (mut a, mut b) = (Frost::default(), Frost::default());
    for _ in 0..60 {
        a = a.advance(&p, &f, Vec3::zeros(), 262., 1.).unwrap().0;
    }
    for _ in 0..6 {
        b = b.advance(&p, &f, Vec3::zeros(), 262., 10.).unwrap().0;
    }
    assert!((a.ice_m / b.ice_m - 1.).abs() < 1e-9 && (a.snow_m / b.snow_m - 1.).abs() < 1e-9);
    let bad = Frost {
        ice_m: f64::NAN,
        ..Frost::default()
    };
    assert!(bad.advance(&p, &f, Vec3::zeros(), 262., 1.).is_err());
    let mut lost = f;
    lost.velocity_m_s.x = f64::NAN;
    assert!(p.load(&lost, Vec3::zeros()).is_none());
    assert!(p.load(&f, Vec3::repeat(f64::NAN)).is_none());
    assert!(a.advance(&p, &f, Vec3::zeros(), 262., 61.).is_err());
    f.humidity = 2.;
    assert!(a.advance(&p, &f, Vec3::zeros(), 262., 1.).is_err());
}

#[test]
fn the_thickest_build_up_survives_storage_as_f32() {
    let full = Frost {
        ice_m: f64::from(0.05_f32),
        snow_m: f64::from(0.3_f32),
        wet: 1.,
    };
    assert!(full.ice_m > 0.05 && full.snow_m > 0.3);
    let (p, f) = (nose(1.), flow(0., 1.2, 260.));
    for seconds in [0., 1.] {
        let (next, _) = full.advance(&p, &f, Vec3::zeros(), 260., seconds).unwrap();
        assert!(next.ice_m <= 0.05 && next.snow_m <= 0.3, "{seconds}");
    }
    let more = Frost {
        ice_m: 0.0501,
        ..full
    };
    assert!(more.advance(&p, &f, Vec3::zeros(), 260., 1.).is_err());
}
