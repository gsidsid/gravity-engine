use anyhow::{Result, bail};
use gravity_host::{
    relay::Policy,
    server,
    store::{self, Store},
};
use tokio::net::TcpListener;

#[tokio::main(worker_threads = 2)]
async fn main() -> Result<()> {
    tracing_subscriber::fmt()
        .with_writer(std::io::stderr)
        .init();
    let (mut seed, mut port, mut policy) = (17_u64, 8765_u16, Policy::Shared);
    let mut args = std::env::args().skip(1);
    let mut verify = false;
    let mut sample = false;
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--seed" => seed = args.next().unwrap_or_default().parse()?,
            "--port" => port = args.next().unwrap_or_default().parse()?,
            "--protected" => policy = Policy::Protected,
            "--verify" => verify = true,
            "--sample-cut" => sample = true,
            _ => bail!("expected --seed <u64> --port <port> [--protected] [--verify]"),
        }
    }
    let listener = if verify || sample {
        None
    } else {
        Some(TcpListener::bind(("127.0.0.1", port)).await?)
    };
    let db = store::connect().await?;
    if verify || sample {
        let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM heads WHERE world=$1)")
            .bind(seed.to_string())
            .fetch_one(&db)
            .await?;
        anyhow::ensure!(
            exists == verify && verify != sample,
            "verify requires an existing world and sample requires an empty world"
        );
    }
    let mut instance = Store::acquire(db, seed, policy).await?;
    if sample {
        use gravity_host::{
            relay::{Actor, EPOCH, Input, Order, Session},
            wire::relay_action::Verb,
        };
        let order = |id: &str, verb: Verb| Input::Act {
            session: Session {
                actor: Actor::Alpha,
                id: "example".into(),
            },
            order: Order {
                id: id.into(),
                owner_epoch: 1,
                lease: "demo".into(),
                expires_us: EPOCH + 1_000_000,
                verb: verb as i32,
            },
            new_lease: "demo".into(),
        };
        instance
            .commit(&[order("claim", Verb::Claim), order("run", Verb::Run)])
            .await?;
        for _ in 0..60 {
            instance.commit(&[]).await?;
        }
        anyhow::ensure!(instance.state().spent == 2_000_000, "sample cut failed");
    }
    let state = instance.state();
    eprintln!(
        "Verified world {seed} through tick {} at {} µs",
        state.tick, state.at_us
    );
    if let Some(socket) = listener {
        eprintln!("Relay ws://{}/ws · Ctrl+C to stop", socket.local_addr()?);
        server::run(socket, instance).await?;
    }
    Ok(())
}
