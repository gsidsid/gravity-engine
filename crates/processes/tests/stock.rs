use gravity_processes::*;
use std::collections::BTreeMap;

const T: i64 = 9_007_199_254_740_993;
fn by(actor: Actor, command: &str) -> Cause {
    Cause {
        actor,
        command: command.into(),
    }
}
fn account(who: Actor, n: u64) -> Account {
    Account {
        owner: who,
        custodian: who,
        version: 1,
        kind: Kind::Storage,
        parent: None,
        capacity: [(1, 100), (2, 100)].into(),
        stock: if n > 0 {
            [(1, n)].into()
        } else {
            BTreeMap::new()
        },
    }
}
fn book(site: u64) -> Book {
    let units = [
        (
            1,
            Unit {
                symbol: "kg".into(),
                quanta_per_unit: 1_000_000,
                max: i64::MAX as u64,
                mass_mg: 1,
            },
        ),
        (
            2,
            Unit {
                symbol: "J".into(),
                quanta_per_unit: 1_000,
                max: 100,
                mass_mg: 0,
            },
        ),
    ]
    .into();
    let legs = vec![
        Leg {
            from: 0,
            to: 1,
            unit: 1,
            amount: 2,
        },
        Leg {
            from: 2,
            to: 3,
            unit: 2,
            amount: 3,
        },
    ];
    let recipes = [Loss::Pause, Loss::Cancel, Loss::Independent]
        .into_iter()
        .enumerate()
        .map(|(i, on_loss)| {
            (
                Id(i as u64 + 1),
                Recipe {
                    version: 3,
                    lots_per_second: 7,
                    on_loss,
                    legs: legs.clone(),
                },
            )
        })
        .collect();
    let mut supply = account(1, 0);
    supply.kind = Kind::Source;
    supply.stock.insert(2, 31);
    let mut sink = account(1, 0);
    sink.kind = Kind::Sink;
    let mut nested = account(1, 4);
    nested.parent = Some(Id(4));
    Book::new(
        Id(site),
        T,
        Catalog { units, recipes },
        [
            (Id(1), account(1, 90)),
            (Id(2), account(1, 0)),
            (Id(3), account(2, 40)),
            (Id(4), account(1, 0)),
            (Id(5), nested),
            (Id(6), account(1, 0)),
            (Id(7), supply),
            (Id(8), sink),
        ]
        .into(),
    )
    .unwrap()
}
fn leg(src: u64, dst: u64, amount: u64) -> Leg {
    Leg {
        from: Id(src),
        to: Id(dst),
        amount,
        unit: 1,
    }
}
fn reserve(b: &Book, id: u64, n: u64, exclusive: bool) -> Action {
    Action::Reserve {
        id: Id(id),
        batch: b.quote(vec![leg(1, 2, 2)], vec![]).unwrap(),
        lots: n,
        exclusive,
        expires_us: T + 1_000,
    }
}
fn job(b: &Book, recipe: u64, lots: u64, partial: bool, expires_us: i64) -> Action {
    let ports = vec![Id(1), Id(2), Id(7), Id(8)];
    let versions = b.recipe_batch(Id(recipe), &ports).unwrap().versions;
    Action::Start {
        id: Id(1),
        job: Job {
            recipe: Id(recipe),
            version: 3,
            ports,
            lots,
            versions,
            allow_partial: partial,
        },
        expires_us,
    }
}
fn refuse(b: &mut Book, actor: Actor, action: Action, error: Error) {
    let before = b.clone();
    assert_eq!(b.execute(&by(actor, "refused"), &action), Err(error));
    assert_eq!(&before, b);
}
fn recover(book: &Book) -> Book {
    let bytes = bincode::serialize(book).unwrap();
    let result: Book = bincode::deserialize(&bytes).unwrap();
    result.validate().unwrap();
    assert_eq!(bytes, bincode::serialize(&result).unwrap());
    result
}

#[test]
fn shared_exclusive_partial_expiry_and_version_conflict() -> Result<()> {
    let mut b = book(1);
    let old = reserve(&b, 2, 13, false);
    let h = reserve(&b, 1, 30, false);
    b.execute(&by(1, "reserve"), &h)?;
    refuse(&mut b, 1, old, Error::Version);
    for (n, exclusive, error) in [(16, false, Error::Overspent), (15, true, Error::Reserved)] {
        let r = reserve(&b, 2, n, exclusive);
        refuse(&mut b, 1, r, error);
    }
    b.execute(&by(1, "reserve-residual"), &reserve(&b, 2, 15, false))?;
    let action = Action::Take {
        id: Id(1),
        version: 1,
        lots: 10,
    };
    refuse(&mut b, 2, action.clone(), Error::NotAllowed);
    let entry = b.execute(&by(1, "take"), &action)?;
    assert_eq!(entry.postings[0].amount, 20);
    refuse(&mut b, 1, action, Error::Version);
    let mut restored = recover(&b);
    let events = b.advance(T + 2_000)?;
    assert_eq!(events, restored.advance(T + 2_000)?);
    assert!(
        events
            .iter()
            .all(|e| e.at_us == T + 1_000 && e.status == Status::Expired && e.postings.is_empty())
    );
    assert_eq!(b.account(Id(1))?.balance(1), 70);
    assert_eq!(b.claim(Id(1))?.remaining, 20);
    let sale = b.quote(vec![leg(1, 2, 70)], vec![])?;
    b.execute(&by(1, "freed"), &Action::Exchange(sale))?;
    assert_eq!(b.account(Id(2))?.balance(1), 90);
    Ok(())
}
#[test]
fn obligations_require_exact_preconditions_and_consent() -> Result<()> {
    let mut b = book(1);
    let before = b.totals()?;
    let edit = Assignment {
        account: Id(4),
        owner: 2,
        custodian: 1,
        parent: None,
    };
    let sale = b.quote(vec![leg(3, 2, 18)], vec![edit])?;
    refuse(&mut b, 1, Action::Exchange(sale.clone()), Error::NotAllowed);
    let offer = Action::Offer {
        id: Id(1),
        batch: sale.clone(),
        due_us: T + 800,
    };
    b.execute(&by(1, "seller"), &offer)?;
    let approve = Action::Accept {
        id: Id(1),
        version: 1,
    };
    refuse(&mut b, 1, approve.clone(), Error::NotAllowed);
    refuse(&mut b, 3, approve.clone(), Error::NotAllowed);
    b.execute(&by(2, "buyer"), &approve)?;
    refuse(
        &mut b,
        1,
        Action::Cancel {
            id: Id(1),
            version: 2,
        },
        Error::State,
    );
    let unavailable = b.quote(vec![leg(5, 1, 1)], vec![])?;
    refuse(&mut b, 1, Action::Exchange(unavailable), Error::Reserved);
    assert!(b.advance(T + 799)?.is_empty());
    let settled = b.advance(T + 800)?;
    assert_eq!(settled[0].postings[0].amount, 18);
    assert_eq!(b.claim(Id(1))?.status, Status::Completed);
    assert_eq!(b.account(Id(4))?.owner, 2);
    assert_eq!(b.account(Id(4))?.custodian, 1);
    assert_eq!(b.account(Id(5))?.parent, Some(Id(4)));
    assert_eq!(b.mass_mg()?, 134);
    assert_eq!(b.totals()?, before);
    assert!(b.advance(T + 901)?.is_empty());
    Ok(())
}
#[test]
fn unsigned_offers_do_not_lock_strangers_or_consume_on_expiry() -> Result<()> {
    let mut b = book(1);
    let batch = b.quote(vec![leg(1, 3, 5)], vec![])?;
    b.execute(
        &by(2, "ask"),
        &Action::Offer {
            id: Id(5),
            batch,
            due_us: T + 5,
        },
    )?;
    b.execute(&by(1, "owner"), &reserve(&b, 6, 2, true))?;
    refuse(
        &mut b,
        1,
        Action::Accept {
            id: Id(5),
            version: 1,
        },
        Error::Version,
    );
    b.advance(T + 5)?;
    assert_eq!(b.claim(Id(5))?.status, Status::Expired);
    assert_eq!(b.account(Id(1))?.balance(1), 90);
    refuse(
        &mut b,
        1,
        Action::Accept {
            id: Id(5),
            version: 2,
        },
        Error::State,
    );
    Ok(())
}
#[test]
fn shared_ancestor_space_and_nested_asset_identity() -> Result<()> {
    let mut b = book(1);
    let edits = |id, parent| Assignment {
        account: Id(id),
        owner: 1,
        custodian: 1,
        parent: Some(Id(parent)),
    };
    assert_eq!(b.quote(vec![], vec![edits(4, 5)]), Err(Error::Ancestry));
    assert_eq!(
        b.quote(vec![], vec![edits(4, 1), edits(5, 1)]),
        Err(Error::Ancestry)
    );
    assert_eq!(
        b.quote(vec![], vec![edits(4, 1), edits(4, 2)]),
        Err(Error::Invalid)
    );
    let pack = b.quote(vec![], vec![edits(4, 1)])?;
    assert!(pack.versions.contains_key(&Id(5)));
    b.execute(&by(1, "pack"), &Action::Exchange(pack))?;
    assert_eq!(b.mass_mg()?, 134);
    let transfer = b.quote(vec![leg(1, 2, 20)], vec![])?;
    b.execute(&by(1, "send"), &Action::Exchange(transfer))?;
    let incoming = b.quote(vec![leg(2, 5, 19)], vec![])?;
    b.execute(&by(1, "partial-stack"), &Action::Exchange(incoming))?;
    assert_eq!(b.account(Id(1))?.balance(1), 70);
    assert_eq!(b.account(Id(5))?.balance(1), 23);
    let mut other = book(2);
    let p = other.parcel_to(&b, leg(1, 4, 8))?;
    let saved = (other.clone(), b.clone());
    assert_eq!(
        other.deliver(&mut b, &by(1, "full"), &p),
        Err(Error::NoSpace)
    );
    assert_eq!(saved, (other.clone(), b.clone()));
    let p = other.parcel_to(&b, leg(1, 4, 7))?;
    let [from, to] = other.deliver(&mut b, &by(1, "fit"), &p)?;
    assert_eq!(from.postings[0].credit.site, to.site);
    assert!(to.postings.is_empty());
    assert_eq!(b.mass_mg()? + other.mass_mg()?, 268);
    assert_eq!(
        other.deliver(&mut b, &by(1, "again"), &p),
        Err(Error::Version)
    );
    Ok(())
}
#[test]
fn sampled_work_is_exact_with_partial_capacity_pause_and_recovery() -> Result<()> {
    let mut b = book(1);
    let too_large = job(&b, 1, 100, false, T + 9_000_000);
    refuse(&mut b, 1, too_large, Error::Overspent);
    b.execute(&by(1, "start"), &job(&b, 1, 100, true, T + 9_000_000))?;
    assert_eq!(b.claim(Id(1))?.admitted, 10);
    assert_eq!(b.next_boundary(T + 10_000_000)?, T + 1_428_572);
    b.advance(T + 345_678)?;
    assert_eq!(b.claim(Id(1))?.delivered(), 2);
    assert_eq!(b.loss()?[0].status, Status::Paused);
    let mut b = recover(&b);
    b.advance(T + 1_345_678)?;
    assert_eq!(b.claim(Id(1))?.delivered(), 2);
    b.execute(
        &by(1, "resume"),
        &Action::Resume {
            id: Id(1),
            version: 3,
        },
    )?;
    assert_eq!(b.advance(T + 2_428_571)?[0].lots, 7);
    let event = b.advance(T + 3_000_000)?.remove(0);
    assert_eq!(
        (event.at_us, event.lots, event.status),
        (T + 2_428_572, 1, Status::Limited)
    );
    assert_eq!(b.account(Id(8))?.balance(2), 30);
    assert_eq!(b.account(Id(7))?.balance(2), 1);
    assert_eq!(b.account(Id(2))?.balance(1), 20);
    assert_eq!(b.totals()?, book(1).totals()?);
    Ok(())
}
#[test]
fn deadline_ties_and_irrevocable_prior_work() -> Result<()> {
    for (recipe, status) in [
        (1, Status::Paused),
        (2, Status::Interrupted),
        (3, Status::Working),
    ] {
        let mut b = book(1);
        b.execute(&by(1, "test"), &job(&b, recipe, 8, false, T + 1_000_000))?;
        b.advance(T + 600_000)?;
        b.loss()?;
        assert_eq!(b.claim(Id(1))?.status, status);
        assert_eq!(b.claim(Id(1))?.delivered(), 4);
        b.advance(T + 2_000_000)?;
        assert_eq!(b.claim(Id(1))?.delivered(), if recipe == 3 { 7 } else { 4 });
        assert_eq!(
            b.claim(Id(1))?.status,
            if recipe == 2 {
                Status::Interrupted
            } else {
                Status::Expired
            }
        );
    }
    let mut b = book(1);
    b.execute(&by(1, "on-the-edge"), &job(&b, 1, 7, false, T + 1_000_000))?;
    assert_eq!(b.advance(T + 1_000_000)?[0].status, Status::Completed);
    Ok(())
}
#[test]
fn many_partitions_match_an_independent_integer_oracle() -> Result<()> {
    for seed in 1..=96u64 {
        let mut b = book(seed);
        b.execute(&by(1, "random"), &job(&b, 3, 10, false, T + 2_000_000))?;
        let mut x = seed;
        let mut debit = 0;
        for _ in 0..31 {
            x = x.wrapping_mul(6364136223846793005).wrapping_add(1);
            let t = b.now() + (x % 97_771) as i64;
            for entry in b.advance(t)? {
                debit += entry.postings[0].amount;
            }
            let expected = ((t - T) * 7 / 1_000_000).min(10) as u64;
            assert_eq!(debit, 2 * expected, "seed {seed}");
            assert_eq!(b.account(Id(8))?.balance(2), 3 * expected);
            if x % 4 == 0 {
                b = recover(&b);
            }
        }
    }
    Ok(())
}
#[test]
fn altered_saves_and_program_limits_are_checked() -> Result<()> {
    let mut b = book(1);
    b.execute(&by(1, "run"), &job(&b, 1, 3, false, T + 3_000_000))?;
    let doc = serde_json::to_value(&b).unwrap();
    assert_eq!(doc["now"], T.to_string());
    for (pointer, substitute, e) in [
        ("/schema", serde_json::json!(2), Error::Schema),
        ("/claims/1/remaining", serde_json::json!(5), Error::State),
        (
            "/claims/1/purpose/Work/rate/residual",
            serde_json::json!(1_000_000),
            Error::State,
        ),
        (
            "/accounts/1/parent",
            serde_json::json!("1"),
            Error::Ancestry,
        ),
        ("/accounts/1/stock/1", serde_json::json!(30), Error::Invalid),
        (
            "/accounts/2/capacity/2",
            serde_json::json!(150),
            Error::Unit,
        ),
    ] {
        let mut bad = doc.clone();
        *bad.pointer_mut(pointer).unwrap() = substitute;
        let decoded: Book = serde_json::from_value(bad).unwrap();
        assert_eq!(decoded.validate(), Err(e), "pointer {pointer}");
    }
    Ok(())
}
#[test]
fn gross_debits_no_circular_credit_and_wide_conversion() -> Result<()> {
    let mut b = book(1);
    let batch = b.quote(vec![leg(1, 2, 90), leg(2, 1, 90)], vec![])?;
    refuse(&mut b, 1, Action::Exchange(batch), Error::Overspent);
    let mut scale = Scale {
        numerator: u64::MAX,
        denominator: 1,
        residual: 0,
    };
    assert_eq!(scale.convert(2), Err(Error::Overflow));
    scale.denominator = u64::MAX;
    assert_eq!(scale.convert(u64::MAX)?, u64::MAX);
    let mut ratio = Scale {
        numerator: 3,
        denominator: 7,
        residual: 0,
    };
    assert_eq!((0..7).map(|_| ratio.convert(1).unwrap()).sum::<u64>(), 3);
    assert_eq!(ratio.residual, 0);
    Ok(())
}

/// Small current-fixture probe. Each run receives a fresh eight-account book.
/// The assertion concerns measured work and balances, never a timing threshold.
#[test]
fn timed_two_resource_job_and_atomic_settlement() -> Result<()> {
    use std::time::Instant;
    let seed = book(1);
    let task = job(&seed, 1, 10, false, T + 2_000_000);
    let caller = by(1, "start");
    for run in 0..3 {
        let mut start_ns = Vec::new();
        let mut settle_ns = Vec::new();
        for i in 0..72 {
            let mut b = seed.clone();
            let start = Instant::now();
            let entry = b.execute(&caller, &task)?;
            let admitted = start.elapsed().as_nanos() as u64;
            assert_eq!(entry.status, Status::Working);
            let start = Instant::now();
            let result = b.advance(T + 1_428_572)?;
            let elapsed = start.elapsed().as_nanos() as u64;
            assert_eq!(result.len(), 1);
            assert_eq!(result[0].status, Status::Completed);
            assert_eq!(result[0].postings.len(), 2);
            assert_eq!(b.account(Id(2))?.balance(1), 20);
            assert_eq!(b.account(Id(8))?.balance(2), 30);
            if i >= 8 {
                start_ns.push(admitted);
                settle_ns.push(elapsed);
            }
        }
        println!(
            "process_timing {}",
            serde_json::json!({"run":run,"start_ns":start_ns,"settle_ns":settle_ns})
        );
    }
    Ok(())
}
