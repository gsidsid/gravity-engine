//! Digest of many worlds that have none of the new landforms.
use gravity_environment::{column::{Column, Layer}, planet::*};
use gravity_spatial::Vec3;
fn main() {
    let shapes = [
        "null",
        r#"{"wear":0.15,"erosion":0.85,"gully_m":2400,"strata_m":0}"#,
        r#"{"wear":0.6,"erosion":0.5,"gully_m":2200,"strata_m":120}"#,
        r#"{"wear":0.3,"erosion":0,"gully_m":2200,"strata_m":0,"impacts":{"share":0.7,"largest_m":40000,"smallest_m":30,"simple_m":8000}}"#,
        r#"{"wear":0.2,"erosion":0.7,"gully_m":2200,"strata_m":0,"scarps":{"height_m":700,"spacing_m":9000}}"#,
        r#"{"wear":0.2,"erosion":0.4,"gully_m":1500,"strata_m":60,"impacts":{"share":0.4,"largest_m":20000,"smallest_m":200,"simple_m":3000},"scarps":{"height_m":400,"spacing_m":7000}}"#,
    ];
    let knot = |height_m, density_kg_m3| Layer { height_m, density_kg_m3, temperature_k: 270., sound_m_s: 330., wind_m_s: Vec3::zeros() };
    for (k, text) in shapes.iter().enumerate() {
        for (radius_m, relief_m, range_m) in [(6.371e6, 3100., 7100.), (2.5e5, 6000., 9000.), (3.39e6, 12000., 20000.)] {
            for (sea, airless) in [(0., false), (0.5, false), (0., true)] {
                let p = Definition {
                    version: VERSION, radius_m, spin_rad_s: 0., relief_m, range_m, sea_fraction: sea, seed: 11 + k as u32,
                    climate: Climate { seed: 5, equator_k: 290., pole_k: 250., lapse_k_per_km: 6., humidity: 0.5, wind_east_m_s: 6., wind_north_m_s: 3., gust_m_s: 5., cell_m: 4500., mixing_height_m: 9000. },
                    air: Column { layers: if airless { vec![] } else { vec![knot(0., 1.2), knot(60_000., 0.001), knot(100_000., 0.)] } },
                    grades: vec![], landform: serde_json::from_str(text).unwrap(), weather: None,
                }.build();
                let p = match p { Ok(p) => p, Err(e) => { println!("{k} {radius_m} {sea} {airless} refused {e}"); continue } };
                let mut d = 0xcbf2_9ce4_8422_2325_u64;
                let mut memo = Memo::default();
                for spacing in [8., 200., 3000.] {
                    for i in 0..700 {
                        let (z, a) = (1. - (f64::from(i) + 0.5) / 350., 2.399963 * f64::from(i));
                        let r = (1. - z * z).sqrt();
                        let s = p.view(Vec3::new(r * a.cos(), r * a.sin(), z), spacing, &mut memo).unwrap();
                        for b in format!("{s:?}").bytes() { d = (d ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3); }
                    }
                }
                println!("{k} {radius_m} {sea} {airless} {d}");
            }
        }
    }
}
