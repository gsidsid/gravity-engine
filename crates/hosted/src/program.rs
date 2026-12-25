//! The server program. A host with its own plugins calls [`main`] and gets all of it.
use crate::*;
use anyhow::{Context, Result, bail, ensure};
use gravity_authority::Domain;
use gravity_composition::{Id, author::Fixture};
use gravity_store::{Journal, Key, connect, inspect};
use gravity_transport::{
    Adapter,
    server::{self, Listeners, Settings},
};
use serde_json::json;
use std::{
    io::Write,
    net::{IpAddr, Ipv4Addr},
};
use tokio::net::TcpListener;

const HELP: &str = "\
Runs one durable world made of plugins. It needs PostgreSQL, see docs/database.md.

Usage: gravity-hosted --start FILE [OPTIONS]

World
  --start FILE            Entities and commands of a new world. An existing world
                          must be opened with the same file. A scenario with a
                          \"setup\" also works.
  --world NAME            World to open or create [plugins]
  --hz N                  Ticks per second of a new world, 1 to 60 [20]
  --describe              Print the plugins, orders and views as JSON and exit
  --verify                Replay the whole journal, report and exit
  --inspect               Report the latest state and exit

Pilots
  --actors N              Pilots the world has room for [2]. Pilot 1 acts as
                          entity 1, and so on.
  --port PORT             Pilot port, 0 picks a free one [8877]
  --listen ADDRESS        Pilot address [127.0.0.1]. Any address that is not
                          loopback also needs --keys and --origin.
  --origin URL            Web page allowed to connect, repeat for more. Replaces
                          the local development pages.
  --keys FILE             JSON object of pilot number to key. Each key has 32 or
                          more characters.

Operator
  --operator-port PORT    Serve /healthz, /readyz and /metrics here, 0 picks a free
                          port. Off unless given.
  --operator-listen ADDRESS
                          Operator address [127.0.0.1]. This listener has no
                          credentials. Keep any other address on a private network.
  --metrics N             Ticks between reports on standard output [3600]
  --help                  Show this text

The server has no TLS. Put a proxy that terminates TLS in front of a public
listener. SIGTERM and Ctrl+C both finish the current commit and exit with status 0.
";

/// A world at tick 0, from a fixture or from a scenario that holds one as `setup`.
pub fn start<P: Plugins>(text: &str, hz: u32, actors: u32) -> Result<Domain<World<P>>> {
    let mut doc: Value = serde_json::from_str(text).context("the start file is not JSON")?;
    if let Some(setup) = doc.get_mut("setup") {
        doc = setup.take();
    }
    let fixture: Fixture = serde_json::from_value(doc).context("unsupported start file")?;
    let plugins = Composition::new(P::install).map_err(anyhow::Error::msg)?;
    ensure!(
        fixture.modules == *plugins.manifest(),
        "the start file is for the plugins {}, this program has {}",
        json!(fixture.modules),
        json!(plugins.manifest())
    );
    ensure!((1..=60).contains(&hz), "--hz must be 1 to 60");
    for actor in 1..=actors {
        ensure!(
            fixture.entities.contains_key(&Id(actor.into())),
            "pilot {actor} needs an entity {actor} in the start file"
        );
    }
    let image = fixture.instantiate(&plugins).and_then(|m| m.cut());
    let world = image.and_then(World::new).map_err(anyhow::Error::msg)?;
    Domain::new(fixture.epoch_us, hz, world).map_err(anyhow::Error::msg)
}

/// Says which plugin or file keeps this program from opening a world it does not match.
async fn explain<P: Plugins>(pool: &sqlx::PgPool, key: &Key, plugins: &Composition) -> Result<()> {
    let saved: Option<Vec<u8>> = sqlx::query_scalar(
        "SELECT state FROM cuts WHERE universe=$1 AND domain=$2 AND state IS NOT NULL
         ORDER BY tick DESC LIMIT 1",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .fetch_optional(pool)
    .await?;
    let Some(saved) = saved else { return Ok(()) };
    let world: Domain<World<P>> =
        gravity_store::decode(&saved).context("this is not a world of plugins")?;
    let found = differences(plugins, world.model.image());
    ensure!(
        found.is_empty(),
        "world {} was made with other plugins: {}",
        key.universe,
        found.join(", ")
    );
    Ok(())
}
fn describe<P: Plugins>(adapter: &Hosted<P>) -> Result<()> {
    let plugins = adapter.plugins();
    let mut line = serde_json::to_value(plugins.describe())?;
    line["rules"] = adapter.rules().into();
    line["content"] = CONTENT.into();
    line["feature"] = FEATURE.into();
    line["orders"] = json!(orders(plugins));
    line["views"] = json!(observations(plugins));
    println!("{line}");
    Ok(())
}

/// Reads the command line and serves the world until it is stopped.
pub fn main<P: Plugins>() -> Result<()> {
    tracing_subscriber::fmt()
        .with_writer(std::io::stderr)
        // Otherwise a closed standard error makes the next log line panic.
        .log_internal_errors(false)
        .init();
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(3)
        .enable_all()
        .build()?;
    runtime.block_on(serve::<P>(std::env::args().skip(1)))
}
/// The same for given arguments and inside a runtime of the caller.
pub async fn serve<P: Plugins>(mut args: impl Iterator<Item = String>) -> Result<()> {
    let local = IpAddr::V4(Ipv4Addr::LOCALHOST);
    let (mut listen, mut port) = (local, 8877u16);
    let (mut operator_listen, mut operator_port) = (None, None);
    let (mut world, mut file, mut hz) = (String::from("plugins"), None, 20u32);
    let (mut verify, mut look) = (false, false);
    let mut origins = vec![];
    // The world is alone in its universe, so it may wait out a short stall.
    let mut settings = Settings {
        recover_stalls: true,
        ..Settings::default()
    };
    let adapter = Hosted::<P>::new()?;
    while let Some(flag) = args.next() {
        let mut value = || {
            args.next()
                .with_context(|| format!("{flag} needs a value, see --help"))
        };
        match flag.as_str() {
            "--help" => {
                print!("{HELP}");
                return Ok(());
            }
            "--describe" => return describe(&adapter),
            "--start" => file = Some(value()?),
            "--world" => world = value()?,
            "--hz" => hz = value()?.parse()?,
            "--verify" => verify = true,
            "--inspect" => look = true,
            "--actors" => settings.actors = value()?.parse()?,
            "--port" => port = value()?.parse()?,
            "--listen" => listen = value()?.parse()?,
            "--origin" => origins.push(value()?),
            "--keys" => {
                settings.keys = serde_json::from_slice(&std::fs::read(value()?)?)?;
                ensure!(
                    !settings.keys.is_empty() && settings.keys.values().all(|v| v.len() >= 32),
                    "--keys needs a key of 32 or more characters for each pilot"
                );
            }
            "--operator-port" => operator_port = Some(value()?.parse::<u16>()?),
            "--operator-listen" => operator_listen = Some(value()?.parse::<IpAddr>()?),
            "--metrics" => settings.metrics_interval = value()?.parse()?,
            _ => bail!("unknown argument {flag}, see --help"),
        }
    }
    let key = Key::new(&world, DOMAIN)?;
    if verify || look {
        let pool = connect().await?;
        explain::<P>(&pool, &key, adapter.plugins()).await?;
        let (_, report) = inspect::<World<P>>(&pool, &key, adapter.rules(), verify).await?;
        println!("{}", serde_json::to_string(&report)?);
        return Ok(());
    }
    ensure!(
        operator_listen.is_none() || operator_port.is_some(),
        "--operator-listen needs --operator-port"
    );
    let operator = operator_port.map(|port| (operator_listen.unwrap_or(local), port));
    if !origins.is_empty() {
        settings.origins = origins;
    } else if !listen.is_loopback() {
        bail!("--listen {listen} needs --origin https://your-site, see --help");
    }
    // Naming an address on the command line is the explicit choice the server asks for.
    settings.public = !listen.is_loopback();
    settings.operator_public = operator.is_some_and(|(ip, _)| !ip.is_loopback());
    settings.check(listen, operator.map(|(ip, _)| ip))?;
    let file = file.context("--start FILE is needed, see --help")?;
    let text = std::fs::read_to_string(&file).with_context(|| format!("cannot read {file}"))?;
    let genesis = start::<P>(&text, hz, settings.actors)?;
    let pool = connect().await?;
    explain::<P>(&pool, &key, adapter.plugins()).await?;
    let listeners = Listeners {
        pilots: TcpListener::bind((listen, port)).await?,
        operator: match operator {
            Some(address) => Some(TcpListener::bind(address).await?),
            None => None,
        },
    };
    let journal = Journal::acquire(pool, key, adapter.rules(), genesis)
        .await
        .with_context(|| {
            format!(
                "cannot open {world}. An existing world needs the start file and --hz it began with"
            )
        })?;
    let mut line = json!({
        "world": world, "domain": DOMAIN, "tick": journal.state().tick,
        "at_us": journal.state().now.to_string(), "fence": journal.fence(),
        "actors": settings.actors, "rules": adapter.rules(), "content": CONTENT,
        "plugins": adapter.plugins().manifest(), "port": listeners.pilots.local_addr()?.port(),
    });
    if let Some(operator) = &listeners.operator {
        line["operator_port"] = operator.local_addr()?.port().into();
    }
    // The world runs on when nobody reads this.
    let _ = writeln!(std::io::stdout(), "{line}");
    server::run(listeners, journal, adapter, settings).await
}
