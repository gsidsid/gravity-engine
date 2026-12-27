//! The rings that a flight goes through, for the page to draw. `worlds/rings.json`
//! holds them, written by the cosmos example `rings`.
use gravity_cosmos::debris::{Drift, Id, Look, Piece, mesh};
use gravity_environment::giant::Giant;
use gravity_spatial::Vec3;
use serde::Deserialize;
use std::{cell::OnceCell, f64::consts::TAU, rc::Rc};

mod knocks;
use knocks::Loosened;
pub use knocks::bump;

/// Outlines that pieces share. With size, turn and tone no two look alike.
const KINDS: u32 = 12;
/// Numbers for each piece.
const ROW: usize = 16;

/// The page reads size, pull and start from the same file.
#[derive(Deserialize)]
struct File {
    look: Look,
    giant: Giant,
}
struct Rings {
    drift: Drift,
    giant: Giant,
}
thread_local! {
    static RINGS: OnceCell<Rc<Rings>> = const { OnceCell::new() };
}
fn rings() -> Result<Rc<Rings>, String> {
    if let Some(ready) = RINGS.with(|slot| slot.get().cloned()) {
        return Ok(ready);
    }
    let file: File = serde_json::from_str(include_str!("../../../worlds/rings.json"))
        .map_err(|e| e.to_string())?;
    file.giant.validate()?;
    let made = Rc::new(Rings {
        drift: Drift::new(file.look)?,
        giant: file.giant,
    });
    Ok(RINGS.with(|slot| slot.get_or_init(|| made).clone()))
}

fn outline(piece: &Piece) -> u32 {
    (piece.shape >> 32) as u32 % KINDS
}
/// How far it has turned about the axis of its spin.
fn angle(piece: &Piece, time_s: f64) -> f64 {
    let first = (piece.shape >> 16 & 0xffff) as f64 / 65535.;
    (TAU * first + piece.spin_rad_s.norm() * time_s) % TAU
}
/// The body behind an outline, one metre in radius.
fn unit(kind: u32) -> Piece {
    Piece {
        shape: u64::from(kind).wrapping_mul(0x9e37_79b9_7f4a_7c15),
        radius_m: 1.,
        mass_kg: 1.,
        ice: true,
        position_m: Vec3::zeros(),
        velocity_m_s: Vec3::zeros(),
        spin_rad_s: Vec3::zeros(),
    }
}

/// Offset from the place and radius, speed against a circle through the place
/// and tone, axis and rate of its turning, angle now, share of ice, outline.
///
/// `loosened` is what [`bump`] keeps: pieces that no longer go round quietly.
pub fn pieces(
    from: [f64; 3],
    sight: f64,
    time_s: f64,
    loosened: Option<&str>,
) -> Result<Vec<f32>, String> {
    let from = Vec3::from(from);
    if !(1.0..=1000.).contains(&sight)
        || !(0.0..=1e12).contains(&time_s)
        || !(0.0..=1e12).contains(&from.norm())
    {
        return Err("place outside the model".into());
    }
    let rings = rings()?;
    let mu = rings.drift.look().mu_m3_s2;
    let rate = (mu / from.xy().norm().max(1.).powi(3)).sqrt();
    let loosened = loosened.map(Loosened::read).transpose()?;
    let taken = |id: &Id| (loosened.as_ref()).is_some_and(|l| l.fray.taken.contains(id));
    let quiet = rings.drift.seen(from, sight, time_s);
    let quiet = quiet.into_iter().filter(|(id, _)| !taken(id));
    let loose = loosened
        .iter()
        .flat_map(|l| l.shown(from, sight, rate, time_s));
    let mut out = vec![];
    for (piece, crumb) in quiet.map(|(_, p)| (p, false)).chain(loose) {
        let off = piece.position_m - from;
        // Seen from axes that go round with the place.
        let speed = piece.velocity_m_s - Vec3::z().cross(&piece.position_m) * rate;
        let turn = piece.spin_rad_s.norm();
        let axis = piece.spin_rad_s.try_normalize(1e-12).unwrap_or(Vec3::z());
        let draw = |shift: u32| (piece.shape >> shift & 0xffff) as f64 / 65535.;
        let row = [
            off.x,
            off.y,
            off.z,
            piece.radius_m,
            speed.x,
            speed.y,
            speed.z,
            draw(0),
            axis.x,
            axis.y,
            axis.z,
            turn,
            angle(&piece, time_s),
            f64::from(piece.ice),
            f64::from(outline(&piece)),
            // Crumbs are drawn as far as they go.
            draw(40) + if crumb { 2. } else { 0. },
        ];
        debug_assert_eq!(row.len(), ROW);
        out.extend(row.map(|v| v as f32));
    }
    Ok(out)
}

pub fn shape(kind: u32, level: u32) -> Result<Vec<f32>, String> {
    if kind >= KINDS {
        return Err("no piece has this outline".into());
    }
    let piece = unit(kind);
    let mesh = mesh(&piece, level)?;
    // Knocks have worn the flat faces: dents of all sizes, the small ones shallow.
    // They stay inside the body that ships collide with.
    let mut seed = piece.shape;
    let mut draw = || {
        seed = (seed ^ (seed >> 29))
            .wrapping_mul(0xbf58_476d_1ce4_e5b9)
            .wrapping_add(0x9e37_79b9_7f4a_7c15);
        (seed >> 40) as f64 / f64::from(1_u32 << 24)
    };
    let dents: Vec<_> = (0..46)
        .map(|_| {
            let (z, turn) = (2. * draw() - 1., TAU * draw());
            let flat = (1. - z * z).sqrt();
            let wide = 0.1 + 0.55 * draw().powi(3);
            (
                Vec3::new(flat * turn.cos(), flat * turn.sin(), z),
                wide,
                0.2 * wide * (0.35 + draw()),
            )
        })
        .collect();
    let places: Vec<_> = mesh
        .vertices_m
        .iter()
        .map(|p| {
            let up = p.normalize();
            let deep: f64 = dents
                .iter()
                .map(|(at, wide, deep)| {
                    let x = (1. - (up - at).norm_squared() / (wide * wide)).max(0.);
                    deep * x * x
                })
                .sum();
            p * (1. - deep).max(0.6)
        })
        .collect();
    // Edges are worn round, but still show.
    let mut round = vec![Vec3::zeros(); places.len()];
    let faces: Vec<_> = (mesh.triangles.iter())
        .map(|corners| {
            let [a, b, c] = corners.map(|i| places[i as usize]);
            let face = (b - a).cross(&(c - a));
            corners.iter().for_each(|&i| round[i as usize] += face);
            face.normalize()
        })
        .collect();
    let mut out = Vec::with_capacity(18 * faces.len());
    for (corners, face) in mesh.triangles.iter().zip(faces) {
        for &i in corners {
            let p = places[i as usize];
            let n = (round[i as usize].normalize() * 0.85 + face * 0.15).normalize();
            out.extend([p.x, p.y, p.z, n.x, n.y, n.z].map(|v| v as f32));
        }
    }
    Ok(out)
}

pub fn cover(count: u32) -> Result<Vec<u8>, String> {
    if !(2..=8192).contains(&count) {
        return Err("invalid number of steps".into());
    }
    let rings = rings()?;
    let look = rings.drift.look();
    let step = (look.outer_m - look.inner_m) / f64::from(count);
    // The mean of a step, or narrow lanes would come and go.
    let mean = |i: u32| {
        let at = |k: u32| look.inner_m + step * (f64::from(i) + (f64::from(k) + 0.5) / 4.);
        (0..4).map(|k| rings.drift.cover(at(k))).sum::<f64>() / 4.
    };
    Ok((0..count).map(|i| (mean(i) * 255.).round() as u8).collect())
}

/// Rows from south to north, square roots of linear light.
pub fn planet(width: u32) -> Result<Vec<u8>, String> {
    if !(16..=2048).contains(&width) || !width.is_multiple_of(2) {
        return Err("invalid chart resolution".into());
    }
    let giant = &rings()?.giant;
    let mut out = Vec::with_capacity((2 * width * width) as usize);
    for y in 0..width / 2 {
        let (z, r) = ((f64::from(y) + 0.5) / f64::from(width) * TAU - 0.25 * TAU).sin_cos();
        for x in 0..width {
            let (s, c) = ((f64::from(x) + 0.5) / f64::from(width) * TAU - 0.5 * TAU).sin_cos();
            let light = giant.colour([r * c, r * s, z]);
            out.extend(light.map(|v| (255. * v.max(0.).sqrt()).round() as u8));
            out.push(255);
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_flight_begins_among_pieces_that_keep_pace_with_it() {
        let file: serde_json::Value =
            serde_json::from_str(include_str!("../../../worlds/rings.json")).unwrap();
        let r = file["start_m"].as_f64().unwrap();
        let rows = pieces([r, 0., 60.], 100., 0., None).unwrap();
        let count = rows.len() / ROW;
        assert!((2_000..80_000).contains(&count), "{count}");
        for row in rows.chunks(ROW) {
            let far = Vec3::new(row[0].into(), row[1].into(), row[2].into()).norm();
            let slow = Vec3::new(row[4].into(), row[5].into(), row[6].into()).norm();
            assert!(
                slow < 0.5 && far <= 601. + f64::from(row[3]),
                "{slow} {far}"
            );
            assert!((0.0..KINDS as f32).contains(&row[14]) && row[3] > 0.05);
        }
        assert!(pieces([r, 0., f64::NAN], 100., 0., None).is_err());
    }

    #[test]
    fn outlines_face_outwards() {
        for kind in 0..KINDS {
            for row in shape(kind, 1).unwrap().chunks(6) {
                let (p, n) = (&row[..3], &row[3..]);
                assert!(p.iter().zip(n).map(|(a, b)| a * b).sum::<f32>() > 0.);
            }
        }
        assert!(shape(KINDS, 1).is_err());
    }

    #[test]
    fn the_ring_has_dense_bands_and_true_gaps() {
        let steps = cover(1024).unwrap();
        assert!(
            *steps.iter().max().unwrap() > 100 && steps.iter().filter(|v| **v == 0).count() > 50
        );
        let sky = planet(32).unwrap();
        assert_eq!(sky.len(), 32 * 16 * 4);
    }
}
