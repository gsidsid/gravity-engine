use gravity_environment::{
    column::{Column, Layer},
    planet::terra,
};
use gravity_spatial::Vec3;
fn main() {
    let layer = |height_m, density_kg_m3| Layer {
        height_m,
        density_kg_m3,
        temperature_k: 288.,
        sound_m_s: 340.,
        wind_m_s: Vec3::zeros(),
    };
    let p = {
        let mut x = terra(
            2026,
            Column {
                layers: vec![layer(0., 1.22), layer(120_000., 0.)],
            },
        )
        .unwrap();
        if let Some(r) = std::env::args().nth(1) {
            x.radius_m = r.parse().unwrap();
        }
        x.build()
    }
    .unwrap();
    let d = p.definition();
    for (n, la, lo) in [
        ("sand", -23.188f64, 52.9814f64),
        ("meadow", 42.2281, -139.4487),
        ("snow", -52.186, 39.852),
        ("tropic", -4.342, -137.086),
        ("pan", 25.8649, -104.7515),
        ("north", 66., 30.),
    ] {
        let (la, lo) = (la.to_radians(), lo.to_radians());
        let up = Vec3::new(la.cos() * lo.cos(), la.cos() * lo.sin(), la.sin());
        let h = p.surface(up).unwrap().height_m.max(12.) + 12.;
        for k in 0..1000 {
            let t = k * 10_800_000_000i64;
            let (s, c) = (t as f64 * 1e-6 * d.spin_rad_s).sin_cos();
            let q = Vec3::new(c * up.x - s * up.y, s * up.x + c * up.y, up.z) * (d.radius_m + h);
            let w = p.observe(q, t).unwrap().1;
            println!(
                "{}",
                serde_json::json!({"n": n, "day": t as f64 / 86.4e9, "w": w, "g": p.ground_weather(q, t, 400.).ok()})
            );
        }
    }
}
