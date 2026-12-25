use gravity_cosmos::{Address, chart::*};
use gravity_runtime::Id;
#[test]
fn only_disclosed_coordinates_can_produce_a_route() {
    let mut chart = Chart::new(Id(7));
    let mut source = Chart::new(Id(3));
    let mut other = Chart::new(Id(4));
    let fix = |x| Fix {
        address: Address([x, 0, 0]),
        sampled_us: 0,
        expires_us: 50_000_000,
    };
    chart.record(Id(1), fix(0), 0).unwrap();
    chart.record(Id(2), fix(5), 0).unwrap();
    source.record(Id(35), fix(2), 0).unwrap();
    source.record(Id(36), fix(3), 0).unwrap();
    let reach = Reach {
        limit: 3,
        spool_us: 1_000_000,
        per_unit_us: 100_000,
        per_leg_mj: 32,
        per_kg_unit_mj: 2,
        wet_kg: 1000,
    };
    assert!(
        chart
            .route(Id(1), Id(2), 0, reach, Minimize::Time, 3)
            .is_err()
    );
    let trade = Trade {
        seller: Id(3),
        buyer: Id(7),
        from: Id(35),
        to: Id(9),
        until_us: 10_000_000,
    };
    assert!(source.transfer(&mut other, trade, 1).is_err());
    source.transfer(&mut chart, trade, 1).unwrap();
    assert!(chart.fix(Id(35), 1).is_none());
    assert!(chart.fix(Id(36), 1).is_none());
    assert!(
        chart
            .route(Id(1), Id(2), 1, reach, Minimize::Time, 2)
            .is_err()
    );
    let route = chart
        .route(Id(1), Id(2), 1, reach, Minimize::Time, 3)
        .unwrap();
    assert_eq!(route.stops, [Id(1), Id(9), Id(2)]);
    assert_eq!(route.arrival_us, 2_500_001);
    assert_eq!(route.charge_mj, 10064);
    assert_eq!(route.recheck_us, 10_000_000);
    assert!(
        chart
            .route(Id(1), Id(2), route.recheck_us, reach, Minimize::Energy, 3)
            .is_err()
    );
    assert!(
        chart
            .route(
                Id(1),
                Id(2),
                1,
                Reach { limit: 2, ..reach },
                Minimize::Energy,
                3
            )
            .is_err()
    );
}
