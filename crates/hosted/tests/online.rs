//! The shipped server, a private database and real sockets. Run it with
//! `apps/host/disposable.sh cargo test --release -p gravity-hosted --test online -- --ignored`.
use anyhow::{Context, Result, ensure};
use gravity_composition::{App, Contract, Module, Register};
use gravity_hosted::{CHANNEL, CONFIG, DOMAIN, EPOCH, FEATURE, Plugins, depot::*};
use gravity_transport::{
    ORIGIN,
    client::Client,
    wire::{self, command::Op, packet::Body},
};
use serde_json::{Value, json};
use std::{
    io::{BufRead, BufReader, Read, Write},
    net::TcpStream,
    path::{Path, PathBuf},
    process::{Child, ChildStdout, Command, Output, Stdio},
};

/// The shipped world after its plugin got a new version.
struct Newer;
impl Plugins for Newer {
    fn install(app: &mut App) {
        app.declare(Module {
            name: "depot",
            version: 2,
            requires: &[],
            writes: &[Stock::NAME, Hold::NAME],
            fields: &[],
        })
        .stored::<Stock>()
        .stored::<Hold>()
        .operation::<Take>()
        .observation::<Level>();
    }
}
const SERVER: &str = env!("CARGO_BIN_EXE_gravity-hosted");
fn start_file() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("start/depot.json")
}
struct Host {
    child: Child,
    /// Where the server goes on to report.
    output: Option<BufReader<ChildStdout>>,
    line: Value,
}
impl Drop for Host {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
impl Host {
    fn start(world: &str, file: &Path, more: &[&str]) -> Result<Self> {
        Self::spawn(world, file, more, Stdio::inherit())
    }
    fn spawn(world: &str, file: &Path, more: &[&str], log: Stdio) -> Result<Self> {
        let mut command = Command::new(SERVER);
        command.args(["--world", world, "--port", "0", "--start"]);
        let mut child = command
            .arg(file)
            .args(more)
            .stdout(Stdio::piped())
            .stderr(log)
            .spawn()?;
        let mut output = BufReader::new(child.stdout.take().context("no output")?);
        let mut line = String::new();
        output.read_line(&mut line)?;
        Ok(Self {
            child,
            output: Some(output),
            line: serde_json::from_str(&line).context("the server did not open the world")?,
        })
    }
    fn port(&self, name: &str) -> u16 {
        self.line[name].as_u64().unwrap() as u16
    }
    async fn pilot(&self, world: &str, actor: u32) -> Result<Client> {
        let (status, grant) = http(self.port("port"), "POST", &format!("/grant/{actor}"), "")?;
        ensure!(status == 200, "no grant: {status}");
        // All that a client needs to know is in the line the server prints.
        let known = |name: &str| self.line[name].as_str().unwrap().to_string();
        let hello = wire::Join {
            grant,
            min_major: 1,
            max_major: 1,
            features: vec![FEATURE.into()],
            rules: known("rules"),
            content: known("content"),
            last_event: 0,
        };
        Client::connect(self.port("port"), world, DOMAIN, hello).await
    }
    /// Asks the server to stop, as a service manager does.
    fn stop(mut self) -> Result<()> {
        let pid = self.child.id().to_string();
        ensure!(Command::new("kill").arg(pid).status()?.success(), "kill");
        ensure!(self.child.wait()?.success(), "the server failed to stop");
        Ok(())
    }
}
fn http(port: u16, method: &str, path: &str, more: &str) -> Result<(u16, String)> {
    let mut stream = TcpStream::connect(("127.0.0.1", port))?;
    write!(
        stream,
        "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nOrigin: {ORIGIN}\r\n{more}\
         Content-Length: 0\r\nConnection: close\r\n\r\n"
    )?;
    let mut reply = String::new();
    stream.read_to_string(&mut reply)?;
    let (head, body) = reply.split_once("\r\n\r\n").context("no reply")?;
    let status = head.split(' ').nth(1).context("no status")?.parse()?;
    Ok((status, body.to_string()))
}
fn run(program: &Path, args: &[&str]) -> Result<Output> {
    let command = &mut Command::new(program);
    Ok(command.args(["--port", "0"]).args(args).output()?)
}
fn command(id: &str, target: u64, data: Vec<u8>) -> Body {
    Body::Command(wire::Command {
        id: id.into(),
        slot: Some(wire::Slot {
            entity: target,
            channel: CHANNEL,
        }),
        owner_epoch: Some(EPOCH),
        config: Some(CONFIG),
        lease: String::new(),
        expires_us: Some(i64::MAX),
        op: Some(Op::Invoke(wire::Payload {
            feature: FEATURE.into(),
            data,
        })),
    })
}
fn order(id: &str, target: u64, operation: &str, data: Value) -> Body {
    let sent = json!({"operation": operation, "data": data});
    command(id, target, sent.to_string().into_bytes())
}
/// Sends an order and waits for what the plugin made of it.
async fn outcome(c: &mut Client, id: &str, target: u64, name: &str, data: Value) -> Result<String> {
    let receipt = c.request(order(id, target, name, data)).await?;
    ensure!(receipt.outcome == "ACCEPTED", "{id}: {}", receipt.outcome);
    for _ in 0..100 {
        if let Some(event) = c.events.iter().find(|e| e.cause == id) {
            return Ok(event.kind.clone());
        }
        c.update().await?;
    }
    anyhow::bail!("no outcome for {id}")
}
async fn see(c: &mut Client, key: &str, units: u32) -> Result<()> {
    for _ in 0..200 {
        let seen = c.replica.visible.get(key);
        if seen.is_some_and(|p| p.data == json!({"units": units}).to_string().as_bytes()) {
            return Ok(());
        }
        c.update().await?;
    }
    anyhow::bail!("{key} never became {units}")
}
fn keys(c: &Client) -> Vec<&str> {
    c.replica.visible.keys().map(String::as_str).collect()
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn two_pilots_share_a_world_of_plugins() -> Result<()> {
    let name = "depot";
    let host = Host::start(name, &start_file(), &[])?;
    let mut keeper = host.pilot(name, 1).await?;
    let mut guest = host.pilot(name, 2).await?;
    assert_eq!(keys(&keeper), ["depot.carried.1", "depot.level.3"]);
    assert_eq!(keys(&guest), ["depot.carried.2"]);

    // One pilot acts and the other sees what it may see of it.
    let take = |units| json!({"units": units});
    let taken = outcome(&mut guest, "take", 3, "depot.take", take(4)).await?;
    assert_eq!(taken, "TAKEN");
    see(&mut keeper, "depot.level.3", 6).await?;
    see(&mut guest, "depot.carried.2", 4).await?;
    assert_eq!(keys(&guest), ["depot.carried.2"]);
    assert_eq!(keys(&keeper), ["depot.carried.1", "depot.level.3"]);
    assert!(keeper.events.is_empty(), "the keeper learned of the order");
    let short = outcome(&mut guest, "greedy", 3, "depot.take", take(40)).await?;
    assert_eq!(short, "SHORT");

    // Nothing a client sends can name another sender, reach an internal operation or
    // leave the schema. The connection and the world survive all of it.
    let forged = json!({"units": 1, "sender": "1"});
    let deep = "[".repeat(5000);
    for (n, bad) in [
        order("bad", 3, "depot.take", forged),
        order("bad", 3, "depot.deliver", take(1)),
        order("bad", 3, "depot.stock", json!({"units": 1})),
        order("bad", 3, "depot.take", take(0)),
        order("bad", 3, "depot.take", json!({"units": -1})),
        order("bad", 3, "depot.take", json!({"units": 1, "more": 1})),
        order("bad", 3, "depot.take", json!([1])),
        command("bad", 3, b"not json".to_vec()),
        command("bad", 3, deep.into_bytes()),
        command("bad", 3, vec![b' '; 9000]),
    ]
    .into_iter()
    .enumerate()
    {
        let error = guest.request(bad).await.err().context("accepted")?;
        assert_eq!(error.to_string(), "MALFORMED", "bad order {n}");
    }
    // The server fills the sender in, so the guest cannot act as the keeper.
    let more = json!({"units": 5, "after_us": 3_000_000});
    let denied = outcome(&mut guest, "restock", 3, "depot.restock", more.clone()).await?;
    assert_eq!(denied, "DENIED");
    let wrong = outcome(&mut guest, "wrong", 1, "depot.take", take(1)).await?;
    let missing = outcome(&mut keeper, "missing", 99, "depot.take", take(1)).await?;
    assert_eq!((&*wrong, &*missing), ("REFUSED", "REFUSED"));

    // Both now wait a second, and an order with a new ID is accepted again.
    let early = keeper
        .request(order("early", 3, "depot.take", take(1)))
        .await?;
    assert_eq!(early.outcome, "COOLDOWN");
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;

    // A delivery that is under way survives a stop and a crash.
    let ordered = outcome(&mut keeper, "restock", 3, "depot.restock", more).await?;
    assert_eq!(ordered, "ORDERED");
    host.stop()?;
    let host = Host::start(name, &start_file(), &[])?;
    let mut keeper = host.pilot(name, 1).await?;
    see(&mut keeper, "depot.level.3", 6).await?;
    drop(host); // SIGKILL
    let host = Host::start(name, &start_file(), &[])?;
    let mut keeper = host.pilot(name, 1).await?;
    see(&mut keeper, "depot.level.3", 11).await?;
    let mut guest = host.pilot(name, 2).await?;
    let lookup = Body::Lookup(wire::ReceiptQuery { id: "take".into() });
    assert_eq!(guest.request(lookup).await?.outcome, "ACCEPTED");
    // The same order again changes nothing.
    let again = guest
        .request(order("take", 3, "depot.take", take(4)))
        .await?;
    assert_eq!(again.outcome, "ACCEPTED");
    let left = outcome(&mut guest, "last", 3, "depot.take", take(1)).await?;
    assert_eq!(left, "TAKEN");
    see(&mut keeper, "depot.level.3", 10).await?;
    host.stop()?;

    // The whole journal replays to the state that the server left.
    let server = Path::new(SERVER);
    let read = |flag| -> Result<Value> {
        let out = run(server, &["--world", name, flag])?;
        ensure!(
            out.status.success(),
            "{}",
            String::from_utf8_lossy(&out.stderr)
        );
        Ok(serde_json::from_slice(&out.stdout)?)
    };
    let (latest, replayed) = (read("--inspect")?, read("--verify")?);
    assert_eq!(latest["digest"], replayed["digest"]);
    assert_eq!(latest["tick"], replayed["tick"]);
    assert_eq!(replayed["replayed"], replayed["tick"]);
    assert_eq!(replayed["actions"], 8);

    // Another version of the plugin, or another start file, is refused by name.
    let changed = std::fs::read_to_string(start_file())?;
    let folder = std::env::temp_dir().join(format!("gravity-hosted-{}", std::process::id()));
    std::fs::create_dir(&folder)?;
    let file = |name: &str, text: String| -> Result<String> {
        let path = folder.join(name);
        std::fs::write(&path, text)?;
        Ok(path.to_str().context("path")?.into())
    };
    let v2 = file("v2.json", changed.replace("\"depot\": 1", "\"depot\": 2"))?;
    let other = file(
        "other.json",
        changed.replace("\"units\": 10", "\"units\": 11"),
    )?;
    let args = ["--port", "0", "--world", name, "--start", &v2].map(String::from);
    let refused = gravity_hosted::serve::<Newer>(args.into_iter()).await;
    let moved = run(server, &["--world", name, "--start", &other])?;
    std::fs::remove_dir_all(&folder)?;
    let text = refused.unwrap_err().to_string();
    let reason = "plugin depot is version 2, the world has version 1";
    assert!(text.contains(reason), "{text}");
    let text = String::from_utf8_lossy(&moved.stderr).to_string();
    assert!(
        !moved.status.success() && text.contains("start file"),
        "{text}"
    );
    // Neither attempt touched the world.
    assert_eq!(read("--verify")?["digest"], replayed["digest"]);
    Ok(())
}

/// A module from `tools.scaffold` in place of the example plugin. `tools/scaffold/verify.py`
/// builds such a server and names the module here.
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn a_generated_module_runs_in_the_world() -> Result<()> {
    let Ok(name) = std::env::var("GRAVITY_GENERATED") else {
        eprintln!("skipped: GRAVITY_GENERATED names no module");
        return Ok(());
    };
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let file = root.join(format!("examples/{name}/basic.json"));
    let (level, take) = (format!("{name}.level.3"), format!("{name}.take"));
    let host = Host::start(&name, &file, &[])?;
    let mut keeper = host.pilot(&name, 1).await?;
    let mut guest = host.pilot(&name, 2).await?;
    // The example itself takes six of ten after a second.
    see(&mut keeper, &level, 4).await?;
    let units = |n| json!({"units": n});
    assert_eq!(
        outcome(&mut guest, "one", 3, &take, units(1)).await?,
        "TAKEN"
    );
    assert_eq!(
        outcome(&mut guest, "all", 3, &take, units(9)).await?,
        "SHORT"
    );
    see(&mut keeper, &level, 3).await?;
    assert!(keys(&guest).is_empty(), "the guest sees the stock");
    let forged = json!({"units": 1, "sender": "1"});
    let refused = guest.request(order("bad", 3, &take, forged)).await;
    assert_eq!(refused.err().context("accepted")?.to_string(), "MALFORMED");
    host.stop()?;
    let host = Host::start(&name, &file, &[])?;
    see(&mut host.pilot(&name, 1).await?, &level, 3).await?;
    host.stop()?;
    let read = |flag| run(Path::new(SERVER), &["--world", &name, flag]);
    let (latest, replayed) = (read("--inspect")?, read("--verify")?);
    ensure!(replayed.status.success(), "the journal does not replay");
    let digest = |out: &Output| -> Result<Value> {
        Ok(serde_json::from_slice::<Value>(&out.stdout)?["digest"].take())
    };
    assert_eq!(digest(&latest)?, digest(&replayed)?);
    Ok(())
}

#[test]
#[ignore = "private postgres"]
fn keys_and_the_operator_listener_work_as_in_the_flight_world() -> Result<()> {
    let key = "k".repeat(40);
    let file = std::env::temp_dir().join(format!("gravity-hosted-keys-{}", std::process::id()));
    std::fs::write(&file, json!({"1": key}).to_string())?;
    let keys = file.to_str().context("path")?;
    let host = Host::start(
        "keys",
        &start_file(),
        &["--keys", keys, "--operator-port", "0"],
    );
    std::fs::remove_file(&file)?;
    let host = host?;
    let grant = |more: &str| http(host.port("port"), "POST", "/grant/1", more);
    assert_eq!(grant("")?.0, 403);
    assert_eq!(
        grant(&format!("Authorization: Bearer {}\r\n", "x".repeat(40)))?.0,
        403
    );
    assert_eq!(grant(&format!("Authorization: Bearer {key}\r\n"))?.0, 200);
    // Ready means that a tick was committed.
    let ready = || http(host.port("operator_port"), "GET", "/readyz", "");
    for _ in 0..50 {
        if ready()?.0 == 200 {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(50));
    }
    for path in ["/healthz", "/readyz", "/metrics"] {
        assert_eq!(
            http(host.port("operator_port"), "GET", path, "")?.0,
            200,
            "{path}"
        );
    }
    host.stop()
}

/// Whoever started the server can go away, and its pipes close with it.
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "private postgres"]
async fn a_world_runs_on_when_nobody_reads_its_output() -> Result<()> {
    // Nothing can be delivered to a pilot, so the world logs a warning after 2 s.
    let mut start: Value = serde_json::from_str(&std::fs::read_to_string(start_file())?)?;
    start["commands"] = json!([{"at_us": "2000000", "target": "1",
        "operation": "depot.deliver", "data": {"units": 1}}]);
    let file = std::env::temp_dir().join(format!("gravity-hosted-unread-{}", std::process::id()));
    std::fs::write(&file, start.to_string())?;
    let more = ["--metrics", "10"];
    let host = Host::spawn("unread", &file, &more, Stdio::piped());
    std::fs::remove_file(&file)?;
    let mut host = host?;
    drop((host.output.take(), host.child.stderr.take()));
    let mut pilot = host.pilot("unread", 1).await?;
    // By then it has also printed four reports.
    pilot.until(2_500_000).await?;
    let taken = outcome(&mut pilot, "t", 3, "depot.take", json!({"units": 1})).await?;
    assert_eq!(taken, "TAKEN");
    host.stop()
}
