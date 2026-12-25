//! A consumer wholly outside the runtime. Deliberately use a non-spatial
//! apparatus, two-pass identity resolution, a cascading action and an observer.
use bevy_ecs::prelude::*;
use gravity_composition::*;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::BTreeMap;

const OWNER: &str = "bench.pump";
const E: i64 = 9_007_199_254_740_993;
#[derive(Component, Clone, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Reservoir {
    units: u32,
    #[schemars(with = "String")]
    mate: Id,
    private_lot: String,
}
fn v1(mut old: Value) -> Result<Value, String> {
    let table = old.as_object_mut().ok_or("reservoir")?;
    let prior = table.remove("count").ok_or("expected count")?;
    table.insert("units".into(), prior);
    Ok(old)
}
impl Contract for Reservoir {
    const NAME: &'static str = "pump.reservoir";
    const OWNER: &'static str = OWNER;
    const MIGRATIONS: &'static [Conversion] = &[v1];
    fn validate(&self) -> Result<(), String> {
        if self.units > 1000 {
            Err(format!("units outside 0..=1000: {}", self.units))
        } else {
            Ok(())
        }
    }
}
impl Stored for Reservoir {
    fn check_links(&self, id: Id, world: &World) -> Result<(), String> {
        let other = world
            .get::<Reservoir>(entity(world, self.mate)?)
            .ok_or("missing reservoir")?;
        if other.mate != id || id == self.mate {
            return Err("invalid reciprocal link".into());
        }
        Ok(())
    }
}
#[derive(Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Transfer {
    qty: u32,
}
impl Contract for Transfer {
    const NAME: &'static str = "pump.transfer";
    const OWNER: &'static str = OWNER;
    fn validate(&self) -> Result<(), String> {
        if self.qty == 0 {
            Err("zero quantity".into())
        } else {
            Ok(())
        }
    }
}
impl Operation for Transfer {
    const PHASE: Phase = Phase::Start;
    fn apply(self, w: &mut World, e: &Edge) -> Result<Outcome, String> {
        let src = entity(w, e.target)?;
        let mut stock = w.get_mut::<Reservoir>(src).ok_or("missing donor")?;
        if stock.units < self.qty {
            return Ok(Outcome::new("EMPTY"));
        }
        stock.units -= self.qty;
        let mate = stock.mate;
        Ok(Outcome::new("SENT").then(Input::new(e.at, mate, Credit { qty: self.qty })?))
    }
}
#[derive(Serialize, Deserialize, JsonSchema)]
struct Credit {
    qty: u32,
}
impl Contract for Credit {
    const NAME: &'static str = "pump.credit";
    const OWNER: &'static str = OWNER;
}
impl Operation for Credit {
    const PHASE: Phase = Phase::Finish;
    fn apply(self, w: &mut World, e: &Edge) -> Result<Outcome, String> {
        let dst = entity(w, e.target)?;
        let mut stock = w.get_mut::<Reservoir>(dst).ok_or("missing recipient")?;
        stock.units = stock.units.checked_add(self.qty).ok_or("overflow")?;
        Ok(Outcome::new("RECEIVED"))
    }
}
#[derive(Serialize, Deserialize, JsonSchema, Debug, PartialEq)]
struct Balance {
    units: u32,
}
impl Contract for Balance {
    const NAME: &'static str = "pump.balance";
    const OWNER: &'static str = OWNER;
}
impl Observation for Balance {
    fn read(w: &World, actor: Id, id: Id) -> Result<Option<Self>, String> {
        if actor != id {
            return Ok(None);
        }
        Ok(entity(w, id)
            .ok()
            .and_then(|e| w.get::<Reservoir>(e))
            .map(|r| Self { units: r.units }))
    }
}
struct Pump;
impl Plugin for Pump {
    fn build(&self, app: &mut App) {
        app.declare(Module {
            name: OWNER,
            version: 2,
            requires: &[],
            writes: &["pump.reservoir"],
            fields: &[Field {
                path: "pump.reservoir.units",
                units: "item",
                range: "0..=1000",
                writable: true,
            }],
        })
        .stored::<Reservoir>()
        .operation::<Transfer>()
        .operation::<Credit>()
        .observation::<Balance>();
    }
}
fn profile() -> Composition {
    Composition::new(|a| {
        a.add_plugins(Pump);
    })
    .unwrap()
}
fn rows(first: u32, second: u32) -> BTreeMap<Id, Row> {
    [(1, first, 2), (2, second, 1)]
        .into_iter()
        .map(|(id, units, m)| {
            (
                Id(id),
                Row::default()
                    .with(Reservoir {
                        units,
                        mate: Id(m),
                        private_lot: "disallowed".into(),
                    })
                    .unwrap(),
            )
        })
        .collect()
}
fn fixture() -> author::Fixture {
    author::Fixture {
        format: 1,
        modules: profile().manifest().clone(),
        seed: Id(5),
        epoch_us: E,
        entities: rows(60, 90),
        commands: vec![Input::new(E + 1, Id(1), Transfer { qty: 15 }).unwrap()],
    }
}
#[test]
fn causal_round_branch_and_recipient_scoping() {
    let p = profile();
    let mut a = fixture().instantiate(&p).unwrap();
    let saved = a.cut().unwrap();
    let mut b = p
        .restore(author::parse(&serde_json::to_vec(&saved).unwrap()).unwrap())
        .unwrap();
    let mut rejected = a.fork().unwrap();
    assert!(rejected.advance(E + 1, 1).is_err());
    assert_eq!(rejected.cut().unwrap().state, saved.state);
    assert!(rejected.revoke(Id(1)).unwrap());
    assert!(!rejected.step(10).unwrap());
    a.step(2).unwrap();
    b.advance(E + 1, 100).unwrap();
    assert_eq!(a.time(), b.time());
    assert_eq!(a.cut().unwrap().state, b.cut().unwrap().state);
    let facts = a.time().facts();
    assert_eq!(
        (facts[0].round, facts[1].round, facts[1].parent),
        (0, 1, Some(facts[0].id))
    );
    assert_eq!(
        a.observe::<Balance>(Id(1), Id(1)).unwrap(),
        Some(Balance { units: 45 })
    );
    assert!(a.observe::<Balance>(Id(2), Id(1)).unwrap().is_none());
    assert_eq!(
        a.project(Balance::NAME, Id(2), Id(2)).unwrap(),
        Some(json!({"units":105}))
    );
    assert!(a.project(Reservoir::NAME, Id(1), Id(1)).is_err());
    assert_eq!(p.describe().types.len(), 4);
}
#[test]
fn incompatible_content_or_partial_migration_is_not_published() {
    let p = profile();
    let m = fixture().instantiate(&p).unwrap();
    let current = m.cut().unwrap();
    let mut old = current.clone();
    old.manifest.insert(OWNER.into(), 1);
    let f = old.state.bindings.get_mut(Reservoir::NAME).unwrap();
    f.version = 1;
    f.digest = "old".into();
    for row in old.state.entities.values_mut() {
        let obj = row
            .0
            .get_mut(Reservoir::NAME)
            .unwrap()
            .as_object_mut()
            .unwrap();
        let qty = obj.remove("units").unwrap();
        obj.insert("count".into(), qty);
    }
    let earlier = old.manifest.clone();
    assert!(p.restore(old.clone()).is_err());
    assert_eq!(
        p.migrate(old.clone(), &earlier).unwrap().state,
        current.state
    );
    old.state
        .entities
        .get_mut(&Id(1))
        .unwrap()
        .0
        .remove(Reservoir::NAME);
    assert!(p.migrate(old, &earlier).is_err());
    let mut bad = current.clone();
    bad.state.bindings.get_mut(Balance::NAME).unwrap().digest = "still v1".into();
    assert!(p.restore(bad.clone()).is_err());
    assert!(p.migrate(bad, p.manifest()).is_err());
    let mut missing = current.clone();
    missing.state.pending.clear();
    assert!(p.restore(missing).is_err());
    let mut link = current.clone();
    link.state.entities.remove(&Id(2));
    assert!(p.restore(link).is_err());
}
#[test]
fn invalid_edit_does_not_retain_a_partial_mutation() {
    let p = profile();
    let f = fixture();
    let changes = serde_json::from_value(json!([
        {"op":"replace","path":"/entities/1/pump.reservoir/units","value":7},
        {"op":"replace","path":"/commands/0/data/qty","value":0}
    ]))
    .unwrap();
    assert!(f.revise(&p, &changes).is_err());
    let mut m = f.instantiate(&p).unwrap();
    assert!(
        m.submit_all(vec![
            Input::new(E + 2, Id(1), Transfer { qty: 2 }).unwrap(),
            Input::new(E + 3, Id(7), Transfer { qty: 3 }).unwrap()
        ])
        .is_err()
    );
    assert_eq!(m.time().pending().count(), 1);
    let mut n = p.start(Id(4), E, rows(900, 900)).unwrap();
    n.submit(E + 1, Id(1), Transfer { qty: 500 }).unwrap();
    assert!(n.step(10).unwrap_err().contains("outside"));
    assert_eq!(n.time().now(), E);
    assert_eq!(
        n.observe::<Balance>(Id(1), Id(1)).unwrap().unwrap().units,
        900
    );
}
#[test]
fn ambiguous_ownership_fails_before_an_entity_is_created() {
    let r = Composition::new(|a| {
        a.add_plugins(Pump).declare(Module {
            name: "other",
            version: 1,
            requires: &[],
            writes: &["pump.reservoir"],
            fields: &[],
        });
    });
    assert!(r.err().unwrap().contains("ambiguous writer"));
    let r = Composition::new(|a| {
        a.add_plugins(Pump).stored::<Reservoir>();
    });
    assert!(r.err().unwrap().contains("duplicate type"));
}
proptest::proptest! {
    #![proptest_config(proptest::test_runner::Config::with_cases(96))]
    #[test]
    fn replay_conserves_across_random_requests(first in 1u32..500,second in 1u32..500,ask in 1u32..501){
        let p=profile();
        let mut m=p.start(Id(7),E,rows(first,second)).unwrap();
        m.submit(E+40,Id(1),Transfer{qty:ask}).unwrap();
        let mut other=m.fork().unwrap();
        m.advance(E+90,8).unwrap();
        other.advance(E+39,8).unwrap();
        other.step(8).unwrap();
        other.advance(E+90,8).unwrap();
        let value=|i|m.observe::<Balance>(Id(i),Id(i)).unwrap().unwrap().units;
        proptest::prop_assert_eq!(value(1)+value(2),first+second);
        proptest::prop_assert_eq!(other.cut().unwrap().state,m.cut().unwrap().state);
    }
}

/// Queues one action with the outcome as its parent and one with none.
#[derive(Serialize, Deserialize, JsonSchema)]
struct Pair {
    left: u32,
}
impl Contract for Pair {
    const NAME: &'static str = "pair.pair";
    const OWNER: &'static str = "pair";
}
impl Operation for Pair {
    const PHASE: Phase = Phase::Settle;
    fn apply(self, w: &mut World, e: &Edge) -> Result<Outcome, String> {
        let Some(left) = self.left.checked_sub(1) else {
            return Ok(Outcome::new("END"));
        };
        let next = |after| Input::new(e.at + after, e.target, Pair { left });
        defer(w, next(10)?, None)?;
        Ok(Outcome::new("PAIR").then(next(20)?))
    }
}
#[derive(Component, Clone, Default, Serialize, Deserialize, JsonSchema)]
struct Peg {}
impl Contract for Peg {
    const NAME: &'static str = "pair.peg";
    const OWNER: &'static str = "pair";
}
impl Stored for Peg {}
#[test]
fn a_host_learns_which_action_queued_which() {
    let p = Composition::new(|app| {
        app.declare(Module {
            name: "pair",
            version: 1,
            requires: &[],
            writes: &[Peg::NAME],
            fields: &[],
        })
        .stored::<Peg>()
        .operation::<Pair>();
    })
    .unwrap();
    let rows = BTreeMap::from([(Id(1), Row::default().with(Peg {}).unwrap())]);
    let mut m = p.start(Id(7), 0, rows).unwrap();
    let first = m.submit(5, Id(1), Pair { left: 2 }).unwrap();
    assert!(m.queued().is_empty(), "a host queued it");
    m.advance(5, 100).unwrap();
    let pending: Vec<Id> = m.time().pending().map(|e| e.id).collect();
    assert_eq!(pending.len(), 2);
    assert!(pending.iter().all(|id| m.queued()[id] == first));
    // An advance starts again, also when nothing runs in it.
    m.advance(6, 100).unwrap();
    assert!(m.queued().is_empty());
    m.advance(15, 100).unwrap();
    assert_eq!(m.queued().len(), 2);
    assert!(m.queued().values().all(|by| *by == pending[0]));
    // It is not part of a save, and a failed advance leaves nothing of it.
    assert!(m.fork().unwrap().queued().is_empty());
    assert!(m.advance(100, 1).is_err());
    assert!(m.queued().is_empty());
}
