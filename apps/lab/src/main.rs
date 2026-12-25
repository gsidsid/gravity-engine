//! Local composition exercises. The optional online relay runs independently in gravity-host.
#[cfg(feature = "mechanism")]
use gravity_runtime::Id;
use serde_json::json;
#[cfg(feature = "mechanism")]
use std::collections::BTreeMap;

#[cfg(feature = "integrated")]
fn observe(seed: u64) -> Result<serde_json::Value, String> {
    use gravity_host::relay::{Policy, Relay};
    use gravity_regions::{Receiver, Signal, V, generate};
    // Share the relay's actual epoch with all observations. Keep the seed authority-side.
    let mut relay = Relay::new(seed, Policy::Shared);
    let epoch = relay.at_us;
    let terrain = generate(seed, 0, 0)?;
    let station = Receiver {
        observer: Id(50),
        position_m: V::new(0., 0., terrain.heights_mm[0] as f64 * 0.001),
        scope: BTreeMap::from([(Id(1), Id(7))]),
        channel: 42,
        threshold_w_m2: 1e-16,
        max_m: 2e6,
        validity_us: 100_000,
    };
    let r = 7_000_000.;
    let mu: f64 = 3.986004418e14;
    let mut observations = vec![];
    for step in 1..=60 {
        (relay, _) = relay.advance(&[]).map_err(|e| e.to_string())?;
        if step % 3 != 0 {
            continue;
        }
        let (p, _) = gravity_dynamics::coast(
            mu,
            [r, 0., 0.],
            [0., (mu / r).sqrt(), 0.],
            (relay.at_us - epoch) as f64 / 1e6,
        )?;
        let beacon = Signal {
            entity: Id(1),
            position_m: V::from(p) - V::x() * 6371000.,
            watts: 100.,
            channel: 42,
        };
        let view = station.project(relay.at_us, Id(step), &[beacon], &[], 4)?;
        let control = view.decide(4).ok_or("beacon not acquired")?;
        if !view.admit(control, relay.at_us) {
            return Err("tracking not authorized".into());
        }
        observations.push(view);
    }
    Ok(
        json!({"latest":observations.last(),"samples":observations.len(),"epoch_us":epoch.to_string(),
        "generator":terrain.version,"driver":"virtual","relay_tick":relay.tick}),
    )
}

fn main() -> Result<(), String> {
    let mut report = json!({"build":env!("CARGO_PKG_VERSION"),"profile":"empty"});
    report["epoch_us"] = json!(gravity_runtime::Clock::new(0, 60)?.boundary(0)?.to_string());
    #[cfg(feature = "mechanism")]
    {
        let mut supply = gravity_networks::example();
        let stage = gravity_assembly::probe()?;
        let demand = gravity_networks::Demand {
            id: Id(10),
            priority: 0,
            inputs: BTreeMap::from([(Id(2), stage.members as u64), (Id(4), 2)]),
        };
        let allocation = supply.step(1_000_000, &[demand])?;
        if allocation.served != [Id(10)] {
            return Err("unpowered stage".into());
        }
        report["profile"] = json!("mechanism");
        report["supply"] = json!(allocation);
        report["assembly"] = json!(stage);
        report["stage"] = json!(gravity_contact::mechanism()?);
    }
    #[cfg(feature = "coupled-field")]
    {
        report["profile"] = json!("coupled-field");
        report["field"] = json!(gravity_environment::probe()?);
    }
    #[cfg(feature = "integrated")]
    {
        let seed = std::env::args()
            .nth(1)
            .unwrap_or_else(|| "17".into())
            .parse()
            .map_err(|_| "invalid seed")?;
        report["profile"] = json!("integrated");
        report["observations"] = observe(seed)?;
    }
    println!("{report}");
    Ok(())
}
