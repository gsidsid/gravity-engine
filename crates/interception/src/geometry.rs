use super::*;
use gravity_assembly::{Cluster, Form, Part, Port, Pose, Socket};
use gravity_dynamics::{
    Thrust,
    encounters::{Path, Track},
};
use gravity_effects::{Cell, Exposure, Hull, PoseArc, Segment, first_contact};
use gravity_environment::Thermal;
use gravity_spatial::{Point, Rotation};

fn block(id: u64, y: f64, half: f64, mass_kg: f64) -> Part {
    Part {
        id,
        pose: Pose::translation(0., y, 0.),
        half_extents_m: Vec3::new(1.2, half, 1.2),
        mass_kg,
        sockets: Default::default(),
        damage_j: 0.,
        last_contact: None,
    }
}
fn port(side: f64, y: f64) -> Socket {
    Socket {
        kind: "mount".into(),
        offset_m: Point::new(0., y, 0.),
        outward: Vec3::y() * side,
    }
}
fn carrier_hull() -> Result<Hull, String> {
    let mut fore = block(30, 1.5, 0.5, 150.);
    let mut middle = block(20, 0., 1., 700.);
    let mut aft = block(10, -1.5, 0.5, 150.);
    fore.sockets.insert(1, port(-1., -0.5));
    middle.sockets.insert(1, port(1., 1.));
    middle.sockets.insert(2, port(-1., -1.));
    aft.sockets.insert(1, port(1., 0.5));
    let assembly = Cluster::compile(
        vec![aft, middle, fore],
        vec![[Port(30, 1), Port(20, 1)], [Port(10, 1), Port(20, 2)]],
        Vec3::zeros(),
        Vec3::zeros(),
    )?;
    Hull::compile(&assembly, 0.6)
}
const DEFENSE_RADIUS: f64 = 0.55;
fn defender_hull() -> Result<Hull, String> {
    let assembly = Cluster::compile_shaped(
        vec![block(40, 0., 0.5, 4.)],
        vec![],
        [(
            40,
            Form::Sphere {
                radius_m: DEFENSE_RADIUS,
            },
        )]
        .into(),
        Vec3::zeros(),
        Vec3::zeros(),
    )?;
    Hull::compile(&assembly, 0.1)
}
fn segment(d: &Domain<Fleet>, actor: u32) -> Result<Segment, String> {
    let id = u64::from(actor);
    let vehicle = &d.model.ships.get(&id).ok_or("missing participant")?.vehicle;
    let at = d.now + STEP;
    let delivery = vehicle.delivery(at)?;
    let drive = (delivery.force_n.norm_squared() > 0.).then_some(Thrust {
        force_n: delivery.force_n,
        exhaust_m_s: vehicle.engine.exhaust_m_s,
    });
    Ok(Segment {
        at_us: d.now,
        frame: 1,
        lower_radius_m: d.model.primary_radius_m,
        drive,
        track: Track {
            id,
            revision: vehicle.revision,
            start: vehicle.state()?,
            path: Path::Conic {
                mu: vehicle.mu_m3_s2,
                rate: 1.,
            },
            extent_m: if actor == DEFENDER {
                DEFENSE_RADIUS
            } else {
                0.25
            },
            error_m: 0.001,
        },
    })
}

pub(super) struct Assemblies {
    carrier: Hull,
    defender: Hull,
}
impl Assemblies {
    pub fn new() -> Result<Self, String> {
        Ok(Self {
            carrier: carrier_hull()?,
            defender: defender_hull()?,
        })
    }
    pub fn contact(
        &self,
        d: &Domain<Fleet>,
        work: &mut usize,
    ) -> Result<Option<(Resolution, Consequence)>, String> {
        let spin = Vec3::y() * 0.02;
        let carrier = PoseArc {
            center: segment(d, CARRIER)?,
            attitude: Rotation::from_scaled_axis(spin * ((d.now - d.epoch_us) as f64 / 1e6)),
            spin_rad_s: spin,
        };
        let seeker = segment(d, SEEKER)?;
        let mut pairs = vec![(seeker, carrier, &self.carrier)];
        if d.model.ships.contains_key(&u64::from(DEFENDER)) {
            let defender = segment(d, DEFENDER)?;
            pairs.push((
                seeker,
                PoseArc {
                    center: defender,
                    attitude: Rotation::identity(),
                    spin_rad_s: Vec3::zeros(),
                },
                &self.defender,
            ));
            pairs.push((defender, carrier, &self.carrier));
        }
        let mut hits = Vec::new();
        for (a, b, hull) in pairs {
            if let Some(hit) = first_contact(a, b, hull, STEP, work)? {
                hits.push((hit, [a.track.into(), b.center.track.into()]));
            }
        }
        if hits.is_empty() {
            return Ok(None);
        }
        hits.sort_by(|a, b| {
            a.0.instant()
                .0
                .cmp(&b.0.instant().0)
                .then(a.0.instant().1.total_cmp(&b.0.instant().1))
        });
        if hits.len() > 1 && hits[0].0.instant().0.abs_diff(hits[1].0.instant().0) <= 1 {
            return Err("coupled impact requires the group solver".into());
        }
        let (hit, versions) = hits.remove(0);
        let impact = hit.resolve(versions, 800_000)?;
        let material = |capacity| Cell {
            thermal: Thermal {
                skin_k: 285.,
                core_k: 285.,
                skin_j_k: capacity,
                core_j_k: 1200.,
                conductance_w_k: 8.,
                radiating_m2: 0.7,
            },
            skin_limit_k: 590.,
            impulse_limit_ns: 450.,
        };
        let cells = if impact.local.source[1].body == u64::from(CARRIER) {
            [
                (10, material(30.)),
                (20, material(1300.)),
                (30, material(200.)),
            ]
            .into()
        } else {
            [(40, material(15.))].into()
        };
        let mut exposure = Exposure::new(impact.local.source[1].body, cells)?;
        let component = exposure.post(1, &[impact.local])?.remove(0);
        Ok(Some((impact, component)))
    }
}
