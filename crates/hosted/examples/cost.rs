//! What a tick costs, through the real journal. Give it the numbers of entities:
//! `apps/host/disposable.sh cargo run --release -p gravity-hosted --example cost -- 1000`
use gravity_authority::{Domain, Input, Op, Order as Request, Session, Slot};
use gravity_composition::App;
use gravity_hosted::{CHANNEL, CONFIG, EPOCH, Order, Plugins, World, depot, start};
use gravity_store::{Journal, Key, connect};
use serde_json::json;
use std::time::Instant;

struct Installed;
impl Plugins for Installed {
    fn install(app: &mut App) {
        app.add_plugins(depot::Install);
    }
}
fn take(actor: u32, id: String, target: u64) -> Input<Order, ()> {
    Input::Command(gravity_authority::Request {
        session: Session {
            actor,
            id: "s".into(),
        },
        order: Request {
            id,
            slot: Slot {
                entity: target,
                channel: CHANNEL,
            },
            epoch: EPOCH,
            config: CONFIG,
            lease: String::new(),
            expires_us: i64::MAX,
            op: Op::Invoke(Order {
                operation: "depot.take".into(),
                data: json!({"units": 1}).to_string(),
            }),
        },
        issue: "i".into(),
        rtt_us: 0,
    })
}
/// A world of stocks with deliveries that all arrive in tick 61.
fn world(count: u64, waiting: u64) -> anyhow::Result<Domain<World<Installed>>> {
    let mut entities = json!({"1": {"depot.hold": {"units": 0}}});
    for id in 2..=count {
        let stock = json!({"units": 1000000, "capacity": 1000000, "keeper": "1"});
        entities[id.to_string()] = json!({"depot.stock": stock});
    }
    let delivery = |n: u64| {
        json!({"at_us": "3050000", "target": (2 + n % (count - 1)).to_string(),
            "operation": "depot.deliver", "data": {"units": 1}})
    };
    let commands: Vec<_> = (0..waiting).map(delivery).collect();
    let file = json!({"format": 1, "modules": {"depot": 1}, "seed": "7",
        "epoch_us": "0", "entities": entities, "commands": commands});
    start::<Installed>(&file.to_string(), 20, 1)
}
#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let pool = connect().await?;
    for count in std::env::args().skip(1) {
        let count: u64 = count.parse()?;
        let (key, start) = (Key::new(&format!("cost{count}"), "main")?, world(count, 0)?);
        let mut journal = Journal::acquire(pool.clone(), key, "cost", start).await?;
        // Quiet ticks, a full batch, and batches with orders that break a plugin.
        for (name, good, bad) in [
            ("quiet", 0, 0),
            ("32 orders", 32, 0),
            ("one bad", 32, 1),
            ("40 bad", 32, 40),
        ] {
            let (mut simulation, mut storage) = (vec![], vec![]);
            for n in 0..60 {
                let id = |kind: &str, i: u32| format!("{name}-{n}-{kind}{i}").replace(' ', "_");
                let mut inputs: Vec<_> = (0..good)
                    .map(|i| take(1, id("g", i), 2 + u64::from(i) % (count - 1)))
                    .collect();
                // A pilot without a hold fails inside the plugin. A new one every time,
                // because each then has to wait.
                inputs.extend((0..bad).map(|i| take(2 + n * bad + i, id("b", i), 2)));
                let (_, timing) = journal.commit_timed(&inputs).await?;
                simulation.push(timing.simulation_us);
                storage.push(timing.storage_us);
            }
            for v in [&mut simulation, &mut storage] {
                v.sort_unstable();
            }
            println!(
                "{}",
                json!({"entities": count, "case": name, "ticks": 60,
                    "simulation_us": {"p50": simulation[30], "p95": simulation[57]},
                    "storage_us": {"p50": storage[30], "p95": storage[57]}})
            );
        }
        // The most that a full server's pilots can have waiting, all due in one tick.
        let waiting = 2048;
        let mut world = world(count, waiting)?;
        let mut spent = vec![];
        for _ in 0..61 {
            let began = Instant::now();
            world = world.propose(&[]).map_err(anyhow::Error::msg)?.0;
            spent.push(began.elapsed().as_micros() as u64);
        }
        let due = spent.pop();
        spent.sort_unstable();
        println!(
            "{}",
            json!({"entities": count, "case": "quiet", "waiting": waiting, "ticks": 60,
                "simulation_us": {"p50": spent[30], "p95": spent[57]}, "all_due_us": due})
        );
    }
    Ok(())
}
