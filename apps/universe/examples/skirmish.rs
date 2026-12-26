//! Three kinds of ships damage each other step by step. Writes what one pilot is told
//! about it, and the designs, for a page that draws them.
//!
//!   cargo run --release -p gravity-universe --features physical --example skirmish -- DIRECTORY
use anyhow::{Context, Result, anyhow, ensure};
use gravity_assembly::{Cluster, Part, Port, Pose, Socket, fairing::*};
use gravity_authority::Domain;
use gravity_coupling::{Physical, rig::Hardware, rig::beam};
use gravity_dynamics::Body;
use gravity_fleet::Access;
use gravity_flight::{Engine, Power, Vector, Vehicle};
use gravity_spatial::{Point, Rotation};
use gravity_transport::{Adapter, wire};
use gravity_universe::{
    EPOCH,
    physical::{Combined, Worn},
};
use prost::Message;
use serde_json::json;
use std::{collections::BTreeMap, f64::consts::FRAC_PI_2, fs, path::PathBuf};

const HZ: u32 = 60;
const SECONDS: u32 = 24;

/// A length of hull and the parts it is made of, one behind the other.
struct Limb {
    pose: Pose,
    /// Along the limb: place, both offsets, width, height and how square it is.
    sections: Vec<[f64; 6]>,
    /// Where one part ends and the next begins.
    cuts: Vec<f64>,
    materials: Vec<u32>,
    kg: f64,
    /// The limb it sits on, and the place along that limb.
    on: Option<(usize, f64)>,
}
impl Limb {
    fn at(&self, x: f64) -> [f64; 6] {
        let next = self.sections.iter().position(|s| s[0] >= x);
        let next = next.unwrap_or(self.sections.len() - 1).max(1);
        let (a, b) = (self.sections[next - 1], self.sections[next]);
        let f = ((x - a[0]) / (b[0] - a[0])).clamp(0., 1.);
        std::array::from_fn(|i| a[i] + (b[i] - a[i]) * f)
    }
}
fn even(from: f64, to: f64, parts: usize) -> Vec<f64> {
    let step = (to - from) / parts as f64;
    let inner = (1..parts).map(|i| from + step * i as f64);
    // The ends are exact, so that no part reaches beyond its limb.
    std::iter::once(from).chain(inner).chain([to]).collect()
}
struct Craft {
    name: &'static str,
    hull: Hardware,
    skin: Mesh,
    names: Vec<u32>,
}
fn craft(name: &'static str, limbs: &[Limb], heat_w_per_n: f64) -> Result<Craft> {
    let mut parts: Vec<Part> = vec![];
    let mut links = vec![];
    let mut spines = vec![];
    let mut firsts = vec![];
    // Joins two parts at a place, with a new socket on each.
    let mut join = |parts: &mut Vec<Part>, a: u64, b: u64, at: Point, way: Vector| {
        let mut port = |id: u64, way: Vector| {
            let part = &mut parts[id as usize - 1];
            let socket = part.sockets.len() as u32 + 1;
            let place = Socket {
                kind: "weld".into(),
                outward: part.pose.inverse_transform_vector(&way),
                offset_m: part.pose.inverse_transform_point(&at),
            };
            part.sockets.insert(socket, place);
            Port(id, socket)
        };
        links.push([port(a, way), port(b, -way)]);
    };
    for limb in limbs {
        let first = parts.len() as u64 + 1;
        let volume = |k: usize| {
            let (a, b) = (limb.cuts[k], limb.cuts[k + 1]);
            let s = limb.at((a + b) / 2.);
            (b - a) * s[3] * s[4]
        };
        let count = limb.cuts.len() - 1;
        let all: f64 = (0..count).map(volume).sum();
        let mut panels = vec![];
        for k in 0..count {
            let (a, b) = (limb.cuts[k], limb.cuts[k + 1]);
            let s = limb.at((a + b) / 2.);
            let id = first + k as u64;
            let half = Vector::new((b - a) / 2., s[4] * 0.42, s[3] * 0.42);
            parts.push(Part {
                id,
                pose: limb.pose * Pose::translation((a + b) / 2., s[1], s[2]),
                mass_kg: limb.kg * (0.5 / count as f64 + 0.5 * volume(k) / all),
                half_extents_m: half.map(|h| h.max(0.03)),
                sockets: BTreeMap::new(),
                damage_j: 0.,
                last_contact: None,
            });
            panels.push(Panel {
                owner: id,
                material: limb.materials[k.min(limb.materials.len() - 1)],
                x: [a, b],
            });
            if k > 0 {
                let s = limb.at(a);
                let at = limb.pose * Point::new(a, s[1], s[2]);
                let way = limb.pose.rotation * Vector::x();
                join(&mut parts, id - 1, id, at, way);
            }
        }
        if let Some((base, x)) = limb.on {
            let under: &Limb = &limbs[base];
            let k = under.cuts.iter().rposition(|&c| c <= x).unwrap_or(0);
            let base = firsts[base] + k.min(under.cuts.len() - 2) as u64;
            let s = limb.at(limb.cuts[0]);
            let at = limb.pose * Point::new(limb.cuts[0], s[1], s[2]);
            join(
                &mut parts,
                base,
                first,
                at,
                limb.pose.rotation * Vector::x(),
            );
        }
        firsts.push(first);
        let sections = limb.sections.iter().map(|s| Section {
            center_z: s[2],
            ..Section::new(s[0], s[1], s[3], s[4], s[5])
        });
        spines.push(Spine {
            id: spines.len() as u64 + 1,
            pose: limb.pose,
            sections: sections.collect(),
            panels,
            openings: vec![],
        });
    }
    let fine = Resolution {
        sides: 56,
        steps_per_interval: 7,
        ..Resolution::default()
    };
    let skin = tessellate(&spines, &[], fine).map_err(|e| anyhow!(e))?;
    let count = parts.len();
    let kg: f64 = parts.iter().map(|p| p.mass_kg).sum();
    let zero = Vector::zeros();
    let base = beam(count as u32, kg).map_err(|e| anyhow!(e))?;
    let hull = Hardware {
        dry: Cluster::compile(parts, links, zero, zero).map_err(|e| anyhow!("{name}: {e}"))?,
        // A blow of the same speed does as much harm to a heavy ship as to a light one.
        impulse_limit_ns: base.impulse_limit_ns * kg / 960.,
        engine_heat_w_per_n: heat_w_per_n,
        // The engine is at the rear, where the first limb begins.
        engine_heat_fraction: (0..count)
            .map(|i| [0.6, 0.25, 0.15].get(i).copied().unwrap_or(0.))
            .collect(),
        ..base
    };
    hull.validate().map_err(|e| anyhow!("{name}: {e}"))?;
    let names = skin.groups.iter().map(|g| g.material).collect();
    Ok(Craft {
        name,
        hull,
        skin,
        names,
    })
}
/// A limb that points sideways, `side` is 1 or -1. Its width lies along the hull.
fn sideways(side: f64, at: [f64; 3]) -> Pose {
    let turn = Rotation::from_axis_angle(&Vector::y_axis(), -side * FRAC_PI_2);
    Pose::from_parts(Vector::from(at).into(), turn)
}
fn upwards(at: [f64; 3]) -> Pose {
    let turn = Rotation::from_axis_angle(&Vector::z_axis(), FRAC_PI_2);
    Pose::from_parts(Vector::from(at).into(), turn)
}
/// Wings, tail and a cabin. 2 is dark, 3 is glass.
fn plane() -> Result<Craft> {
    let mut limbs = vec![Limb {
        pose: Pose::identity(),
        sections: vec![
            [-8., 0.1, 0., 1.5, 1.4, 2.4],
            [-6., 0.1, 0., 2.2, 1.8, 2.8],
            [-2., 0., 0., 2.6, 2., 3.],
            [2.5, 0., 0., 2.3, 2., 2.6],
            [4.8, 0.05, 0., 1.9, 1.9, 2.3],
            [7., -0.2, 0., 1.1, 0.95, 2.],
            [8.2, -0.35, 0., 0.25, 0.22, 2.],
        ],
        cuts: even(-8., 8.2, 14),
        materials: vec![2, 2, 0, 0, 0, 1, 0, 0, 0, 1, 0, 3, 0, 2],
        kg: 5_200.,
        on: None,
    }];
    for side in [1., -1.] {
        limbs.push(Limb {
            pose: sideways(side, [0., -0.35, 0.]),
            sections: vec![
                [0.9, 0., side * 1.6, 7.4, 0.62, 2.2],
                [2.4, 0.04, side * 2.6, 5.2, 0.42, 2.2],
                [6.2, 0.2, side * 4.4, 1.9, 0.16, 2.2],
                [6.6, 0.45, side * 4.8, 1.2, 0.1, 2.2],
            ],
            cuts: even(0.9, 6.6, 8),
            materials: vec![0, 0, 0, 1, 0, 0, 0, 2],
            kg: 1_100.,
            on: Some((0, -1.)),
        });
        limbs.push(Limb {
            pose: sideways(side, [-6.6, 0.25, 0.]),
            sections: vec![
                [0.7, 0., 0., 2.4, 0.26, 2.2],
                [2.9, 0.1, side * 0.9, 1., 0.1, 2.2],
            ],
            cuts: even(0.7, 2.9, 3),
            materials: vec![0, 1, 0],
            kg: 180.,
            on: Some((0, -6.6)),
        });
    }
    limbs.push(Limb {
        pose: upwards([-6.2, 0., 0.]),
        sections: vec![[0.8, 0., 0., 0.3, 3.4, 2.2], [3.6, 1.6, 0., 0.12, 1.3, 2.2]],
        cuts: even(0.8, 3.6, 4),
        materials: vec![0, 0, 1, 1],
        kg: 260.,
        on: Some((0, -6.2)),
    });
    craft("Winged craft", &limbs, 5.)
}
/// A tall rocket with fins and boosters.
fn launcher() -> Result<Craft> {
    let ring = |x: f64, d: f64| [x, 0., 0., d, d, 2.];
    let mut limbs = vec![Limb {
        pose: Pose::identity(),
        sections: vec![
            ring(-21., 3.3),
            ring(-20.2, 3.7),
            ring(4., 3.7),
            ring(5.2, 3.7),
            ring(6.4, 4.6),
            ring(14., 4.6),
            ring(17.6, 3.3),
            ring(19.8, 1.6),
            ring(20.8, 0.3),
        ],
        cuts: even(-21., 20.8, 34),
        materials: (0..34)
            .map(|k| match k {
                0 | 19 | 20 => 2,
                6 | 13 | 27 => 1,
                _ => 0,
            })
            .collect(),
        kg: 38_000.,
        on: None,
    }];
    for side in [1., -1.] {
        limbs.push(Limb {
            pose: Pose::translation(0., 0., side * 3.05),
            sections: vec![
                ring(-20.6, 2.),
                ring(-19.8, 2.3),
                ring(-4., 2.3),
                ring(-1.4, 1.3),
                ring(-0.6, 0.2),
            ],
            cuts: even(-20.6, -0.6, 16),
            materials: vec![2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2],
            kg: 9_000.,
            on: Some((0, -12.)),
        });
    }
    for side in [1., -1.] {
        let mut pose = upwards([-19.6, 0., 0.]);
        if side < 0. {
            let turn = Rotation::from_axis_angle(&Vector::x_axis(), std::f64::consts::PI);
            pose = Pose::from_parts(pose.translation, turn * pose.rotation);
        }
        limbs.push(Limb {
            pose,
            sections: vec![[1.7, 0., 0., 0.4, 3.2, 2.2], [3.9, 1.1, 0., 0.15, 1.2, 2.2]],
            cuts: even(1.7, 3.9, 3),
            materials: vec![2],
            kg: 500.,
            on: Some((0, -19.6)),
        });
    }
    craft("Launch vehicle", &limbs, 5.)
}
/// Boxes on a spine, with a bridge in front and tanks behind. Never made for air.
fn freighter() -> Result<Craft> {
    let mut limbs = vec![Limb {
        pose: Pose::identity(),
        sections: vec![
            [-15., 0., 0., 4.4, 3.6, 4.],
            [-11., 0., 0., 4.4, 3.6, 4.],
            [-10., 0., 0., 1.4, 1.4, 5.],
            [9., 0., 0., 1.4, 1.4, 5.],
            [10., 0., 0., 3.4, 3., 5.],
            [13., 0.2, 0., 3.4, 3., 5.],
            [14.4, 0.1, 0., 2.2, 1.6, 4.],
        ],
        cuts: even(-15., 14.4, 28),
        materials: (0..28)
            .map(|k| match k {
                0 | 1 => 2,
                26 => 3,
                3 | 24 => 1,
                4..=22 => 2,
                _ => 0,
            })
            .collect(),
        kg: 14_000.,
        on: None,
    }];
    for row in 0..6 {
        for (side, up) in [(1., 1.), (-1., 1.), (1., -1.), (-1., -1.)] {
            let x = -8.2 + 3. * f64::from(row);
            let paint =
                [0, 1, 4][(row as usize + usize::from(side > 0.) + usize::from(up > 0.)) % 3];
            limbs.push(Limb {
                pose: Pose::translation(x, up * 1.32, side * 1.42),
                sections: vec![
                    [-1.35, 0., 0., 2.3, 2.1, 12.],
                    [1.35, 0., 0., 2.3, 2.1, 12.],
                ],
                cuts: even(-1.35, 1.35, 2),
                materials: vec![paint],
                kg: 1_500.,
                on: Some((0, x)),
            });
        }
    }
    craft("Freighter", &limbs, 60.)
}
fn design(craft: &Craft) -> serde_json::Value {
    let short = |v: f64| (v * 1e4).round() / 1e4;
    let list = |v: &[f64]| v.iter().map(|&n| short(n)).collect::<Vec<_>>();
    let dry = craft.hull.dry.properties().expect("compiled").center_m;
    let parts = craft.hull.dry.parts().values().map(|p| {
        let q = p.pose.rotation.coords;
        json!({"at": list(p.pose.translation.vector.as_slice()), "turn": list(q.as_slice()),
            "half": list(p.half_extents_m.as_slice()), "kg": short(p.mass_kg)})
    });
    let v = &craft.skin.vertices;
    let place = |p: Point| list(p.coords.as_slice());
    let panels = craft.skin.groups.iter().zip(&craft.names).map(|(g, m)| {
        // Parts count from zero in what a client is told.
        json!({"part": g.owner - 1, "material": m, "from": g.indices.start, "to": g.indices.end})
    });
    json!({
        "name": craft.name,
        "center": place(dry),
        "parts": parts.collect::<Vec<_>>(),
        "skin": {
            "positions": v.iter().flat_map(|v| place(v.position_m)).collect::<Vec<_>>(),
            "normals": v.iter().flat_map(|v| list(v.normal.as_slice())).collect::<Vec<_>>(),
            "uvs": v.iter().flat_map(|v| list(&v.uv)).collect::<Vec<_>>(),
            "indices": craft.skin.indices,
            "panels": panels.collect::<Vec<_>>(),
        },
    })
}

/// One ship in the scene: its design, place, motion and how it is turned.
type Start = (u64, [f64; 3], [f64; 3], [f64; 3], [f64; 3]);
const SHIPS: [Start; 8] = [
    // The pilot who watches.
    (1, [0., 9., 62.], [0.; 3], [0., 1.2, 0.], [0.; 3]),
    // Two winged craft brush past each other.
    (1, [-34., 6., 0.], [2.6, 0., 0.], [0., 0., 0.], [0.; 3]),
    (1, [-6., 7.6, 1.2], [-2.6, 0., 0.], [0.2, 3.1, 0.], [0.; 3]),
    // A launch vehicle, hit in the middle at speed.
    (
        2,
        [16., 0., -22.],
        [0.; 3],
        [0.1, 0.2, 1.35],
        [0., 0.02, 0.],
    ),
    (1, [-40., -6., -22.], [9., 1.1, 0.], [0.3, 0., 0.], [0.; 3]),
    // A freighter whose engine is too hot, and one that is rammed.
    (3, [42., -16., 2.], [0.; 3], [0., 0.7, 0.1], [0.; 3]),
    (
        3,
        [-24., -22., -6.],
        [0.; 3],
        [0., -0.5, 0.],
        [0., 0.03, 0.],
    ),
    (
        1,
        [-24., 74., -4.],
        [0., -8.5, 0.],
        [0., 0., -1.57],
        [0.; 3],
    ),
];

fn main() -> Result<()> {
    let to = PathBuf::from(std::env::args().nth(1).context("name a directory")?);
    fs::create_dir_all(&to)?;
    let fleet_of = [plane()?, launcher()?, freighter()?];
    let list = fleet_of.iter().map(design).collect::<Vec<_>>();
    let designs = json!((1..).zip(list).collect::<BTreeMap<u64, _>>());
    fs::write(to.join("designs.json"), serde_json::to_vec(&designs)?)?;

    let base = Combined::new(false)
        .model(SHIPS.len() as u32, Access::Isolated)?
        .model;
    let origin = base.reference.orbit;
    let (mut fleet, mut rigs) = (base.fleet, BTreeMap::new());
    for ((&id, ship), (design, at, v, turn, spin)) in fleet.ships.iter_mut().zip(SHIPS) {
        let hull = &fleet_of[design as usize - 1].hull;
        let old = &ship.vehicle;
        let body = Body {
            r_m: origin.r_m + Vector::from(at),
            v_m_s: origin.v_m_s + Vector::from(v),
            mass_kg: hull.dry.properties().map_err(|e| anyhow!(e))?.mass_kg
                + old.fuel_mg() as f64 / 1e6,
        };
        let engine = Engine {
            exhaust_m_s: 3_000.,
            ..old.engine.clone()
        };
        let made = Vehicle::new(
            &old.frame,
            old.mu_m3_s2,
            old.now(),
            body,
            engine,
            old.fuel_mg(),
        );
        ship.vehicle = made.map_err(|e| anyhow!(e))?;
        let mut rig = hull.install(design, false).map_err(|e| anyhow!(e))?;
        rig.orientation = Rotation::from_euler_angles(turn[0], turn[1], turn[2]);
        rig.spin = spin.into();
        if id == 6 {
            let power = Power {
                axis: rig.orientation * Vector::x(),
                throttle_ppm: 1_000_000,
            };
            ship.vehicle
                .set_manual(Some(power))
                .map_err(|e| anyhow!(e))?;
        }
        rigs.insert(id, rig);
    }
    let hulls = (1..).zip(fleet_of.iter().map(|c| c.hull.clone())).collect();
    let model = Physical::new(fleet, base.reference, hulls, rigs).map_err(|e| anyhow!(e))?;
    let world = Domain::new(EPOCH, HZ, model).map_err(|e| anyhow!(e))?;
    let app = Worn::new(Combined::new(false));
    let mut world = Worn::initial(world)?;
    let mut record = vec![];
    for tick in 0..=SECONDS * HZ {
        if tick % 3 == 0 {
            let view = app.survey(&world, 1)?;
            let changed = view.into_iter().map(|(key, value)| wire::Section {
                key,
                value: Some(value),
            });
            let frame = wire::Frame {
                id: u64::from(tick / 3) + 1,
                tick: world.tick,
                at_us: world.now,
                changed: changed.collect(),
                ..Default::default()
            };
            frame.encode_length_delimited(&mut record)?;
        }
        let (next, step) = world
            .propose(&[])
            .map_err(|e| anyhow!("tick {tick}: {e}"))?;
        for e in step.events {
            println!(
                "{:6.2} s  ship {}  {}",
                f64::from(tick) / f64::from(HZ),
                e.subject,
                e.kind
            );
        }
        world = next;
    }
    fs::write(to.join("record.bin"), &record)?;
    let all = world.model.damage();
    for id in 1..=SHIPS.len() as u64 {
        if let Some(r) = all.ship(id) {
            let worst = r.parts.iter().map(|p| p.damage()).fold(0., f64::max);
            let black = r.parts.iter().map(|p| p.char()).fold(0., f64::max);
            println!(
                "ship {id}: {} of {} parts, {} marks, worst {worst:.2}, black {black:.2}",
                r.held(),
                r.parts.len(),
                r.marks.len()
            );
        }
    }
    println!(
        "{} wrecks, {} bytes",
        all.wreckage().wrecks().len(),
        record.len()
    );
    ensure!(!all.wreckage().wrecks().is_empty(), "nothing broke");
    Ok(())
}
