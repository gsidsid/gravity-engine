use anyhow::{Context, Result, bail, ensure};
use gravity_fleet::{Access, Fleet};
use gravity_store::{Journal, Key, connect};
use gravity_transport::server::{self, Listeners, Settings};
use gravity_universe::{DOMAIN, Orbital, RULES, build_world};
use serde_json::json;
use std::{
    io::Write,
    net::{IpAddr, Ipv4Addr},
};
use tokio::net::TcpListener;

const HELP: &str = "\
Runs one durable world. ./gravity world starts it with a private local database.
For a managed database see docs/database.md.

Usage: gravity-universe [OPTIONS]

World
  --world NAME            World to open or create [local]
  --profile NAME          fleet, physical or mixed [fleet]
  --blueprint FILE        Authored world, needs --profile physical
  --damage                Hits and heat wear ships down part by part, instead of
                          one failure for the whole ship. Needs --profile physical
                          or mixed. The world must have been created with it.
  --actors N              Pilots the world has room for [2]
  --isolated              Pilots control their own craft only
  --verify                Replay the whole journal, report and exit
  --inspect               Report the latest state and exit

Pilots
  --port PORT             Pilot port, 0 picks a free one [8877]
  --listen ADDRESS        Pilot address [127.0.0.1]. Any address that is not
                          loopback also needs --keys and --origin.
  --origin URL            Web page allowed to connect, repeat for more. Replaces
                          the local development pages. Use https://host[:port],
                          which also needs --keys, or http on this machine.
  --keys FILE             JSON object of pilot number to key. Each key has 32 or
                          more characters.

Operator
  --operator-port PORT    Serve /healthz, /readyz and /metrics here, 0 picks a free
                          port. Off unless given.
  --operator-listen ADDRESS
                          Operator address [127.0.0.1]. This listener has no
                          credentials. Keep any other address on a private network.
  --metrics N             Ticks between reports on standard output [3600]
  --measure FROM TO       Report timings for these ticks
  --stop-at TICK          Stop after this tick
  --recover-stalls        Hold the world through a short stall instead of stopping.
                          The whole world then has one clock, as with the next
                          flag.
  --one-clock             Never give a heavy fight a slower clock of its own. The
                          whole world slows instead. Physical worlds only.
  --help                  Show this text

The server has no TLS. Put a proxy that terminates TLS in front of a public
listener, and let it limit the connections and requests of each address. The
server keeps places for pilots apart from connections without a grant, but only
a proxy can hold off a flood that is faster than a pilot can join. SIGTERM and
Ctrl+C both finish the current commit, deliver committed events and exit with
status 0.
";

fn value(args: &mut impl Iterator<Item = String>, flag: &str) -> Result<String> {
    args.next()
        .with_context(|| format!("{flag} needs a value, see --help"))
}
async fn bind(address: (IpAddr, u16), operator: Option<(IpAddr, u16)>) -> Result<Listeners> {
    Ok(Listeners {
        pilots: TcpListener::bind(address).await?,
        operator: match operator {
            Some(address) => Some(TcpListener::bind(address).await?),
            None => None,
        },
    })
}
/// The line a supervisor reads to learn which ports were picked.
fn announce(mut line: serde_json::Value, listeners: &Listeners, settings: &Settings) -> Result<()> {
    if let Some(ms) = settings.test_limit() {
        line["test_stall_ms"] = ms.into();
    }
    line["port"] = listeners.pilots.local_addr()?.port().into();
    if let Some(operator) = &listeners.operator {
        line["operator_port"] = operator.local_addr()?.port().into();
    }
    // The world runs on when nobody reads this.
    let _ = writeln!(std::io::stdout(), "{line}");
    Ok(())
}

/// Everything that starts a combined world, whatever its rules.
#[cfg(feature = "physical")]
struct Run {
    key: Key,
    name: String,
    /// Read the world and exit. True replays the whole journal.
    read_only: Option<bool>,
    pilots: (IpAddr, u16),
    operator: Option<(IpAddr, u16)>,
    settings: Settings,
}
#[cfg(feature = "physical")]
impl Run {
    async fn combined<W, A>(
        self,
        adapter: A,
        initial: impl FnOnce() -> Result<gravity_authority::Domain<gravity_coupling::Space<W>>>,
    ) -> Result<()>
    where
        W: gravity_coupling::damage::Wear,
        A: gravity_transport::Adapter<Simulation = gravity_coupling::Space<W>>,
    {
        use gravity_universe::physical::report;
        let (rules, name, settings) = (adapter.rules(), self.name, self.settings);
        let pool = connect().await?;
        if let Some(full) = self.read_only {
            let (d, audit) = gravity_store::inspect(&pool, &self.key, rules, full).await?;
            println!("{}", json!({"history":audit,"balance":report::<W>(&d)?}));
            return Ok(());
        }
        let listeners = bind(self.pilots, self.operator).await?;
        let journal = Journal::acquire(pool, self.key, rules, initial()?).await?;
        announce(
            json!({"world":name,"domain":DOMAIN,"tick":journal.state().tick,
            "at_us":journal.state().now.to_string(),"fence":journal.fence(),"actors":settings.actors,"rules":rules,
            "content":adapter.content(),"balance":report(journal.state())?}),
            &listeners,
            &settings,
        )?;
        server::run(listeners, journal, adapter, settings).await
    }
}

#[tokio::main(worker_threads = 3)]
async fn main() -> Result<()> {
    tracing_subscriber::fmt()
        .with_writer(std::io::stderr)
        // Otherwise a closed standard error makes the next log line panic.
        .log_internal_errors(false)
        .init();
    let mut args = std::env::args().skip(1);
    let mut world = String::from("local");
    let local = IpAddr::V4(Ipv4Addr::LOCALHOST);
    let (mut listen, mut port) = (local, 8877u16);
    let (mut operator_listen, mut operator_port) = (None, None);
    let mut origins = vec![];
    let mut settings = Settings::default();
    let mut access = Access::SharedService;
    let mut verify = false;
    let mut profile = String::from("fleet");
    let mut inspect = false;
    let mut blueprint = None;
    let mut explicit_actors = false;
    let mut damage = false;
    while let Some(flag) = args.next() {
        match flag.as_str() {
            "--recover-stalls" => settings.recover_stalls = true,
            "--one-clock" => settings.regions = false,
            "--world" => world = args.next().unwrap_or_default(),
            "--help" => {
                print!("{HELP}");
                return Ok(());
            }
            "--port" => port = args.next().unwrap_or_default().parse()?,
            "--listen" => listen = value(&mut args, "--listen")?.parse()?,
            "--origin" => origins.push(value(&mut args, "--origin")?),
            "--operator-port" => {
                operator_port = Some(value(&mut args, "--operator-port")?.parse::<u16>()?)
            }
            "--operator-listen" => {
                operator_listen = Some(value(&mut args, "--operator-listen")?.parse::<IpAddr>()?)
            }
            "--damage" => damage = true,
            "--isolated" => access = Access::Isolated,
            "--actors" => {
                settings.actors = args.next().unwrap_or_default().parse()?;
                explicit_actors = true;
            }
            "--blueprint" => blueprint = Some(args.next().unwrap_or_default()),
            "--measure" => {
                settings.measure = Some((
                    args.next().unwrap_or_default().parse()?,
                    args.next().unwrap_or_default().parse()?,
                ))
            }
            "--metrics" => settings.metrics_interval = args.next().unwrap_or_default().parse()?,
            "--stop-at" => settings.stop_at_tick = Some(args.next().unwrap_or_default().parse()?),
            "--keys" => {
                settings.keys =
                    serde_json::from_slice(&std::fs::read(args.next().unwrap_or_default())?)?;
                ensure!(
                    !settings.keys.is_empty() && settings.keys.values().all(|v| v.len() >= 32),
                    "missing local credentials"
                );
            }
            "--verify" => verify = true,
            "--inspect" => inspect = true,
            "--profile" => profile = args.next().unwrap_or_default(),
            _ => bail!("unknown argument {flag}, see --help"),
        }
    }
    settings.read_test_limit()?;
    ensure!(
        blueprint.is_none() || profile == "physical",
        "--blueprint requires --profile physical"
    );
    ensure!(
        !damage || profile != "fleet",
        "--damage requires --profile physical or mixed"
    );
    let _ = explicit_actors;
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
    if !(verify || inspect) {
        settings.check(listen, operator.map(|(ip, _)| ip))?;
    }
    let key = Key::new(&world, DOMAIN)?;
    if profile != "fleet" {
        #[cfg(not(feature = "physical"))]
        bail!("build with --features physical to start a combined profile");
        #[cfg(feature = "physical")]
        {
            use gravity_universe::physical::{Combined, Worn};
            ensure!(
                matches!(profile.as_str(), "physical" | "mixed"),
                "unsupported profile"
            );
            let (adapter, genesis) = if let Some(path) = blueprint {
                #[cfg(not(feature = "workshop"))]
                {
                    let _ = path;
                    bail!("build with --features workshop to start authored content")
                }
                #[cfg(feature = "workshop")]
                {
                    let built = gravity_workshop::Blueprint::load(std::path::Path::new(&path))
                        .and_then(|doc| doc.compile(access))
                        .map_err(anyhow::Error::msg)?;
                    ensure!(
                        !explicit_actors || built.actors == settings.actors,
                        "actor count disagrees with blueprint"
                    );
                    settings.actors = built.actors;
                    (Combined::authored(&built.physics)?, Some(built.world))
                }
            } else {
                (Combined::new(profile == "mixed"), None)
            };
            let actors = settings.actors;
            let content = adapter.clone();
            let world_id = world;
            let world = move || match genesis {
                Some(d) => Ok(d),
                None => content.model(actors, access),
            };
            let run = Run {
                key,
                name: world_id,
                read_only: (verify || inspect).then_some(verify),
                pilots: (listen, port),
                operator,
                settings,
            };
            return if damage {
                run.combined(Worn::new(adapter), || Worn::initial(world()?))
                    .await
            } else {
                run.combined(adapter, world).await
            };
        }
    }
    let pool = connect().await?;
    if verify || inspect {
        let (_, report) = gravity_store::inspect::<Fleet>(&pool, &key, RULES, verify).await?;
        println!("{}", serde_json::to_string(&report)?);
        return Ok(());
    }
    let listeners = bind((listen, port), operator).await?;
    let journal = Journal::acquire(pool, key, RULES, build_world(settings.actors, access)?).await?;
    announce(
        json!({"world":world,"domain":DOMAIN,"tick":journal.state().tick,
        "at_us":journal.state().now.to_string(),"fence":journal.fence(),"actors":settings.actors,"rules":RULES}),
        &listeners,
        &settings,
    )?;
    server::run(listeners, journal, Orbital, settings).await
}
