use gravity_conversion::*;
use gravity_networks::{Link, Network, Port};
use gravity_runtime::Id;
use std::collections::BTreeMap;

fn scenario() -> Scenario {
    serde_json::from_str(include_str!("../../../examples/conversion/reclaimer.json")).unwrap()
}
fn advance_model(plant: &mut Plant, dt: i64, controls: &[Setting]) -> Receipt {
    plant
        .step(plant.revision, plant.at_us + dt, controls, 256)
        .unwrap()
}
fn full(i: u64) -> Setting {
    Setting {
        device: Id(i),
        duty_ppm: 1_000_000,
    }
}

#[test]
fn conserved_feed_power_yield_reject_and_outage() {
    let sc = scenario();
    let r = sc.run().unwrap();
    let mut reversed = sc.clone();
    for s in &mut reversed.segments {
        s.settings.reverse()
    }
    assert_eq!(r, reversed.run().unwrap());
    for receipt in &r.receipts {
        assert_eq!(receipt.conserved["energy_mj"], "5000");
        assert_eq!(receipt.conserved["mass_mg"], "6500");
    }
    let first = &r.receipts[0];
    assert_eq!(first.withdrawals[&Id(1)], 40);
    assert_eq!(first.withdrawals[&Id(2)], 30);
    assert_eq!(first.deposits[&Id(5)], 35);
    assert_eq!(first.deposits[&Id(6)], 5);
    assert_eq!(first.deposits[&Id(7)], 30);
    assert_eq!(first.deliveries[0].status, Disposition::Reduced);
    assert_eq!(first.deliveries[1].status, Disposition::Denied);
    assert_eq!(r.receipts[1].deliveries[1].granted, 4);
    assert!(r.receipts[2].withdrawals.values().all(|&n| n == 0));
    assert!(r.receipts[2].deposits.is_empty());
    assert_eq!(r.receipts[3].deliveries[0].useful_ppm, 815000);
    assert_eq!(r.receipts[3].deliveries[0].granted, 5);
    assert_eq!(r.receipts[3].deliveries[1].granted, 2);
    assert_eq!(r.final_state.at_us, 9_007_199_257_740_993);
}
#[test]
fn rerouting_reserves_capacity_not_paths() {
    // A can feed either consumer. B can feed only the first consumer.
    // Reserving the first path greedily could starve the second consumer.
    let mut plant = Plant {
        at_us: 0,
        revision: Id(1),
        units: BTreeMap::from([("a".into(), BTreeMap::from([("mass".into(), 1)]))]),
        circuit: Network::default(),
        devices: BTreeMap::new(),
    };
    for i in 1..=6 {
        plant.circuit.ports.insert(
            Id(i),
            Port {
                dimension: "a".into(),
                capacity: 1,
                units: u64::from(i <= 2),
            },
        );
    }
    for (id, src, dst) in [(1, 1, 3), (2, 1, 4), (3, 2, 3)] {
        plant.circuit.links.insert(
            Id(id),
            Link {
                from: Id(src),
                to: Id(dst),
                per_sec: 1,
                enabled: true,
                residual: 0,
            },
        );
    }
    for (id, src, dst) in [(50, 3, 5), (51, 4, 6)] {
        plant.devices.insert(
            Id(id),
            Device {
                enabled: true,
                priority: 0,
                lots_per_second: 1,
                minimum_ppm: 1_000_000,
                carry: 0,
                inputs: [(Id(src), 1)].into(),
                outputs: [(
                    Id(dst),
                    Product {
                        per_lot: 1,
                        reject: None,
                        carry: 0,
                    },
                )]
                .into(),
                yield_curve: BTreeMap::new(),
            },
        );
    }
    let r = advance_model(&mut plant, 1_000_000, &[full(51), full(50)]);
    assert!(r.deliveries.iter().all(|d| d.status == Disposition::Served));
    assert_eq!(r.through[&Id(1)], 0);
    assert_eq!(r.through[&Id(2)], 1);
    assert_eq!(r.through[&Id(3)], 1);
    assert_eq!(plant.circuit.ports[&Id(6)].units, 1);
}

#[test]
fn minimum_and_starting_buffer_space_are_joint_guards() {
    let mut p = scenario().model;
    p.circuit.ports.get_mut(&Id(5)).unwrap().capacity = 34;
    let r = advance_model(&mut p, 1_000_000, &[full(10)]);
    assert_eq!(r.deliveries[0].status, Disposition::Denied);
    assert_eq!(r.deliveries[0].limiting, Some(Shortfall::OutputSpace));
    assert_eq!(p.circuit.ports[&Id(1)].units, 6500);
    p.devices.get_mut(&Id(10)).unwrap().minimum_ppm = 0;
    let r = advance_model(&mut p, 1_000_000, &[full(10)]);
    assert_eq!(r.deliveries[0].granted, 9);
    assert_eq!(r.deposits[&Id(5)], 31);
    assert_eq!(r.deposits[&Id(6)], 5);
    assert_eq!(r.deposits[&Id(7)], 27);
    assert_eq!(p.devices[&Id(10)].outputs[&Id(5)].carry, 500000);
    // The second device may draw from 5, but the freed space isn't
    // retroactive. 4 more good units would exceed initial headroom.
    let r = advance_model(&mut p, 1_000_000, &[full(10), full(11)]);
    assert_eq!(r.deliveries[0].granted, 0);
    assert_eq!(r.deliveries[1].granted, 10);
    assert_eq!(p.circuit.ports[&Id(5)].units, 11);
}

#[test]
fn residuals_survive_variable_slicing_reload_and_saturation() {
    let mut a = scenario().model;
    for link in a.circuit.links.values_mut() {
        link.per_sec = 100_000_000;
    }
    a.devices.get_mut(&Id(10)).unwrap().lots_per_second = 13;
    let mut b = a.clone();
    let settings = &[Setting {
        device: Id(10),
        duty_ppm: 789123,
    }];
    advance_model(&mut a, 2_000_000, settings);
    let mut remaining = 2_000_000;
    for i in 0..500 {
        if remaining == 0 {
            break;
        }
        let dt = (125 + (i * 917) % 25_000).min(remaining);
        advance_model(&mut b, dt, settings);
        remaining -= dt;
        if i % 14 == 0 {
            b = bincode::deserialize(&bincode::serialize(&b).unwrap()).unwrap();
            b.validate().unwrap();
        }
    }
    assert_eq!(remaining, 0);
    assert_eq!(a.devices, b.devices);
    assert_eq!(a.circuit, b.circuit);
}

#[test]
fn invalid_edits_and_exhaustion_keep_every_byte() {
    let mut plant = scenario().model;
    let before = plant.clone();
    let until = plant.at_us + 1_000_000;
    for bad in [vec![full(10), full(10)], vec![full(44)]] {
        assert!(plant.step(Id(1), until, &bad, 10).is_err());
    }
    assert!(
        plant
            .step(Id(1), until, &[full(10)], 1)
            .unwrap_err()
            .contains("budget")
    );
    assert!(plant.step(Id(2), until, &[full(10)], 10).is_err());
    let off = Switch::Link {
        link: Id(100),
        enabled: false,
    };
    assert!(plant.switch(Id(1), &[off.clone(), off]).is_err());
    assert_eq!(plant, before);
    plant
        .devices
        .get_mut(&Id(10))
        .unwrap()
        .outputs
        .get_mut(&Id(5))
        .unwrap()
        .per_lot = 5;
    assert!(plant.validate().unwrap_err().contains("conservation"));
    let mut p = before.clone();
    p.devices
        .get_mut(&Id(10))
        .unwrap()
        .outputs
        .get_mut(&Id(5))
        .unwrap()
        .reject = Some(Id(7));
    assert!(p.validate().unwrap_err().contains("loss stream"));
    p = before;
    p.devices.get_mut(&Id(10)).unwrap().lots_per_second = u64::MAX;
    assert!(p.validate().is_err());
}

#[test]
fn loss_cannot_be_converted_to_free_power_by_feedback() {
    let mut p = scenario().model;
    p.devices.remove(&Id(11));
    let d = p.devices.get_mut(&Id(10)).unwrap();
    d.inputs.remove(&Id(3));
    d.outputs.remove(&Id(5));
    d.yield_curve = [(0, 0), (1_000_000, 500_000)].into();
    d.outputs.clear();
    d.outputs.insert(
        Id(2),
        Product {
            per_lot: 3,
            reject: Some(Id(7)),
            carry: 0,
        },
    );
    p.circuit.ports.get_mut(&Id(2)).unwrap().units = 0;
    let r = advance_model(&mut p, 1_000_000, &[full(10)]);
    assert_eq!(r.deliveries[0].granted, 0);
    assert_eq!(r.conserved["energy_mj"], "0");
    p.circuit.ports.get_mut(&Id(2)).unwrap().units = 30;
    let r = advance_model(&mut p, 1_000_000, &[full(10)]);
    assert_eq!(r.deliveries[0].granted, 10);
    assert_eq!(r.deposits[&Id(2)], 15);
    assert_eq!(r.deposits[&Id(7)], 15);
    assert_eq!(
        advance_model(&mut p, 1_000_000, &[full(10)]).deliveries[0].status,
        Disposition::Denied
    );
}
