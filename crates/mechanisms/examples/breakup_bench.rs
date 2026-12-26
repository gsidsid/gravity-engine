//! Times one ship as a flat sheet: whole, in the step where every joint breaks,
//! and in the steps after it. Prints medians in milliseconds.
//! Usage: breakup_bench [PARTS ...]
use gravity_assembly::{Port, Socket};
use gravity_mechanisms::{
    Cause, Effect, Event, Failure, FieldLoad, FieldSample, Group, Harness, Heat, Joint, Member,
    Model, Simulation, VERSION,
};
use gravity_spatial::{Point, Vec3};
use std::time::Instant;

const TICK_US: i64 = 16_666;
const PITCH_M: f64 = 1.05;

fn socket(outward: Vec3) -> Socket {
    Socket {
        kind: "edge".into(),
        offset_m: Point::from(outward * (0.5 * PITCH_M)),
        outward,
    }
}

/// Rows joined along x. The first parts of the rows are joined along y.
fn sheet(parts: u64) -> Model {
    let width = (parts as f64).sqrt().ceil() as u64;
    let mut members = Vec::new();
    let mut joints = Vec::new();
    for i in 0..parts {
        let (x, y) = (i % width, i / width);
        members.push(Member {
            id: i + 1,
            position_m: Vec3::new(x as f64, y as f64, 0.) * PITCH_M,
            orientation_xyzw: [0., 0., 0., 1.],
            half_extents_m: Vec3::new(0.5, 0.5, 0.1),
            form: None,
            dry_kg: 100. + (i % 7) as f64,
            sockets: [Vec3::x(), -Vec3::x(), Vec3::y(), -Vec3::y()]
                .into_iter()
                .enumerate()
                .map(|(k, n)| (k as u32, socket(n)))
                .collect(),
            heat: Heat::Insulated {
                capacity_j_k: 1000.,
                temperature_k: 300.,
            },
            core_limit_k: 900.,
            damage_limit_j: 1e12,
            failure: Failure::Fracture,
        });
        let ports = match (x, y) {
            (0, 0) => continue,
            (0, _) => [Port(i + 1 - width, 2), Port(i + 1, 3)],
            _ => [Port(i, 0), Port(i + 1, 1)],
        };
        joints.push(Joint {
            id: i,
            ports,
            capture_speed_m_s: 0.,
            capture_spin_rad_s: 0.,
            key: None,
            force_limit_n: 2e3,
            torque_limit_nm: 1e7,
            impulse_limit_ns: 1e6,
            moment_limit_nms: 1e6,
            piston: None,
        });
    }
    Model {
        version: VERSION,
        frame: 1,
        epoch_us: 0,
        cadence_hz: 60,
        extra_solver_iterations: 0,
        pgs_iterations: 1,
        acceleration_m_s2: Vec3::zeros(),
        groups: vec![Group {
            members,
            welds: joints.iter().map(|j| j.id).collect(),
            velocity_m_s: Vec3::new(20., -5., 1.),
            spin_rad_s: Vec3::new(0., 0., 0.1),
        }],
        boundaries: Vec::new(),
        joints,
        drives: Vec::new(),
        harness: Harness::default(),
    }
}

/// One field step in which every joint goes. Heat takes all parts to their
/// core limit together. Force pulls each joint past its rating.
fn field(sim: &Simulation, cause: Cause) -> Result<FieldSample, String> {
    let state = sim.sample()?;
    let loads = state
        .members
        .keys()
        .map(|&member| FieldLoad {
            member,
            point_m: Point::origin(),
            force_n: match cause {
                Cause::Overload => Vec3::z() * (1e4 * (1. + (member % 5) as f64)),
                _ => Vec3::zeros(),
            },
            torque_nm: Vec3::zeros(),
            heat_mw: if cause == Cause::Overload {
                0
            } else {
                60_000_000_000
            },
        })
        .collect();
    Ok(FieldSample::from_snapshot(&state, loads))
}

fn median(mut ms: Vec<f64>) -> f64 {
    ms.sort_by(f64::total_cmp);
    ms[ms.len() / 2]
}

fn timed(sim: &mut Simulation, input: Option<Cause>) -> Result<(f64, Vec<Event>), String> {
    let until = sim.now() + TICK_US;
    let sample = input.map(|cause| field(sim, cause)).transpose()?;
    let start = Instant::now();
    let events = match &sample {
        Some(f) => sim.advance_with_fields(until, f, &[])?,
        None => sim.advance(until, &[])?,
    };
    Ok((start.elapsed().as_secs_f64() * 1e3, events))
}

fn measure(parts: u64, cause: Cause) -> Result<(), String> {
    let mut whole = Simulation::new(sheet(parts))?;
    let mut before = Vec::new();
    for _ in 0..15 {
        before.push(timed(&mut whole, None)?.0);
    }
    let mut breakup = Vec::new();
    let mut after = Vec::new();
    let mut splits = 0;
    for _ in 0..5 {
        let mut sim = whole.clone();
        let (ms, events) = timed(&mut sim, Some(cause))?;
        breakup.push(ms);
        splits = events
            .iter()
            .filter(|e| matches!(e.effect, Effect::Split { .. }))
            .count();
        for _ in 0..5 {
            after.push(timed(&mut sim, None)?.0);
        }
    }
    println!(
        "{parts:5} {:>9} {splits:6} {:10.2} {:12.2} {:11.2}",
        format!("{cause:?}").to_lowercase(),
        median(before),
        median(breakup),
        median(after),
    );
    Ok(())
}

fn main() -> Result<(), String> {
    let mut parts = std::env::args()
        .skip(1)
        .map(|s| s.parse().map_err(|e| format!("{s}: {e}")))
        .collect::<Result<Vec<u64>, _>>()?;
    if parts.is_empty() {
        parts = vec![32, 128, 256, 512];
    }
    println!("parts     cause splits   whole ms   breakup ms    after ms");
    for n in parts {
        for cause in [Cause::Fracture, Cause::Overload] {
            measure(n, cause)?;
        }
    }
    Ok(())
}
