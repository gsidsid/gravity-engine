//! One independent pre-phased outbound handoff per trial. The route includes
//! shared-time spooling, cooldown, paired sweeps and an ordinary fuel transfer.
#[path = "../tests/common/mod.rs"]
mod common;
use common::*;
use gravity_authority::{Domain, Input, Op, Order, Request as Command, Session};
use gravity_dynamics::{
    Body,
    encounters::{Path, Track},
};
use gravity_fleet::{Access, Action, flight_slot, formation};
use gravity_flight::Vehicle;
use gravity_spatial::Vec3;
use gravity_travel::*;
use serde_json::json;
use std::time::Instant;

const PAYLOAD_MG: u64 = 100_000_000;
const STANDOFF_M: f64 = 12.;

struct Handoff {
    elapsed_us: i64,
    delivered_mg: u64,
    heat_j: f64,
}
/// The arrival cut is consumed as a single authority handoff. A successful
/// receipt and the two changed inventories define delivery.
fn handoff(traffic: &Traffic) -> Result<Handoff, String> {
    let t = traffic.now();
    let mut fleet = formation(t, 2, Access::SharedService)?;
    fleet.primary_radius_m = profile().solid_m;
    for (&id, ship) in &mut fleet.ships {
        let craft = traffic.craft(id).ok_or("missing endpoint")?;
        if craft.mode() != Mode::Ready || !craft.permits(Interaction::Transfer) {
            return Err("transfer locked".into());
        }
        let mut engine = ship.vehicle.engine.clone();
        engine.capacity_mg = 2 * PAYLOAD_MG;
        ship.vehicle = Vehicle::new(
            "primary",
            MU,
            t,
            craft.state(),
            engine,
            if id == 1 { PAYLOAD_MG } else { 0 },
        )?;
    }
    fleet.fuel_endowment_mg = fleet.accounted_mg()?;
    let mut d = Domain::new(t, 10, fleet)?;
    for (name, action, expected) in [
        ("claim", Op::Claim, "CLAIMED"),
        (
            "unload",
            Op::Invoke(Action::Donate {
                to: 2,
                recipient_epoch: 1,
                amount_mg: PAYLOAD_MG,
            }),
            "TRANSFERRED",
        ),
    ] {
        let owner = d.model.observe(1, 1)?;
        let claim = matches!(action, Op::Claim);
        let lease = "courier";
        let input = Input::Command(Command {
            session: Session {
                actor: 1,
                id: "outbound".to_owned(),
            },
            order: Order {
                id: name.into(),
                slot: flight_slot(1),
                epoch: owner.epoch,
                config: owner.ship.config,
                lease: if claim { "" } else { lease }.into(),
                expires_us: owner.valid_until,
                op: action,
            },
            issue: if claim { lease } else { "" }.into(),
            rtt_us: 10_000,
        });
        let (next, effects) = d.propose(&[input])?;
        if effects.receipts.len() != 1 || effects.receipts[0].outcome != expected {
            return Err(format!("failed {name}"));
        }
        d = next;
    }
    let delivered_mg = d.model.ships[&2].vehicle.fuel_mg();
    if d.model.ships[&1].vehicle.fuel_mg() != 0
        || delivered_mg != PAYLOAD_MG
        || d.model.accounted_mg()? != PAYLOAD_MG
    {
        return Err("unbalanced handoff".into());
    }
    Ok(Handoff {
        elapsed_us: d.now - t,
        delivered_mg,
        heat_j: d.model.transfer_heat_j,
    })
}
fn main() -> Result<(), String> {
    let mut rows = Vec::new();
    let start = Instant::now();
    let mut work = 0;
    let mut legs = 0;
    for rate in [1, 4, 16, 64] {
        let cfg = profile();
        let duration = 960 * S / i64::from(rate);
        let shared = duration + 20 * S;
        // The independently coasting receiver is 12 m farther along the same
        // orbit at the shared arrival instant. Both are in the sweep set.
        let receiver = Craft::new(
            2,
            circle(960. - shared as f64 / 1e6 + STANDOFF_M / V, 1.),
            3.,
            0,
            0,
        );
        let group = vec![ship(1, 0., 1., 3.), receiver];
        let mut t = Traffic::new(cfg, EPOCH, group.clone(), vec![])?;
        let request = Request {
            rate,
            duration_us: duration,
        };
        if rate != 1 {
            t.request(1, request)?;
        }
        let until = EPOCH + shared;
        let cooldown = if rate == 1 { 0 } else { cfg.cooldown_us };
        let trial = || -> Result<_, String> {
            let arrival = t.advance(until, 8192)?;
            let ready = arrival.traffic.advance(until + cooldown, 8192)?;
            if !arrival.pending.is_empty() || !ready.pending.is_empty() {
                return Err("unresolved approach".into());
            }
            let delivery = handoff(&ready.traffic)?;
            Ok((arrival.traffic, delivery, arrival.work + ready.work))
        };
        let (at, delivery, _) = trial()?;
        for _ in 0..256 {
            let (_, receipt, units) = trial()?;
            if receipt.delivered_mg != delivery.delivered_mg {
                return Err("non-repeating handoff".into());
            }
            work += units;
            legs += 1;
        }
        let endpoint = at.craft(1).ok_or("missing craft")?;
        let depot = at.craft(2).ok_or("missing depot")?;
        let gate = circle(960., 1.);
        let clearance = (gate.r_m - endpoint.state().r_m).norm();
        let separation = (depot.state().r_m - endpoint.state().r_m).norm();
        let dv = (depot.state().v_m_s - endpoint.state().v_m_s).norm();
        if clearance > 1. || dv > 0.1 || (separation - STANDOFF_M).abs() > 0.001 {
            return Err("waypoint miss".into());
        }
        let missed_target = (circle(shared as f64 / 1e6 - 20., 1.).r_m - gate.r_m).norm();
        let elapsed = shared + cooldown + delivery.elapsed_us;
        let counterplay = if rate == 1 {
            None
        } else {
            let area = Obstacle {
                track: Track {
                    id: 3,
                    revision: 1,
                    start: Body {
                        r_m: circle(480., 1.).r_m + Vec3::z() * 1000.,
                        v_m_s: Vec3::zeros(),
                        mass_kg: 1.,
                    },
                    path: Path::Line,
                    extent_m: 1.,
                    error_m: 0.,
                },
                region: Region::Powered {
                    reach_m: 2000.,
                    draw_mw: 1_000_000,
                    energy_nj: 1_000_000_000_000_000,
                },
            };
            let mut blocked = Traffic::new(cfg, EPOCH, group, vec![area])?;
            blocked.request(1, request)?;
            let trial = blocked.advance(until + cooldown, 8192)?;
            let forced = trial
                .events
                .iter()
                .find(|e| e.transition == Transition::Dropped(Cause::Safety))
                .ok_or("missed active field")?;
            if handoff(&trial.traffic).is_ok() {
                return Err("field should disrupt delivery".into());
            }
            Some((forced.at_us - EPOCH) as f64 / 1e6)
        };
        rows.push(json!({"rate":rate,"shared_to_waypoint_s":shared as f64/1e6,
            "locked_controls_s":if rate==1{0.}else{duration as f64/1e6},"through_receipt_s":elapsed as f64/1e6,
            "waypoint_error_m":clearance,"receiver_distance_m":separation,"relative_speed_m_s":dv,
            "unretimed_receiver_miss_m":missed_target,"counterplay_forced_drop_s":counterplay,
            "drive_j":(1_000_000_000_000_000-endpoint.energy_nj()) as f64/1e9,
            "delivered_mg":delivery.delivered_mg,"mixing_heat_j":delivery.heat_j,
            "delivered_kg_per_realtime_hour_at_1x":delivery.delivered_mg as f64*3600./elapsed as f64}));
    }
    println!("{}",serde_json::to_string_pretty(&json!({"scenario":"100 kg fuel to a pre-phased coasting receiver. Includes cooldown and authority transfer, excludes turnaround and return",
        "headless_trials":legs,"guard_work":work,"wall_ms":start.elapsed().as_secs_f64()*1000.,"legs":rows})).map_err(|e|e.to_string())?);
    Ok(())
}
