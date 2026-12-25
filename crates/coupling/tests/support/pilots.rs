//! Busy pilots for tests of a whole world. The same tick always gives the same orders.
use gravity_authority::{Domain, Input, Op, Order, Request, Sealed, Session};
use gravity_coupling::{Physical, fixture};
use gravity_fleet::{Access, Action, flight_slot};
use gravity_flight::{Burn, Plan, Power, Vector};

pub const EPOCH: i64 = 9_007_199_254_740_993;

/// A different value for every ship, moment and use.
fn draw(ship: u64, tick: u64, salt: u64) -> f64 {
    let mut x = ship.wrapping_mul(0x9e37_79b9_7f4a_7c15)
        ^ tick.wrapping_mul(0xbf58_476d_1ce4_e5b9)
        ^ salt.wrapping_mul(0x94d0_49bb_1331_11eb);
    x = (x ^ (x >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
    ((x ^ (x >> 31)) >> 11) as f64 / (1u64 << 53) as f64
}

/// Every pilot claims a ship. They fire short burns toward the middle of the
/// group, so that ships gather and meet, and later away from it.
pub fn pilots(world: &Domain<Physical>) -> Vec<Sealed<Physical>> {
    let tick = world.tick;
    let end = world.boundary(tick + 1).unwrap();
    let ships = &world.model.fleet.ships;
    let place = |ship: &u64| ships[ship].vehicle.state().unwrap().r_m;
    let middle = ships.keys().map(place).sum::<Vector>() / ships.len() as f64;
    let toward = if tick % 900 < 500 { 1. } else { -1. };
    let mut inputs = Vec::new();
    for (&ship, state) in ships {
        let slot = flight_slot(ship);
        let lease = world.leases.get(&slot);
        let stray = |salt| draw(ship, tick, salt) - 0.5;
        let op = if lease.is_none() {
            Op::Claim
        } else if draw(ship, tick, 1) < 0.02 && !state.vehicle.scheduled() {
            let aim = (middle - place(&ship)).normalize() * toward;
            let burn = Burn {
                id: "burn".into(),
                start_us: end + 300_000,
                duration_us: 100_000 + (draw(ship, tick, 2) * 700_000.) as i64,
                reserve_mg: 0,
                power: Power {
                    axis: (aim + Vector::new(stray(3), stray(4), stray(5))).normalize(),
                    throttle_ppm: 800_000,
                },
            };
            Op::Invoke(Action::Arm {
                frame: "primary".into(),
                engine: "main".into(),
                plan: Plan {
                    id: format!("plan-{tick}"),
                    legs: [burn].into(),
                },
            })
        } else {
            continue;
        };
        inputs.push(Input::Command(Request {
            session: Session {
                actor: state.owner,
                id: "s".into(),
            },
            issue: format!("lease-{ship}-{tick}"),
            rtt_us: 0,
            order: Order {
                id: format!("order-{ship}-{tick}"),
                slot,
                epoch: 1,
                config: state.vehicle.config,
                lease: lease.map_or(String::new(), |l| l.id.clone()),
                expires_us: end + 9_000_000,
                op,
            },
        }));
    }
    inputs
}

/// Ships in a row, eight meters apart.
pub fn crowd(ships: u32) -> Domain<Physical> {
    let world = fixture(EPOCH, ships, ships, 4, Access::SharedService).unwrap();
    Domain::new(EPOCH, 60, world).unwrap()
}
