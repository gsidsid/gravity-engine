//! Worlds that version 0.1.0 stored. Their definitions have no landform, and
//! their ground must keep every bit: under a parked ship, on a graded site and
//! on the way back to disk. The digests of the ground are those of 0.1.0. What
//! covers it is worked out anew from its climate, so that may change on purpose
//! and has a digest of its own. It is here and not in gravity-environment because it
//! reads the stored text, and that package has no JSON reader.
#![cfg(all(feature = "trajectory", feature = "surface"))]
use gravity_environment::planet::{Definition, Patch, Planet};
use gravity_spatial::Vec3;

const RADIUS: f64 = 6_371_000.;

/// Kind, seed, relief, range, sea, equator, pole,
/// lapse, humidity, and the digests: the ground that 0.1.0 made of it, which
/// must never change, and what covers it today.
type Row = (&'static str, u32, [f64; 7], (u64, u64));
const WORLDS: [Row; 7] = [
    (
        "alpine",
        7,
        [2880., 7100., 0.23, 286., 244., 10.3, 0.6],
        (7_983_701_591_358_021_716, 63_550_717_904_121_495),
    ),
    (
        "dune",
        77,
        [1330., 5100., 0.23, 311., 263., 6.1, 0.12],
        (3_816_425_361_661_261_616, 14_254_491_187_706_794_046),
    ),
    (
        "ice",
        50,
        [2260., 8200., 0.23, 268., 213., 6.1, 0.82],
        (10_846_860_245_468_673_131, 17_971_361_499_943_638_605),
    ),
    (
        "meadow",
        26,
        [1230., 5800., 0.23, 294., 253., 6.1, 0.52],
        (423_097_877_013_486_424, 15_672_994_464_271_997_738),
    ),
    (
        "marsh",
        38,
        [1350., 7750., 0.23, 297., 256., 6.1, 0.91],
        (9_464_559_629_884_256_001, 10_510_485_355_090_619_390),
    ),
    (
        "badlands",
        39,
        [2050., 4700., 0.23, 305., 222., 6.1, 0.325],
        (5_938_680_801_788_473_495, 1_597_513_391_391_663_779),
    ),
    // Dry, and with a seed that uses every bit.
    (
        "moon",
        4_000_000_000,
        [9000., 40_000., 0., 250., 100., 0., 0.],
        (1_243_738_274_646_352_599, 13_871_425_874_416_559_701),
    ),
];

fn stored(kind: &str, seed: u32, v: [f64; 7]) -> String {
    let [relief, range, sea, equator, pole, lapse, humidity] = v;
    let (radius, layers) = if kind == "moon" {
        (1_737_400., String::new())
    } else {
        let knot = |h: f64, density: f64| {
            format!(
                r#"{{"height_m":{h:?},"density_kg_m3":{density:?},"temperature_k":285.0,"sound_m_s":340.0,"wind_m_s":[0.0,0.0,0.0]}}"#
            )
        };
        (
            RADIUS,
            [knot(0., 1.2), knot(60_000., 0.001), knot(100_000., 0.)].join(","),
        )
    };
    let grade = |id: u32, priority: i16, to: [f64; 2], half: [f64; 2], shoulder: f64, h: f64| {
        let [x, y, z]: [f64; 3] = Vec3::new(1., to[0], to[1]).normalize().into();
        format!(
            r#"{{"id":{id},"priority":{priority},"direction":[{x:?},{y:?},{z:?}],"yaw_rad":0.0,"half_extent_m":[{:?},{:?}],"shoulder_m":{shoulder:?},"elevation_m":{h:?}}}"#,
            half[0], half[1]
        )
    };
    let grades = [
        grade(1, 0, [0., 0.], [1615., 1305.], 1850., 180.),
        grade(2, 1, [0.0005, -0.0004], [310., 250.], 253., 412.),
    ]
    .join(",");
    format!(
        r#"{{"version":1,"seed":{seed},"radius_m":{radius:?},"spin_rad_s":0.00007292115,"relief_m":{relief:?},"range_m":{range:?},"sea_fraction":{sea:?},"climate":{{"seed":272,"equator_k":{equator:?},"pole_k":{pole:?},"lapse_k_per_km":{lapse:?},"humidity":{humidity:?},"wind_east_m_s":6.0,"wind_north_m_s":3.0,"gust_m_s":5.3,"cell_m":4500.0,"mixing_height_m":11500.0}},"air":{{"layers":[{layers}]}},"grades":[{grades}]}}"#
    )
}

struct Digest(u64);
impl Digest {
    fn add(&mut self, v: f64) {
        self.0 = (self.0 ^ v.to_bits()).wrapping_mul(0x0100_0000_01b3);
    }
}

/// The contact mesh of a landing site in 0.1.0: fine near the pad, wide at the rim.
fn site(planet: &Planet) -> Patch {
    let axis: Vec<_> = (-72..=72)
        .map(|i| {
            let v = f64::from(i) / 72.;
            v * (1550. + 19_000. * v * v * v * v)
        })
        .collect();
    planet.patch(Vec3::x(), &axis).unwrap()
}

/// The ground that things stand on, and apart from it what covers it.
fn digest(planet: &Planet) -> (u64, u64) {
    let mut all = Digest(0xcbf2_9ce4_8422_2325);
    let mut cover = Digest(all.0);
    let patch = site(planet);
    let relief = patch.relief(0.25, 0.94).unwrap();
    for i in 0..1500 {
        let t = f64::from(i);
        // Around the site, under a ship that has landed there.
        let (x, z) = ((t * 613.7) % 24_000. - 12_000., (t * 281.9) % 9000. - 4500.);
        let hit = relief.contact(patch.direction(x, z).unwrap()).unwrap();
        for v in [hit.height_m, hit.normal.x, hit.normal.y, hit.normal.z] {
            all.add(v);
        }
        all.add(hit.site.map_or(0., f64::from));
        // Anywhere on the planet.
        let n = Vec3::new(
            (t * 0.91) % 2. - 1.,
            (t * 0.37) % 2. - 0.9,
            (t * 0.73) % 2. - 1.1,
        );
        let s = planet.surface(n.normalize()).unwrap();
        for v in [s.height_m, s.temperature_k, s.moisture, s.rock] {
            all.add(v);
        }
        s.cover.layers().into_iter().for_each(|v| cover.add(v));
        cover.add(f64::from(s.biome as u8));
    }
    (all.0, cover.0)
}

#[test]
fn a_world_stored_by_the_first_version_keeps_every_bit_of_its_ground() {
    let mut found = vec![];
    for (kind, seed, shape, recorded) in WORLDS {
        let text = stored(kind, seed, shape);
        let definition: Definition = serde_json::from_str(&text).unwrap();
        // Storing it again must not date it to a newer generator. It names
        // the newer fields, because a flight cut has room for each, but
        // leaves them empty.
        let mut again = serde_json::to_string(&definition).unwrap();
        for name in [
            "landform", "roads", "weather", "medium", "globe", "seasons", "veil", "facing",
        ] {
            again = again.replace(&format!(",\"{name}\":null"), "");
        }
        let again = again.replace(",\"places\":[]", "");
        assert_eq!(again, text, "{kind}");
        let planet = definition.build().unwrap();
        // A ship on either site still stands at its height.
        let patch = site(&planet);
        let pad = patch.contact(Vec3::x()).unwrap();
        assert!([Some(1), Some(2)].contains(&pad.site), "{kind}");
        found.push((kind, digest(&planet), recorded));
    }
    let moved: Vec<_> = found
        .iter()
        .filter(|(_, now, old)| now.0 != old.0)
        .collect();
    assert!(moved.is_empty(), "the ground moved: {moved:?}");
    let grown: Vec<_> = found
        .iter()
        .filter(|(_, now, old)| now.1 != old.1)
        .collect();
    assert!(grown.is_empty(), "the cover changed: {grown:?}");
}
