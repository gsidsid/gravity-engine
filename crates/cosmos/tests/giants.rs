//! The clouds of planets without ground follow from warmth, spin and weight.
use gravity_cosmos::factory::{Made, Settings, Wish};
use gravity_environment::giant::Giant;

fn sol() -> Made {
    Settings::read(include_bytes!("../../../examples/systems/sol.json"))
        .and_then(|s| s.make())
        .unwrap()
}

fn clouds(made: &Made, name: &str) -> Giant {
    let body = made.bodies.iter().find(|b| b.name == name).unwrap();
    made.giant(body).unwrap()
}

/// Mean colour over the whole planet.
fn mean(giant: &Giant) -> [f64; 3] {
    let mut sum = [0.; 3];
    for i in 0..2000 {
        let z = 1. - (f64::from(i) + 0.5) / 1000.;
        let (r, a) = ((1. - z * z).sqrt(), f64::from(i) * 2.399_963);
        let colour = giant.colour([r * a.cos(), r * a.sin(), z]);
        for c in 0..3 {
            sum[c] += colour[c] / 2000.;
        }
    }
    sum
}

#[test]
fn the_giants_of_the_sun_differ_as_the_real_ones_do() {
    let made = sol();
    let [jupiter, saturn, uranus, neptune] =
        ["Jupiter", "Saturn", "Uranus", "Neptune"].map(|n| clouds(&made, n));
    // Quick and calm winds make many bands, fast winds few wide ones.
    assert!((18. ..35.).contains(&jupiter.bands), "{}", jupiter.bands);
    assert!(jupiter.bands > 1.4 * saturn.bands && saturn.bands > 2. * neptune.bands);
    // Haze lies deep over Saturn. Uranus has no heat left to stir its air.
    assert!(saturn.veil > 0.25 && jupiter.veil < 0.1);
    assert!(uranus.contrast < neptune.contrast && uranus.stir < 0.5 * jupiter.stir);
    // The near ones are brown, the far ones blue.
    for near in [&jupiter, &saturn] {
        let [r, _, b] = mean(near);
        assert!(r > 1.2 * b);
    }
    for far in [&uranus, &neptune] {
        let [r, _, b] = mean(far);
        assert!(b > 1.5 * r);
        assert_eq!(far.glow([1., 0., 0.]), [0.; 3]);
    }
}

#[test]
fn every_generated_giant_has_clouds() {
    let (mut done, mut hot, mut blue, mut white) = (0, 0, 0, 0);
    for seed in 0..60 {
        let made = Settings::generate("Test", seed, Wish::default())
            .and_then(|s| s.make())
            .unwrap();
        for body in &made.bodies {
            let giant = made.giant(body);
            if body.kind.has_ground() {
                assert!(giant.is_err());
                continue;
            }
            let giant = giant.unwrap_or_else(|e| panic!("{seed} {}: {e}", body.name));
            let [r, _, b] = mean(&giant);
            done += 1;
            hot += usize::from(giant.day_k > 900.);
            blue += usize::from(b > 1.6 * r);
            white += usize::from(r.min(b) > 0.55);
        }
    }
    println!("{done} giants, {hot} hot, {blue} blue, {white} white");
    assert!(done > 40 && hot > 0 && blue > 2 && white > 2);
}
