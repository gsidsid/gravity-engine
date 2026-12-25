use gravity_dynamics::{
    Body,
    encounters::{Path, Track},
};
use gravity_spatial::Vec3;
pub const QUIET: usize = 2000;
pub const MOVERS: usize = 200;
pub fn population(index: usize, dense: bool) -> Vec<Track> {
    let mut tracks = Vec::with_capacity(QUIET + MOVERS);
    let mu: f64 = 3.986004418e14;
    for i in 0..QUIET {
        let radius: f64 = 7e6;
        let speed = (mu / radius).sqrt();
        let phase = if dense {
            0.
        } else {
            i as f64 * std::f64::consts::TAU / QUIET as f64
        };
        let angle = phase + index as f64 / 60. * speed / radius;
        let (s, c) = angle.sin_cos();
        let start = Body {
            mass_kg: 1000.,
            r_m: Vec3::new(c, s, 0.) * radius,
            v_m_s: Vec3::new(-s, c, 0.) * speed,
        };
        tracks.push(Track {
            id: i as u64,
            revision: index as u64,
            start,
            path: Path::Conic { mu, rate: 1. },
            extent_m: 2.,
            error_m: 0.001,
        });
    }
    for i in 0..MOVERS {
        let reference = tracks[i * QUIET / MOVERS].start;
        let offset = if dense {
            Vec3::zeros()
        } else {
            -Vec3::z() * 100.
        };
        let start = Body {
            r_m: reference.r_m + offset,
            v_m_s: reference.v_m_s + Vec3::z() * 200.,
            mass_kg: 0.5,
        };
        tracks.push(Track {
            id: (QUIET + i) as u64,
            revision: index as u64,
            start,
            path: Path::Line,
            extent_m: 0.1,
            error_m: 0.001,
        });
    }
    tracks
}
