//! A server builds a world from its own numbers and a client from the text it
//! was sent. Both must stand on the same ground, to the last bit.
use gravity_environment::{
    column::{Column, Layer},
    planet::{Climate, Definition, Grade, VERSION},
};
use gravity_spatial::Vec3;

/// Numbers with every digit in use, as calculated ones have.
struct Digits(u64);

impl Digits {
    fn next(&mut self, low: f64, high: f64) -> f64 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        low + (high - low) * ((self.0 >> 11) as f64 / (1u64 << 53) as f64)
    }
}

fn world(seed: u32) -> Definition {
    let mut d = Digits(u64::from(seed));
    let radius_m = d.next(1e6, 9e6);
    let direction = {
        let v = Vec3::new(d.next(-1., 1.), d.next(-1., 1.), d.next(0.1, 1.)).normalize();
        [v.x, v.y, v.z]
    };
    let mut knot = |height_m, density_kg_m3| Layer {
        height_m,
        density_kg_m3,
        temperature_k: d.next(200., 320.),
        sound_m_s: d.next(250., 350.),
        wind_m_s: Vec3::zeros(),
    };
    let layers = vec![
        knot(0., 1.2),
        knot(61_234.567_891_234_5, 0.001),
        knot(1e5, 0.),
    ];
    Definition {
        version: VERSION,
        seed,
        radius_m,
        spin_rad_s: d.next(1e-5, 1e-4),
        relief_m: d.next(1500., 6000.),
        range_m: d.next(10_000., 40_000.),
        sea_fraction: d.next(0., 0.6),
        climate: Climate {
            seed: seed + 1,
            equator_k: d.next(290., 310.),
            pole_k: d.next(220., 260.),
            lapse_k_per_km: d.next(4., 8.),
            humidity: d.next(0.2, 0.9),
            wind_east_m_s: d.next(-15., 15.),
            wind_north_m_s: d.next(-15., 15.),
            gust_m_s: d.next(1., 5.),
            cell_m: d.next(3000., 8000.),
            mixing_height_m: d.next(5000., 12_000.),
        },
        air: Column { layers },
        landform: None,
        roads: None,
        grades: vec![Grade {
            id: 1,
            priority: 0,
            direction,
            yaw_rad: d.next(-3., 3.),
            half_extent_m: [d.next(20., 90.), d.next(20., 90.)],
            shoulder_m: d.next(20., 90.),
            elevation_m: d.next(0., 900.),
        }],
        weather: None,
        medium: None,
        globe: None,
        places: vec![],
        seasons: None,
        veil: None,
        facing: None,
    }
}

#[test]
fn a_world_read_back_from_text_has_the_same_ground() {
    for seed in 1..=40 {
        let ours = world(seed);
        let text = serde_json::to_string(&ours).unwrap();
        let theirs: Definition = serde_json::from_str(&text).unwrap();
        assert_eq!(
            serde_json::to_string(&theirs).unwrap(),
            text,
            "world {seed}"
        );
        let site = Vec3::from(ours.grades[0].direction);
        let (ours, theirs) = (ours.build().unwrap(), theirs.build().unwrap());
        let mut d = Digits(7);
        for i in 0..50 {
            // Every other place is at the edge of the levelled site.
            let near = Vec3::new(d.next(-1., 1.), d.next(-1., 1.), d.next(-1., 1.));
            let up = if i % 2 == 0 { near } else { site + near * 3e-5 }.normalize();
            let (a, b) = (ours.surface(up).unwrap(), theirs.surface(up).unwrap());
            assert_eq!(
                a.height_m.to_bits(),
                b.height_m.to_bits(),
                "world {seed} at {up:?}"
            );
            assert_eq!(a, b, "world {seed} at {up:?}");
        }
    }
}
