//! A normal at a tile edge needs one neighbour beyond the drawn mesh.
use gravity_environment::{
    column::{Column, Layer},
    planet::terra,
};
use gravity_spatial::Vec3;

#[test]
fn close_tile_and_its_normal_ring_match_a_larger_contact_survey() {
    let layer = |height_m, density_kg_m3| Layer {
        height_m,
        density_kg_m3,
        temperature_k: 288.,
        sound_m_s: 340.,
        wind_m_s: Vec3::zeros(),
    };
    let air = Column {
        layers: vec![layer(0., 1.22), layer(120_000., 0.)],
    };
    let planet = terra(2026, air).unwrap().build().unwrap();
    let (a, b) = (0.6014_f64.to_radians(), (-169.5607_f64).to_radians());
    let up = Vec3::new(a.cos() * b.cos(), a.cos() * b.sin(), a.sin());
    let drawn = planet.lattice(up, 8., 2568).unwrap();
    let contact = planet.lattice(up, 8., 2568).unwrap();
    let fast = drawn.relief(0.25, 0.7).unwrap();
    let reference = contact.relief(0.25, 0.7).unwrap();
    let mut replay = Vec::new();
    for (x, z, step) in [
        (-3, -14, 4),
        (-6, -28, 2),
        (-5, -28, 2),
        (0, 0, 2),
        (1, 0, 4),
    ] {
        let centre = [x, z].map(|n| f64::from((64 * n + 32) * step));
        let offsets: Vec<_> = (-33..=33).map(|i| i * step * 4).collect();
        let tile = fast.window_at(centre, &offsets).unwrap();
        // Include another cell on each side so the reference uses the
        // ordinary contact path. Compare all 67² samples, corners included.
        let mut wider = offsets.clone();
        wider.insert(0, offsets[0] - 32);
        wider.push(offsets[66] + 32);
        let survey = reference.window_at(centre, &wider).unwrap();
        for j in 0..67 {
            let start = (j + 1) * 69 + 1;
            assert_eq!(
                tile.samples[j * 67..(j + 1) * 67],
                survey.samples[start..start + 67]
            );
        }
        replay.push((centre, offsets, tile.samples));
    }
    for (centre, offsets, expected) in replay.into_iter().rev() {
        assert_eq!(fast.window_at(centre, &offsets).unwrap().samples, expected);
    }
    assert!(fast.window([20_544., 0.], 4).is_err());
}
