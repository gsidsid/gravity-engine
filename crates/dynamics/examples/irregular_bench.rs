//! Cost of one pull and one tick of flight around a mesh, against a point mass.
use gravity_dynamics::{
    Body,
    attractor::{Attractor, Round},
    irregular::{Definition, Irregular, Mesh, Spin},
};
use gravity_spatial::Vec3;
use std::{hint::black_box, time::Instant};

fn main() -> Result<(), String> {
    let mu_m3_s2 = 5000.;
    let half = Vec3::new(3000., 1500., 1200.);
    let round = Round {
        mu_m3_s2,
        radius_m: 1750.,
        omega_rad_s: Vec3::zeros(),
    };
    println!("triangles  radii  pull us  tick us");
    for level in 0..=4 {
        let begun = Instant::now();
        let asteroid = Irregular::new(Definition {
            mu_m3_s2,
            mesh: Mesh::star(level, |u| 1. / u.component_div(&half).norm())?,
            spin: Spin {
                epoch_us: 0,
                attitude_xyzw: [0., 0., 0., 1.],
                spin_rad_s: Vec3::z() * 1e-4,
                precession_rad_s: Vec3::zeros(),
            },
        })?;
        let ready_ms = begun.elapsed().as_secs_f64() * 1e3;
        for radii in [1.1, 2.1, 3., 10.] {
            let (pull, tick) = cost(&asteroid, radii * asteroid.outer_radius_m())?;
            let count = asteroid.shape().triangles().len();
            println!("{count:9}  {radii:5.1}  {pull:7.3}  {tick:7.3}");
        }
        println!("           ready in {ready_ms:.1} ms");
    }
    let (pull, tick) = cost(&round, 6000.)?;
    println!("    round         {pull:7.3}  {tick:7.3}");
    Ok(())
}

fn cost(primary: &dyn Attractor, r: f64) -> Result<(f64, f64), String> {
    let mut body = Body {
        r_m: Vec3::new(0.6, 0.64, 0.48) * r,
        v_m_s: Vec3::new(0.8, -0.6, 0.) * (primary.mu_m3_s2() / r).sqrt(),
        mass_kg: 1.,
    };
    let count = 2000;
    let begun = Instant::now();
    for k in 0..count {
        black_box(primary.pull(k, 0., black_box(body.r_m)));
    }
    let pull = begun.elapsed().as_secs_f64() * 1e6 / count as f64;
    let begun = Instant::now();
    for k in 0..count {
        body = primary.coast(k * 16_667, body, 0.016667)?;
    }
    black_box(body);
    Ok((pull, begun.elapsed().as_secs_f64() * 1e6 / count as f64))
}
