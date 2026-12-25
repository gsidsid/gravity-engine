//! A metered sorting service and a two-party settlement without a game host.
use gravity_processes::*;
use serde::Deserialize;
use std::error::Error as StdError;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Scenario {
    #[serde(with = "gravity_runtime::instant")]
    epoch_us: i64,
    lots: u64,
    buyer_accepts: bool,
    price_microcredits_per_g: u64,
    recipe: Recipe,
}
fn account(kind: Kind, actor: u32, unit: u32, q: u64) -> Account {
    Account {
        owner: actor,
        custodian: actor,
        kind,
        version: 1,
        parent: None,
        capacity: [(unit, 1_000_000_000)].into(),
        stock: if q == 0 {
            Quantities::new()
        } else {
            [(unit, q)].into()
        },
    }
}
fn unit(symbol: &str, precision: u64, mass_mg: u64) -> Unit {
    Unit {
        symbol: symbol.into(),
        quanta_per_unit: precision,
        max: 1_000_000_000,
        mass_mg,
    }
}
fn run(s: Scenario) -> Result<serde_json::Value> {
    let units = [
        (1, unit("g", 1, 1000)),
        (2, unit("J", 1, 0)),
        (3, unit("credit", 1_000_000, 0)),
    ]
    .into();
    let version = s.recipe.version;
    let catalog = Catalog {
        units,
        recipes: [(Id(1), s.recipe)].into(),
    };
    let mut b = Book::new(
        Id(1),
        s.epoch_us,
        catalog,
        [
            (Id(11), account(Kind::Storage, 1, 1, 100)),
            (Id(12), account(Kind::Storage, 1, 1, 0)),
            (Id(13), account(Kind::Source, 1, 2, 100)),
            (Id(14), account(Kind::Sink, 1, 2, 0)),
            (Id(15), account(Kind::Storage, 1, 3, 0)),
            (Id(21), account(Kind::Storage, 2, 1, 0)),
            (Id(22), account(Kind::Storage, 2, 3, 20_000_000)),
        ]
        .into(),
    )?;
    let original = b.totals()?;
    let deadline = b.now().checked_add(20_000_000).ok_or(Error::Clock)?;
    let ports = vec![Id(11), Id(12), Id(13), Id(14)];
    let versions = b.recipe_batch(Id(1), &ports)?.versions;
    let cause = |actor, name: &str| Cause {
        actor,
        command: name.into(),
    };
    b.execute(
        &cause(1, "sort"),
        &Action::Start {
            id: Id(1),
            job: Job {
                recipe: Id(1),
                version,
                ports,
                versions,
                lots: s.lots,
                allow_partial: false,
            },
            expires_us: deadline,
        },
    )?;
    let mid = b.now().checked_add(123_456).ok_or(Error::Clock)?;
    b.advance(mid)?;
    let saved = bincode::serialize(&b).map_err(|_| Error::Invalid)?;
    let mut b: Book = bincode::deserialize(&saved).map_err(|_| Error::Invalid)?;
    b.validate()?;
    if b.claim(Id(1))?.status.active() {
        b.advance(b.next_boundary(deadline)?)?;
    }
    let ready = b.claim(Id(1))?.changed_us;
    let grams = b.account(Id(12))?.balance(1);
    let price = grams
        .checked_mul(s.price_microcredits_per_g)
        .ok_or(Error::Overflow)?;
    let batch = b.quote(
        vec![
            Leg {
                from: Id(12),
                to: Id(21),
                unit: 1,
                amount: grams,
            },
            Leg {
                from: Id(22),
                to: Id(15),
                unit: 3,
                amount: price,
            },
        ],
        vec![],
    )?;
    let due_us = b.now().checked_add(300_000).ok_or(Error::Clock)?;
    b.execute(
        &cause(1, "offer"),
        &Action::Offer {
            id: Id(2),
            batch,
            due_us,
        },
    )?;
    if s.buyer_accepts {
        b.execute(
            &cause(2, "accept"),
            &Action::Accept {
                id: Id(2),
                version: 1,
            },
        )?;
    }
    b.advance(due_us)?;
    if b.totals() != Ok(original) {
        return Err(Error::Invalid);
    }
    Ok(serde_json::json!({
        "work":b.claim(Id(1))?.status, "ready_us":ready.to_string(), "due_us":due_us.to_string(),
        "disposition":b.claim(Id(2))?.status, "energy_used_j":b.account(Id(14))?.balance(2),
        "delivered_g":b.account(Id(21))?.balance(1), "paid_microcredits":b.account(Id(15))?.balance(3).to_string(),
        "remaining_buyer_microcredits":b.account(Id(22))?.balance(3).to_string(), "total_mass_mg":b.mass_mg()?.to_string(),
    }))
}
fn main() -> std::result::Result<(), Box<dyn StdError>> {
    let text = if let Some(p) = std::env::args_os().nth(1) {
        std::fs::read_to_string(p)?
    } else {
        include_str!("sort.json").into()
    };
    println!(
        "{}",
        serde_json::to_string_pretty(&run(serde_json::from_str(&text)?)?)?
    );
    Ok(())
}
#[test]
fn consent_and_rate_change_without_new_engine_code() {
    let mut s: Scenario = serde_json::from_str(include_str!("sort.json")).unwrap();
    s.buyer_accepts = false;
    assert_eq!(run(s).unwrap()["disposition"], "Expired");
    let mut s: Scenario = serde_json::from_str(include_str!("sort.json")).unwrap();
    s.recipe.lots_per_second = 4;
    let result = run(s).unwrap();
    assert_eq!(result["delivered_g"], 48);
    assert_eq!(result["ready_us"], "9007199257740993");
}
