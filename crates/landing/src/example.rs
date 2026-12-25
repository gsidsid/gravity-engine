//! Compact airless primary. The first pilot descends to the two metre
//! equatorial apron. Other pilots remain in their original circular orbits.
use crate::Landing;
use gravity_assembly::{Cluster, Part, Pose};
use gravity_coupling::{Physical, Reference, rig::beam};
use gravity_dynamics::Body;
use gravity_environment::planet::{Climate, Definition, Grade, VERSION};
use gravity_fleet::{Access, Fleet, formation};
use gravity_flight::{Burn, Engine, Plan, Power, Vehicle};
use gravity_spatial::Vec3;

pub const EPOCH: i64 = 9_007_199_254_740_993;
pub const RADIUS: f64 = 100_000.;
pub const SPIN: f64 = 0.0002;

pub fn primary() -> Definition {
    Definition {
        version: VERSION,
        seed: 7,
        radius_m: RADIUS,
        spin_rad_s: SPIN,
        relief_m: 2.,
        range_m: 9000.,
        sea_fraction: 0.,
        climate: Climate {
            seed: 3,
            equator_k: 300.,
            pole_k: 250.,
            lapse_k_per_km: 6.,
            humidity: 0.,
            wind_east_m_s: 0.,
            wind_north_m_s: 0.,
            gust_m_s: 0.,
            cell_m: 20000.,
            mixing_height_m: 3000.,
        },
        air: Default::default(),
        grades: vec![Grade {
            id: 1,
            priority: 0,
            direction: [1., 0., 0.],
            yaw_rad: 0.,
            half_extent_m: [200., 200.],
            shoulder_m: 60.,
            elevation_m: 2.,
        }],
    }
}

pub fn burn(id: &str, start_us: i64, duration_us: i64, throttle_ppm: u32) -> Plan {
    Plan {
        id: id.into(),
        legs: [Burn {
            id: "main".into(),
            start_us,
            duration_us,
            reserve_mg: 0,
            power: Power {
                axis: Vec3::x(),
                throttle_ppm,
            },
        }]
        .into(),
    }
}

/// Match the airless variation of examples/surface/landing.json. The
/// scheduled axis is inertial, as it is in the shared flight profile.
pub fn mission(ships: u32) -> Result<Landing, String> {
    let mut fleet = formation(EPOCH, ships, Access::SharedService)?;
    let reference = Reference {
        epoch: EPOCH,
        orbit: fleet.ships[&1].vehicle.state()?,
        mu: 1e11,
    };
    let hardware = beam(4, 960.)?;
    let mut lander = beam(1, 1400.)?;
    lander.impulse_limit_ns = 5500.;
    lander.tank_radius_m = 0.6;
    lander.dry = Cluster::compile(
        vec![Part {
            id: 1,
            pose: Pose::identity(),
            mass_kg: 1400.,
            half_extents_m: Vec3::new(1.5, 0.8, 0.8),
            sockets: Default::default(),
            damage_j: 0.,
            last_contact: None,
        }],
        vec![],
        Vec3::zeros(),
        Vec3::zeros(),
    )?;
    let mut rigs = std::collections::BTreeMap::new();
    for &id in fleet.ships.keys() {
        if id == 1 {
            let mut rig = lander.install(2, false)?;
            rig.spin = Vec3::z() * SPIN;
            rigs.insert(id, rig);
        } else {
            rigs.insert(id, hardware.install(1, false)?);
        }
    }
    let ship = &mut fleet.ships.get_mut(&1).ok_or("missing pilot")?.vehicle;
    let x = RADIUS + 63.5;
    *ship = Vehicle::new(
        "primary",
        reference.mu,
        EPOCH,
        Body {
            r_m: Vec3::x() * x,
            v_m_s: Vec3::new(-20., SPIN * x, 0.),
            mass_kg: 1450.,
        },
        Engine {
            id: "main".into(),
            flow_mg_s: 24_000_000,
            exhaust_m_s: 2900.,
            capacity_mg: 2_300_000_000,
        },
        50_000_000,
    )?;
    ship.arm(
        burn("descent", EPOCH + 1_063_000, 2_100_000, 500_000),
        EPOCH + 1,
    )?;
    let fleet = Fleet::assemble(fleet.access, RADIUS, fleet.ships, fleet.scopes)?;
    Landing::new(
        Physical::new(fleet, reference, [(1, hardware), (2, lander)].into(), rigs)?,
        primary(),
    )
}
