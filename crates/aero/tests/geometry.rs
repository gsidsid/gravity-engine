use gravity_aero::{Scenario, terrain::Geometry};
use gravity_spatial::{Vec3, rotation};
use std::{collections::BTreeMap, process::Command};

#[test]
fn geometry_export_is_exact_shared_lattice_with_stable_frames() {
    let mut sc: Scenario =
        serde_json::from_str(include_str!("../../../examples/surface/landing.json")).unwrap();
    let raw = include_bytes!("../../../examples/surface/landing-terrain-v1.json");
    let geometry: Geometry = serde_json::from_slice(raw).unwrap();
    assert_eq!(geometry, sc.model.terrain_geometry().unwrap());
    assert_eq!(geometry.vertices_m.len(), 33 * 33);
    assert_eq!(geometry.tiles.len(), 4);
    assert_eq!(geometry.boundary.len(), 4 * 32);
    let mut edges = BTreeMap::new();
    let frame = rotation(geometry.orientation_xyzw).unwrap();
    for tile in &geometry.tiles {
        assert_eq!(tile.triangles.len(), 512);
        for &[a, b, c] in &tile.triangles {
            let [x, y, z] = [a, b, c].map(|k| geometry.vertices_m[k as usize]);
            assert_eq!((y - x).cross(&(z - x)), Vec3::x());
            for k in [x, y, z] {
                assert_eq!((geometry.origin_m + frame * k).x, 100002.);
                for (d, t) in tile.tile_xy.into_iter().enumerate() {
                    assert!((0.0..=16.).contains(&(k[d + 1] - f64::from(t) * 16.)));
                }
            }
            for mut edge in [[a, b], [b, c], [c, a]] {
                edge.sort();
                *edges.entry(edge).or_insert(0) += 1;
            }
        }
    }
    for mut edge in geometry.boundary.clone() {
        edge.sort();
        assert_eq!(edges.remove(&edge), Some(1));
    }
    assert!(edges.values().all(|n| *n == 2));
    sc.model.planet.terrain.as_mut().unwrap().tiles.reverse();
    sc.model.craft.members.clear();
    assert_eq!(sc.model.terrain_geometry().unwrap(), geometry);
    let exe = env!("CARGO_BIN_EXE_gravity-surface");
    let result = Command::new(exe)
        .args(["--terrain", "../../examples/surface/landing.json"])
        .output()
        .unwrap();
    assert!(result.status.success());
    assert_eq!(result.stdout, raw);
    let absent = Command::new(exe)
        .args(["--terrain", "../../examples/surface/entry.json"])
        .output()
        .unwrap();
    assert!(!absent.status.success());
    assert!(absent.stdout.is_empty());
}

#[test]
fn rotated_patch_preserves_local_units_and_rejects_uncertain_seams() {
    let mut sc: Scenario =
        serde_json::from_str(include_str!("../../../examples/surface/landing.json")).unwrap();
    let unit = 0.5_f64.sqrt();
    let patch = sc.model.planet.terrain.as_mut().unwrap();
    patch.orientation_xyzw = [0., 0., unit, unit];
    let rotated = sc.model.terrain_geometry().unwrap();
    assert!((rotated.origin_m - Vec3::y() * 100000.).norm() < 1e-8);
    let q = rotation(rotated.orientation_xyzw).unwrap();
    assert!((q * Vec3::x() - Vec3::y()).norm() < 1e-12);
    let patch = sc.model.planet.terrain.as_mut().unwrap();
    patch.tiles[0].heights_mm = gravity_aero::terrain::Elevation::Flat(2001);
    assert!(sc.model.terrain_geometry().is_err());
}
