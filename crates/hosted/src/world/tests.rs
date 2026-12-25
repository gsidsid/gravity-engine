//! A plugin that fails in every way an order can reach. The world must go on, and only
//! the pilot who caused a failure may notice it.
use super::{
    blame::{BUDGET, STEPS},
    *,
};
use crate::depot::{self, Hold, Stock};
use bevy_ecs::prelude::{Component, Local, Query, World as Ecs};
use gravity_authority::{Domain, Effects, Input as Sealed, Order as Request, Session};
use gravity_composition::{
    After, App, Contract, Edge, Module, Operation, Outcome, Plugin, Register, Row, Stored, cancel,
};
use schemars::JsonSchema;

#[derive(Component, Clone, Debug, Serialize, Deserialize, JsonSchema)]
struct Mark {
    link: u64,
    runs: u64,
    /// What this mark got by its place in line, see [`rank`].
    place: u64,
}
impl Default for Mark {
    fn default() -> Self {
        Self {
            link: 1,
            runs: 0,
            place: 0,
        }
    }
}
impl Contract for Mark {
    const OWNER: &'static str = "trap";
    const NAME: &'static str = "trap.mark";
}
impl Stored for Mark {
    fn check_links(&self, _: Id, world: &Ecs) -> Result<(), String> {
        gravity_composition::entity(world, Id(self.link)).map(|_| ())
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema)]
struct Spring {
    #[schemars(with = "String")]
    sender: Id,
    how: String,
}
impl Contract for Spring {
    const OWNER: &'static str = "trap";
    const NAME: &'static str = "trap.spring";
}
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema)]
struct Snap {
    how: String,
}
impl Contract for Snap {
    const OWNER: &'static str = "trap";
    const NAME: &'static str = "trap.snap";
}
fn snap(how: &str, world: &mut Ecs, edge: &Edge) -> Result<Outcome, String> {
    let follow = |at, how: &str| Input::new(at, edge.target, Snap { how: how.into() });
    if let Some(how) = how.strip_prefix("next-") {
        return Ok(Outcome::new("PASSED").then(follow(edge.at, how)?));
    }
    if let Some(left) = how.strip_prefix("chain ") {
        let left: u32 = left.parse().map_err(|_| "chain")?;
        let mut outcome = Outcome::new("LINK");
        if left > 1 {
            outcome = outcome.then(follow(edge.at + 1, &format!("chain {}", left - 1))?);
        }
        return Ok(outcome);
    }
    match how {
        "error" => return Err("broken".into()),
        "panic" => panic!("a trap"),
        "link" => {
            let row = gravity_composition::entity(world, edge.target)?;
            world.get_mut::<Mark>(row).ok_or("no mark")?.link = 99;
        }
        "retire" => {
            gravity_composition::retire(world, edge.target)?;
            return Ok(Outcome::new("RETIRED"));
        }
        "spawn" => {
            let id = gravity_composition::spawn(world)?;
            let row = gravity_composition::entity(world, id)?;
            world.entity_mut(row).insert(Mark::default());
            return Ok(Outcome::new("SPAWNED"));
        }
        "split" => {
            let next = || follow(edge.at + 50_000, how);
            return Ok(Outcome::new("SPLIT").then(next()?).then(next()?));
        }
        "forever" => return Ok(Outcome::new("AGAIN").then(follow(edge.at, how)?)),
        "often" => return Ok(Outcome::new("AGAIN").then(follow(edge.at + 1, how)?)),
        "cancel" => {
            let time = world.resource::<gravity_composition::Timeline>();
            let later = |e: &&Edge| e.at == edge.at && e.phase == Phase::Publish;
            if let Some(id) = time.due.iter().find(later).map(|e| e.id) {
                return cancel(world, id).map(|_| Outcome::new("TRIED"));
            }
        }
        _ => {}
    }
    Ok(Outcome::new("SNAPPED"))
}
impl Operation for Spring {
    const PHASE: Phase = Phase::Start;
    fn apply(self, world: &mut Ecs, edge: &Edge) -> Result<Outcome, String> {
        let follow = |at, how: &str| Input::new(at, edge.target, Snap { how: how.into() });
        if let Some(how) = self.how.strip_prefix("now-") {
            return Ok(Outcome::new("SPRUNG").then(follow(edge.at, how)?));
        }
        if let Some(how) = self.how.strip_prefix("later-") {
            return Ok(Outcome::new("SPRUNG").then(follow(edge.at + 70_000, how)?));
        }
        // "then COUNT DELAY HOW", and "defer" to queue without saying who does.
        if let [way @ ("then" | "defer"), count, delay, how] =
            self.how.splitn(4, ' ').collect::<Vec<_>>()[..]
        {
            let delay: i64 = delay.parse().map_err(|_| "delay")?;
            let mut outcome = Outcome::new("SPRUNG");
            for _ in 0..count.parse().map_err(|_| "count")? {
                let next = follow(edge.at + delay, how)?;
                if way == "defer" {
                    gravity_composition::defer(world, next, None)?;
                } else {
                    outcome = outcome.then(next);
                }
            }
            return Ok(outcome);
        }
        if self.how == "long" {
            return Ok(Outcome::new("SPRUNG").then(follow(edge.at + 10_000_000, "ok")?));
        }
        snap(&self.how, world, edge)
    }
}
impl Operation for Snap {
    const PHASE: Phase = Phase::Settle;
    fn apply(self, world: &mut Ecs, edge: &Edge) -> Result<Outcome, String> {
        snap(&self.how, world, edge)
    }
}
/// Depends on something that is not saved, as a careless plugin would.
fn count(mut runs: Local<u64>, mut marks: Query<&mut Mark>) {
    *runs += 1;
    for mut mark in &mut marks {
        mark.runs = mark.runs.wrapping_mul(3).wrapping_add(*runs) % (1 << 40);
    }
}
/// Depends on the order in which Bevy visits entities, as adding floats would.
fn rank(mut marks: Query<&mut Mark>) {
    for (n, mut mark) in marks.iter_mut().enumerate() {
        mark.place = (mark.place * 10 + n as u64) % 1_000_000_007;
    }
}
struct Trap;
impl Plugin for Trap {
    fn build(&self, app: &mut App) {
        use bevy_ecs::schedule::IntoScheduleConfigs;
        app.declare(Module {
            name: "trap",
            version: 1,
            requires: &[],
            writes: &[Mark::NAME],
            fields: &[],
        })
        .stored::<Mark>()
        .operation::<Spring>()
        .operation::<Snap>()
        .systems("trap", (count, rank).chain().in_set(After(Phase::Settle)));
    }
}
struct Both;
impl Plugins for Both {
    fn install(app: &mut App) {
        app.add_plugins((depot::Install, Trap));
    }
}
const STOCK: u64 = 3;
const MARK: u64 = 4;
fn world() -> Domain<World<Both>> {
    let plugins = Composition::new(Both::install).unwrap();
    let hold = || Row::default().with(Hold { units: 0 }).unwrap();
    let stock = Stock {
        units: 1_000_000,
        capacity: 1_000_000,
        keeper: Id(1),
    };
    let rows = BTreeMap::from([
        (Id(1), hold()),
        (Id(2), hold()),
        (Id(STOCK), Row::default().with(stock).unwrap()),
        (Id(MARK), Row::default().with(Mark::default()).unwrap()),
    ]);
    let image = plugins.start(Id(7), 0, rows).unwrap().cut().unwrap();
    Domain::new(0, 20, World::new(image).unwrap()).unwrap()
}
fn order(actor: Actor, id: &str, target: u64, operation: &str, data: Value) -> Sealed<Order, ()> {
    Sealed::Command(gravity_authority::Request {
        session: Session {
            actor,
            id: "s".into(),
        },
        order: Request {
            id: id.into(),
            slot: Slot {
                entity: target,
                channel: CHANNEL,
            },
            epoch: EPOCH,
            config: CONFIG,
            lease: String::new(),
            expires_us: i64::MAX,
            op: Op::Invoke(Order {
                operation: operation.into(),
                data: data.to_string(),
            }),
        },
        issue: "i".into(),
        rtt_us: 0,
    })
}
fn take(actor: Actor, id: &str) -> Sealed<Order, ()> {
    order(
        actor,
        id,
        STOCK,
        "depot.take",
        serde_json::json!({"units": 1}),
    )
}
fn spring(actor: Actor, id: &str, how: &str) -> Sealed<Order, ()> {
    order(
        actor,
        id,
        MARK,
        "trap.spring",
        serde_json::json!({"how": how}),
    )
}
/// Advances one tick, and again from the saved bytes as a recovery would.
fn tick(world: &mut Domain<World<Both>>, inputs: &[Sealed<Order, ()>]) -> Effects {
    let bytes = gravity_store::encode(world).unwrap();
    let again: Domain<World<Both>> = gravity_store::decode(&bytes).unwrap();
    let (next, effects) = world.propose(inputs).unwrap();
    let (replayed, same) = again.propose(inputs).unwrap();
    assert_eq!(effects, same);
    assert_eq!(
        gravity_store::encode(&next).unwrap(),
        gravity_store::encode(&replayed).unwrap()
    );
    *world = next;
    effects
}
fn outcome<'a>(effects: &'a Effects, id: &str) -> &'a str {
    let mut found = effects.events.iter().filter(|e| e.cause == id);
    let event = found.next().unwrap_or_else(|| panic!("no event for {id}"));
    assert!(found.next().is_none(), "two events for {id}");
    &event.kind
}

#[test]
fn an_order_that_breaks_a_plugin_is_refused_alone() {
    std::panic::set_hook(Box::new(|_| {}));
    for how in [
        "error",
        "panic",
        "link",
        "forever",
        "often",
        "now-error",
        "now-panic",
        "now-link",
    ] {
        let mut world = world();
        let inputs = [take(1, "before"), spring(2, "bad", how), take(1, "after")];
        let effects = tick(&mut world, &inputs);
        let receipts: Vec<_> = effects.receipts.iter().map(|r| &*r.outcome).collect();
        assert_eq!(receipts, ["ACCEPTED"; 3], "{how}");
        assert_eq!(outcome(&effects, "before"), "TAKEN", "{how}");
        assert_eq!(outcome(&effects, "after"), "TAKEN", "{how}");
        if how == "often" {
            // Its first step is harmless. The chain it starts is what must end.
            for _ in 0..3 {
                tick(&mut world, &[]);
            }
            assert_eq!(world.model.image.time.pending().count(), 0);
            continue;
        }
        assert_eq!(outcome(&effects, "bad"), "REFUSED", "{how}");
        // The pilot waits. The other one does not.
        let effects = tick(&mut world, &[take(2, "again"), take(1, "next")]);
        assert_eq!(effects.receipts[0].outcome, "COOLDOWN");
        assert_eq!(outcome(&effects, "next"), "TAKEN");
        for _ in 0..20 {
            tick(&mut world, &[]);
        }
        let effects = tick(&mut world, &[take(2, "later")]);
        assert_eq!(outcome(&effects, "later"), "TAKEN", "{how}");
    }
}
#[test]
fn a_pilot_who_keeps_breaking_a_plugin_waits_longer_each_time() {
    let mut world = world();
    let mut waits = vec![];
    for n in 0..3 {
        let effects = tick(&mut world, &[spring(2, &format!("bad{n}"), "error")]);
        assert_eq!(outcome(&effects, &format!("bad{n}")), "REFUSED");
        // At most one of these is accepted, and it does no harm.
        let accepted = (1..200).find(|i| {
            let effects = tick(&mut world, &[take(2, &format!("try{n}-{i}"))]);
            effects.receipts[0].outcome == "ACCEPTED"
        });
        waits.push(accepted.unwrap());
    }
    assert_eq!(waits, [20, 40, 80]);
}
#[test]
fn an_action_that_fails_later_is_dropped_alone() {
    std::panic::set_hook(Box::new(|_| {}));
    for how in [
        "later-error",
        "later-panic",
        "later-link",
        "later-forever",
        "later-often",
    ] {
        let mut world = world();
        let effects = tick(&mut world, &[spring(2, "trap", how)]);
        assert_eq!(outcome(&effects, "trap"), "SPRUNG");
        // Due between the next two ticks, next to an order of the other pilot.
        for n in 0..4 {
            let id = format!("n{n}");
            let effects = tick(&mut world, &[take(1, &id)]);
            assert_eq!(outcome(&effects, &id), "TAKEN", "{how}");
        }
        assert_eq!(world.model.image.time.pending().count(), 0, "{how}");
    }
}
#[test]
fn a_harmless_action_survives_next_to_one_that_fails() {
    std::panic::set_hook(Box::new(|_| {}));
    let mut world = world();
    let five = serde_json::json!({"units": 5});
    tick(&mut world, &[order(1, "t", STOCK, "depot.take", five)]);
    // Both are due in the same later tick, 10 ms apart, and a panic names nobody.
    let more = serde_json::json!({"units": 3, "after_us": 60_000});
    tick(
        &mut world,
        &[
            order(1, "r", STOCK, "depot.restock", more),
            spring(2, "s", "later-panic"),
        ],
    );
    tick(&mut world, &[]);
    tick(&mut world, &[]);
    assert_eq!(world.model.image.time.pending().count(), 0);
    let stock = &world.model.image.state.entities[&Id(STOCK)].0["depot.stock"];
    assert_eq!(stock["units"], 1_000_000 - 5 + 3);
}
fn count_of(effects: &Effects, kind: &str) -> usize {
    effects.events.iter().filter(|e| e.kind == kind).count()
}
fn waiting(world: &Domain<World<Both>>) -> usize {
    world.model.image.time.pending().count()
}
fn units(world: &Domain<World<Both>>) -> u64 {
    let stock = &world.model.image.state.entities[&Id(STOCK)].0["depot.stock"];
    stock["units"].as_u64().unwrap()
}
#[test]
fn one_pilot_cannot_fill_a_tick_with_delayed_orders() {
    let mut world = world();
    let empty = serde_json::json!({"units": 1000});
    tick(&mut world, &[order(2, "empty", STOCK, "depot.take", empty)]);
    // All for the same instant, 250 at a time, from the keeper.
    let due = 3_000_000;
    let mut ordered = 0;
    for n in 0..20 {
        let after = due - (world.now + 50_000);
        let data = || serde_json::json!({"units": 1, "after_us": after});
        let mut inputs: Vec<_> = (0..250)
            .map(|i| order(1, &format!("r{n}-{i}"), STOCK, "depot.restock", data()))
            .collect();
        inputs.push(take(2, &format!("t{n}")));
        let effects = tick(&mut world, &inputs);
        assert_eq!(outcome(&effects, &format!("t{n}")), "TAKEN");
        ordered += count_of(&effects, "ORDERED");
        if n == 0 {
            // The first ones count, and the pilot learns why the others do not.
            assert_eq!(outcome(&effects, "r0-0"), "ORDERED");
            assert_eq!(outcome(&effects, "r0-63"), "ORDERED");
            assert_eq!(outcome(&effects, "r0-64"), TOO_MANY);
            assert_eq!(count_of(&effects, TOO_MANY), 250 - WAITING);
        }
        assert_eq!(waiting(&world), WAITING);
    }
    assert_eq!(ordered, WAITING);
    let before = units(&world);
    while world.now < due {
        tick(&mut world, &[]);
    }
    // Every accepted delivery arrives, and there is room again.
    assert_eq!(units(&world), before + WAITING as u64);
    assert_eq!(waiting(&world), 0);
    let data = serde_json::json!({"units": 1, "after_us": 1});
    for _ in 0..80 {
        tick(&mut world, &[]);
    }
    let again = order(1, "again", STOCK, "depot.restock", data);
    assert_eq!(outcome(&tick(&mut world, &[again]), "again"), "ORDERED");
}
#[test]
fn a_crowd_leaves_every_pilot_a_share() {
    let mut world = world();
    let long = |actor: Actor, n: usize| spring(actor, &format!("l{actor}-{n}"), "long");
    for group in 0..4 {
        let from = 10 + group * 4;
        let many = (from..from + 4).flat_map(|actor| (0..WAITING).map(move |n| long(actor, n)));
        tick(&mut world, &many.collect::<Vec<_>>());
    }
    assert_eq!(waiting(&world), CROWDED);
    let late: Vec<_> = (0..6).map(|n| long(99, n)).collect();
    let effects = tick(&mut world, &late);
    assert_eq!(count_of(&effects, "SPRUNG"), SHARE);
    assert_eq!(count_of(&effects, TOO_MANY), 2);
    // An order that leaves nothing waiting is not affected.
    let effects = tick(&mut world, &[take(1, "take"), long(1, 0)]);
    assert_eq!(outcome(&effects, "take"), "TAKEN");
    assert_eq!(outcome(&effects, "l1-0"), "SPRUNG");
}
#[test]
fn an_action_that_multiplies_stays_within_the_limit_of_its_pilot() {
    let mut world = world();
    tick(&mut world, &[spring(2, "s", "split")]);
    for n in 0..12 {
        let id = format!("t{n}");
        let effects = tick(&mut world, &[take(1, &id)]);
        assert_eq!(outcome(&effects, &id), "TAKEN");
        assert!(waiting(&world) <= WAITING);
    }
    assert_eq!(waiting(&world), WAITING);
}
fn marks(world: &Domain<World<Both>>) -> usize {
    let rows = world.model.image.state.entities.values();
    rows.filter(|row| row.0.contains_key(Mark::NAME)).count()
}
/// A delivery of pilot 1 that arrives this long after the next tick.
fn delivery(world: &mut Domain<World<Both>>, after_us: i64) -> Sealed<Order, ()> {
    let five = serde_json::json!({"units": 5});
    tick(world, &[order(1, "room", STOCK, "depot.take", five)]);
    let data = serde_json::json!({"units": 5, "after_us": after_us});
    order(1, "delivery", STOCK, "depot.restock", data)
}
#[test]
fn failing_actions_of_one_pilot_leave_the_others_alone() {
    std::panic::set_hook(Box::new(|_| {}));
    for (count, how) in [
        (1, "error"),
        (12, "error"),
        (40, "error"),
        (1, "panic"),
        (40, "panic"),
        (12, "next-error"),
        (3, "often"),
    ] {
        // At the same instant, and 10 ms before the failures in the same tick.
        for earlier in [0, 10_000] {
            let mut world = world();
            let good = delivery(&mut world, 120_000 - earlier);
            let bad = spring(2, "bad", &format!("then {count} 120000 {how}"));
            let effects = tick(&mut world, &[good, bad]);
            assert_eq!(outcome(&effects, "bad"), "SPRUNG");
            assert_eq!(outcome(&effects, "delivery"), "ORDERED");
            tick(&mut world, &[]);
            tick(&mut world, &[]);
            assert_eq!(units(&world), 1_000_000 - 5);
            let effects = tick(&mut world, &[take(1, "same")]);
            let case = format!("{count} {how} {earlier}");
            assert_eq!(units(&world), 1_000_000 - 1, "{case}");
            assert_eq!(outcome(&effects, "same"), "TAKEN", "{case}");
            assert_eq!(waiting(&world), 0, "{case}");
            // Only the one who caused it waits, for a second.
            let effects = tick(&mut world, &[take(2, "two"), take(1, "one")]);
            assert_eq!(effects.receipts[0].outcome, "COOLDOWN", "{case}");
            assert_eq!(outcome(&effects, "one"), "TAKEN", "{case}");
            assert_eq!(world.model.cooling[&2].wait, COOLDOWN_US, "{case}");
        }
    }
}
#[test]
fn one_failing_action_does_not_take_the_pilots_others_along() {
    let mut world = world();
    let inputs = [
        spring(2, "bad", "then 1 70000 error"),
        spring(2, "good", "then 3 70000 spawn"),
    ];
    tick(&mut world, &inputs);
    tick(&mut world, &[]);
    tick(&mut world, &[]);
    assert_eq!(marks(&world), 1 + 3);
    assert!(world.model.cooling.contains_key(&2));
}
#[test]
fn one_pilot_of_many_is_found() {
    std::panic::set_hook(Box::new(|_| {}));
    for (bad, how) in [
        (10, "then 2 70000 panic"),
        (99, "then 2 70000 panic"),
        (249, "then 2 70000 panic"),
        (99, "then 9 70000 error"),
        (99, "now-panic"),
    ] {
        let mut world = world();
        let good = |actor| spring(actor, &format!("g{actor}"), "then 1 70000 spawn");
        let mut inputs: Vec<_> = (10..250).filter(|a| *a != bad).map(good).collect();
        inputs.push(spring(bad, "bad", how));
        tick(&mut world, &inputs);
        // Orders in the tick of the failure are not harmed either.
        tick(&mut world, &[]);
        let effects = tick(&mut world, &[take(1, "take"), take(2, "also")]);
        assert_eq!(count_of(&effects, "TAKEN"), 2);
        assert_eq!(marks(&world), 1 + 239, "{bad} {how}");
        let waits: Vec<_> = world.model.cooling.keys().copied().collect();
        assert_eq!(waits, [bad], "{how}");
    }
}
#[test]
fn many_pilots_with_many_failing_actions_are_all_found() {
    let mut world = world();
    let good = delivery(&mut world, 70_000);
    let bad = |actor| spring(actor, &format!("b{actor}"), "then 40 70000 error");
    let mut inputs: Vec<_> = (10..20).map(bad).collect();
    inputs.push(good);
    tick(&mut world, &inputs);
    for _ in 0..2 {
        tick(&mut world, &[]);
    }
    assert_eq!(units(&world), 1_000_000);
    assert!(world.model.cooling.keys().copied().eq(10..20));
}
/// The numbers in docs/hosted-worlds.md: how many pilots may break a plugin in the same
/// tick before an innocent order is refused with theirs.
#[test]
fn the_guide_says_how_many_can_be_found() {
    std::panic::set_hook(Box::new(|_| {}));
    let harmed = |others: u32, bad: u32, how: &str| {
        let mut world = world();
        let ok = (0..others).map(|n| spring(10 + n, &format!("ok{n}"), "ok"));
        let bad = (0..bad).map(|n| spring(1000 + n, &format!("bad{n}"), how));
        let effects = tick(&mut world, &ok.chain(bad).collect::<Vec<_>>());
        let refused = count_of(&effects, "SNAPPED") < others as usize;
        // Even then the innocent need not wait.
        assert!(world.model.cooling.keys().all(|actor| *actor >= 1000));
        refused
    };
    for (others, most, how) in [
        (240, 3, "now-panic"),
        (240, 3, "now-forever"),
        (1, 7, "now-panic"),
        (200, 24, "error"),
    ] {
        assert!(!harmed(others, most, how), "{others} {most} {how}");
        assert!(harmed(others, most + 1, how), "{others} {most} {how}");
    }
}
#[test]
fn innocent_pilots_keep_playing_while_four_others_break_plugins() {
    std::panic::set_hook(Box::new(|_| {}));
    let mut world = world();
    let bad = [50, 100, 150, 1000];
    let (mut lost, mut last) = (0, 0);
    // Three seconds, in which the four try again in every tick.
    for n in 0..60 {
        let mut inputs: Vec<_> = (10..160)
            .filter(|actor| !bad.contains(actor))
            .map(|actor| spring(actor, &format!("ok{n}-{actor}"), "ok"))
            .collect();
        let good = inputs.len();
        inputs.extend(bad.map(|actor| spring(actor, &format!("bad{n}-{actor}"), "now-panic")));
        let effects = tick(&mut world, &inputs);
        let receipts = effects.receipts.iter().take(good);
        assert!(receipts.into_iter().all(|r| r.outcome == "ACCEPTED"), "{n}");
        if count_of(&effects, "SNAPPED") < good {
            (lost, last) = (lost + 1, n);
        }
        assert!(world.model.cooling.keys().all(|actor| bad.contains(actor)));
    }
    // They lose an order when all four fail at once. Then the four no longer meet.
    assert!(lost <= 2, "{lost} ticks, the last one {last}");
    assert_eq!(world.model.cooling.len(), 4);
}
#[test]
fn a_pilot_who_fails_with_orders_and_actions_is_removed_alone() {
    std::panic::set_hook(Box::new(|_| {}));
    let mut world = world();
    let good = delivery(&mut world, 70_000);
    tick(&mut world, &[good, spring(2, "bad", "then 3 70000 panic")]);
    tick(&mut world, &[]);
    let inputs = [take(1, "one"), spring(2, "worse", "now-panic")];
    let effects = tick(&mut world, &inputs);
    assert_eq!(outcome(&effects, "one"), "TAKEN");
    assert_eq!(outcome(&effects, "worse"), "REFUSED");
    assert_eq!(units(&world), 1_000_000 - 1);
    // An order that works is kept when only a waiting action fails.
    let mut world = self::world();
    tick(&mut world, &[spring(2, "bad", "then 3 70000 panic")]);
    tick(&mut world, &[]);
    let effects = tick(&mut world, &[take(1, "one"), take(2, "two")]);
    assert_eq!(count_of(&effects, "TAKEN"), 2);
    assert_eq!(world.model.cooling.len(), 1);
}
#[test]
fn one_pilot_cannot_use_up_a_tick() {
    // As many as one may have, and one more.
    for (count, fits) in [(STEPS, true), (STEPS + 1, false)] {
        let mut world = world();
        let good = delivery(&mut world, 70_000);
        let much = spring(2, "much", &format!("then 1 70000 chain {count}"));
        tick(&mut world, &[good, much]);
        for _ in 0..2 {
            tick(&mut world, &[]);
        }
        assert_eq!(units(&world), 1_000_000);
        assert_eq!(world.model.cooling.is_empty(), fits, "{count}");
    }
    // Together they need too much. The one who needs most goes, not the last one.
    let mut world = world();
    let good = delivery(&mut world, 70_000);
    let mut inputs = vec![good];
    for (actor, count) in [(2, 900), (10, 900), (11, 1000), (12, 900), (13, 900)] {
        let how = format!("then 1 70000 chain {count}");
        inputs.push(spring(actor, &format!("m{actor}"), &how));
    }
    inputs.push(spring(14, "little", "then 1 70000 spawn"));
    tick(&mut world, &inputs);
    for _ in 0..2 {
        tick(&mut world, &[]);
    }
    assert_eq!(units(&world), 1_000_000);
    assert_eq!(marks(&world), 2);
    let waits: Vec<_> = world.model.cooling.keys().copied().collect();
    assert_eq!(waits, [11]);
}
#[test]
fn actions_queued_without_a_parent_count_too() {
    let mut world = world();
    for n in 0..4 {
        let id = format!("d{n}");
        let effects = tick(&mut world, &[spring(2, &id, "defer 200 9000000 ok")]);
        if n == 0 {
            assert_eq!(outcome(&effects, &id), TOO_MANY);
        } else {
            assert_eq!(effects.receipts[0].outcome, "COOLDOWN");
        }
        assert_eq!(waiting(&world), 0);
    }
    // Two pilots, up to the limit of each, and the owner of every action is known.
    let half = |actor, id: &str| spring(actor, id, "defer 32 9000000 ok");
    let inputs = [half(10, "a"), half(10, "b"), half(10, "c"), half(11, "d")];
    let effects = tick(&mut world, &inputs);
    assert_eq!(count_of(&effects, "SPRUNG"), 3);
    assert_eq!(outcome(&effects, "c"), TOO_MANY);
    assert_eq!(world.model.owners.len(), 96);
    // Their failures count for the pilot as well.
    let mut world = self::world();
    let good = delivery(&mut world, 70_000);
    let bad = spring(2, "bad", "defer 40 70000 error");
    tick(&mut world, &[good, bad]);
    for _ in 0..2 {
        tick(&mut world, &[]);
    }
    assert_eq!(units(&world), 1_000_000);
    assert!(world.model.cooling.contains_key(&2));
}
#[test]
fn failing_actions_of_nobody_leave_the_pilots_alone() {
    std::panic::set_hook(Box::new(|_| {}));
    for (count, how) in [(3, "error"), (60, "error"), (3, "panic"), (3, "often")] {
        let mut world = world();
        let good = delivery(&mut world, 70_000);
        let mut machine = world.model.machine().unwrap();
        let bad = Input::new(world.now + 120_000, Id(MARK), Snap { how: how.into() });
        let bad = bad.unwrap();
        machine.submit_all(vec![bad; count]).unwrap();
        world.model.image = Arc::new(machine.cut().unwrap());
        tick(&mut world, &[good]);
        for _ in 0..2 {
            tick(&mut world, &[]);
        }
        assert_eq!(units(&world), 1_000_000, "{count} {how}");
        assert_eq!(waiting(&world), 0, "{count} {how}");
        assert!(world.model.cooling.is_empty());
    }
}
#[test]
fn many_failures_in_one_tick_end() {
    std::panic::set_hook(Box::new(|_| {}));
    let mut world = world();
    let bad: Vec<_> = (10..60)
        .map(|n| spring(n, &format!("b{n}"), "now-panic"))
        .collect();
    let effects = tick(&mut world, &bad);
    assert!(effects.events.iter().all(|e| e.kind == "REFUSED"));
    assert_eq!(effects.events.len(), 50);
    let good = tick(&mut world, &[take(1, "good")]);
    assert_eq!(outcome(&good, "good"), "TAKEN");
}
#[test]
fn a_restored_world_visits_entities_in_the_same_order() {
    let mut world = world();
    // The same orders on a machine that is never restored.
    let mut running = world.model.machine().unwrap();
    let mut step = |world: &mut Domain<World<Both>>, how: &str, target: u64| {
        let data = serde_json::json!({"how": how});
        let id = format!("{how}{target}-{}", world.tick);
        // `tick` compares the world with one restored from its saved bytes.
        let effects = tick(world, &[order(2, &id, target, "trap.spring", data.clone())]);
        assert_ne!(outcome(&effects, &id), "REFUSED");
        let mut data = data;
        data["sender"] = "2".into();
        let input = Input {
            at_us: world.now,
            target: Id(target),
            operation: "trap.spring".into(),
            data,
        };
        running.submit_all(vec![input]).unwrap();
        running.advance(world.now, BUDGET).unwrap();
        running.cut().unwrap()
    };
    let places = |image: &Snapshot| -> BTreeMap<u64, Value> {
        let entities = image.state.entities.iter();
        let marked = entities.filter_map(|(id, row)| Some((id.0, row.0.get(Mark::NAME)?)));
        marked
            .map(|(id, mark)| (id, mark["place"].clone()))
            .collect()
    };
    for _ in 0..5 {
        step(&mut world, "spawn", MARK);
    }
    let first = *places(&world.model.image).keys().nth(1).unwrap();
    step(&mut world, "retire", first);
    step(&mut world, "spawn", MARK);
    let left = step(&mut world, "ok", MARK);
    let saved = places(&world.model.image);
    assert_eq!(saved.len(), 6);
    // A machine that was never restored must agree with them.
    assert_eq!(saved, places(&left));
}
#[test]
fn a_missing_target_and_a_wrong_one_look_the_same() {
    let mut world = world();
    let data = || serde_json::json!({"units": 1});
    let wrong = tick(&mut world, &[order(1, "x", MARK, "depot.take", data())]);
    let missing = tick(&mut world, &[order(2, "x", 77, "depot.take", data())]);
    assert_eq!(wrong.receipts[0].outcome, missing.receipts[0].outcome);
    assert_eq!(outcome(&wrong, "x"), outcome(&missing, "x"));
    let next = tick(&mut world, &[take(1, "y"), take(2, "y")]);
    assert_eq!(next.receipts[0].outcome, next.receipts[1].outcome);
}
#[test]
fn a_recorded_order_cannot_name_its_sender_or_use_an_internal_operation() {
    let mut world = world();
    let forged = serde_json::json!({"units": 1, "sender": "1"});
    let effects = tick(
        &mut world,
        &[
            order(2, "forged", STOCK, "depot.take", forged),
            order(
                2,
                "inner",
                STOCK,
                "depot.deliver",
                serde_json::json!({"units": 1}),
            ),
        ],
    );
    let receipts: Vec<_> = effects.receipts.iter().map(|r| &*r.outcome).collect();
    assert_eq!(receipts, ["MALFORMED", "FORBIDDEN"]);
    assert!(effects.events.is_empty());
}
#[test]
fn old_outcomes_are_forgotten_and_waiting_actions_keep_theirs() {
    let mut world = world();
    let delay = serde_json::json!({"units": 1, "after_us": 1_000_000});
    tick(
        &mut world,
        &[order(1, "more", STOCK, "depot.restock", delay)],
    );
    let mut most = 0;
    for n in 0..30 {
        let many: Vec<_> = (0..256).map(|i| take(1, &format!("o{n}-{i}"))).collect();
        tick(&mut world, &many);
        most = most.max(world.model.image.time.facts().len());
    }
    assert!((1000..1400).contains(&most), "{most} outcomes kept");
    let image = &world.model.image;
    assert_eq!(image.time.pending().count(), 0, "the delivery arrived");
    let stock = &image.state.entities[&Id(STOCK)].0["depot.stock"];
    assert_eq!(stock["units"], 1_000_000 - 30 * 256 + 1);
}
#[test]
fn another_set_of_plugins_refuses_the_world_by_name() {
    struct Alone;
    impl Plugins for Alone {
        fn install(app: &mut App) {
            app.add_plugins(depot::Install);
        }
    }
    let bytes = gravity_store::encode(&world()).unwrap();
    let other: Domain<World<Alone>> = gravity_store::decode(&bytes).unwrap();
    assert_eq!(other.validate().unwrap_err(), "plugin trap is missing");
    let one = Composition::new(Alone::install).unwrap();
    let two = Composition::new(Both::install).unwrap();
    assert_ne!(rules(&one), rules(&two));
}
