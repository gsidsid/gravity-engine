use gravity_cosmos::jump::{Exclusion, Jump};
use gravity_dynamics::Body;
use gravity_spatial::Vec3 as V;
fn law() -> Jump {
    Jump {
        version: 1,
        source: "depart".into(),
        destination: "arrive".into(),
        source_mu: 1e11,
        destination_mu: 2e11,
        departure_min_m: 120_000.,
        arrival_min_m: 130_000.,
        arrival_max_m: 900_000.,
        exit_m: V::x() * 300_000.,
        delta_v_m_s: V::y() * 7.,
        radius_m: 8.,
        max_mass_kg: 1500.,
        spool_us: 20_000_000,
        transit_us: 90_000_000,
        base_mj: 250_000,
        mj_per_kg: 3,
    }
}
#[test]
fn priced_velocity_is_continuous_retries_are_anchor_based() {
    let j = law();
    let start = Body {
        r_m: V::x() * 400_000.,
        v_m_s: V::y() * 723.,
        mass_kg: 1000.,
    };
    let arrive = j.depart("depart", 1e11, start, 100, 20_000_000).unwrap();
    assert_eq!(arrive.cost_mj, 24_753_000);
    assert_eq!(arrive.body.v_m_s, V::y() * 730.);
    assert!(j.admit(&arrive, arrive.at_us - 1, &[]).is_err());
    assert_eq!(j.admit(&arrive, arrive.at_us, &[]).unwrap(), arrive.body);
    let actual = arrive.at_us + 10_000_000;
    let delayed = j.admit(&arrive, actual, &[]).unwrap();
    assert!((delayed.r_m - arrive.body.r_m).norm() > 7000.);
    let excluded = Exclusion {
        center_m: delayed.r_m,
        radius_m: 5.,
    };
    assert!(j.admit(&arrive, actual, &[excluded]).is_err());
    assert_eq!(j.admit(&arrive, actual, &[]).unwrap(), delayed);
    assert!(j.depart("depart", 1e11, start, 100, 19_999_999).is_err());
    assert!(
        j.depart(
            "depart",
            1e11,
            Body {
                mass_kg: 1501.,
                ..start
            },
            100,
            20_000_000
        )
        .is_err()
    );
    assert!(
        j.depart(
            "depart",
            1e11,
            Body {
                r_m: V::x() * 120_008.,
                ..start
            },
            100,
            20_000_000
        )
        .is_err()
    );
    assert!(
        Jump {
            exit_m: V::x() * 130_005.,
            ..j.clone()
        }
        .validate()
        .is_err()
    );
    let unsafe_entry = j
        .depart(
            "depart",
            1e11,
            Body {
                v_m_s: V::y() * 50.,
                ..start
            },
            100,
            20_000_000,
        )
        .unwrap();
    assert!(
        j.admit(&unsafe_entry, unsafe_entry.at_us + 1_000_000_000, &[])
            .is_err()
    );
}
