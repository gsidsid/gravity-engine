//! Headless consumer helpers for tests, tools and scripted actors. Grants are
//! issued by the loopback development endpoint only, never by the simulation.
use crate::{
    orbit::v1::{self as api, action::Operation},
    *,
};
use gravity_flight::{Vector, Vehicle};
use gravity_transport::{
    ORIGIN,
    client::Client,
    wire::{command::Op, packet::Body},
};
use std::process::Command;

pub fn local_grant(port: u16, actor: u32) -> Result<String> {
    let url = format!("http://127.0.0.1:{port}/grant/{actor}");
    let output = Command::new("curl")
        .args([
            "--disable",
            "--noproxy",
            "*",
            "--max-time",
            "2",
            "--fail",
            "--silent",
            "--show-error",
            "-X",
            "POST",
            "-H",
            &format!("Origin: {ORIGIN}"),
            &url,
        ])
        .output()?;
    ensure!(
        output.status.success(),
        "grant endpoint unavailable or unauthorized"
    );
    Ok(String::from_utf8(output.stdout)?)
}
pub async fn connect(port: u16, world: &str, actor: u32, last_event: u64) -> Result<Client> {
    let grant = tokio::task::spawn_blocking(move || local_grant(port, actor)).await??;
    Client::connect(port, world, DOMAIN, join(grant, last_event)).await
}
pub fn own(c: &Client) -> Result<api::OwnShip> {
    let data = &c
        .replica
        .visible
        .get("ship")
        .context("no owned craft")?
        .data;
    Ok(api::OwnShip::decode(data.as_slice())?)
}
pub fn vehicle(c: &Client) -> Result<Vehicle> {
    let v: Vehicle = gravity_store::decode(&own(c)?.prediction_v1)?;
    v.validate().map_err(anyhow::Error::msg)?;
    Ok(v)
}
pub fn order(id: &str, entity: u64, now: i64, lease: &str, op: Op) -> wire::Command {
    wire::Command {
        id: id.into(),
        slot: Some(flight_slot(entity).into()),
        owner_epoch: Some(1),
        config: Some(1),
        expires_us: Some(now + 10_000_000),
        lease: lease.into(),
        op: Some(op),
    }
}
pub fn invoke(op: Operation) -> Op {
    Op::Invoke(payload(
        FEATURE,
        &api::Action {
            operation: Some(op),
        },
    ))
}
pub fn leg(plan: &str, start_us: i64, duration_us: i64, axis: Vector, throttle_ppm: u32) -> Op {
    invoke(Operation::Arm(api::Schedule {
        plan: plan.into(),
        burns: vec![flight::v1::Burn {
            burn_id: "impulse-1".into(),
            start_us: Some(start_us),
            duration_us: Some(duration_us),
            engine_group_id: "main".into(),
            thrust_axis: Some(vector(axis)),
            frame_id: "primary".into(),
            throttle_ppm: Some(throttle_ppm),
            reserve_mg: Some(0),
        }],
    }))
}
pub async fn claim(client: &mut Client, id: &str) -> Result<String> {
    let ship = own(client)?;
    let mut c = order(id, ship.subject, client.replica.at_us, "", Op::Claim(true));
    c.owner_epoch = Some(ship.owner_epoch);
    c.config = Some(ship.config);
    let receipt = client.request(Body::Command(c)).await?;
    ensure!(
        receipt.outcome == "CLAIMED",
        "claim failed: {}",
        receipt.outcome
    );
    for _ in 0..16 {
        if let Some(w) = client.replica.windows.first() {
            return Ok(w.lease.clone());
        }
        client.update().await?;
    }
    bail!("no lease after claim")
}
pub fn manual(window: &wire::Window, seq: u64, ppm: u32) -> Body {
    Body::Sample(wire::Sample {
        slot: window.slot,
        lease: window.lease.clone(),
        window: window.window.clone(),
        input_seq: seq,
        value: Some(payload(
            FEATURE,
            &api::Manual {
                throttle_ppm: Some(ppm),
                inertial_axis: (ppm > 0).then(|| vector(Vector::y())),
            },
        )),
    })
}
