//! Optional IDL compatibility only, independent from flight simulation.
mod flight {
    include!(concat!(env!("OUT_DIR"), "/gravity.flight.v1.rs"));
}
use anyhow::{Result, ensure};
use flight::{Disposition, Envelope, PlanReceipt, envelope::Payload};
use prost::Message;
use std::{
    io::Write,
    process::{Command, Stdio},
};

fn bridge(mode: &str, bytes: &[u8]) -> Result<Vec<u8>> {
    let mut node = Command::new("node")
        .args([
            "--experimental-transform-types",
            "tests/flight/bridge.mjs",
            mode,
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()?;
    node.stdin.take().unwrap().write_all(bytes)?;
    let reply = node.wait_with_output()?;
    ensure!(
        reply.status.success(),
        "TS bridge {mode}: {}",
        String::from_utf8_lossy(&reply.stderr)
    );
    Ok(reply.stdout)
}
fn checked(bytes: &[u8]) -> Result<Envelope> {
    ensure!(bytes.len() <= 65536, "oversize frame");
    let msg = Envelope::decode(bytes)?;
    if let Some(Payload::PlanReceipt(r)) = &msg.payload {
        ensure!(
            matches!(
                Disposition::try_from(r.disposition),
                Ok(Disposition::Scheduled | Disposition::Cancelled | Disposition::Rejected)
            ),
            "unknown disposition"
        );
    }
    Ok(msg)
}
fn receipt(disposition: i32) -> Envelope {
    Envelope {
        protocol_major: 1,
        protocol_minor: Some(0),
        universe_id: "lab".into(),
        system_id: "nacre".into(),
        payload: Some(Payload::PlanReceipt(PlanReceipt {
            command_id: "arm-41".into(),
            plan_id: "kite-pass".into(),
            disposition,
            reason: String::new(),
            effective_us: Some(9_007_199_255_740_993),
            event_id: "receipt-1".into(),
        })),
    }
}
#[test]
fn ts_plan_rust_receipt_exact_bigint() -> Result<()> {
    let original = bridge("arm", &[])?;
    let plan = checked(&original)?;
    assert_eq!(plan.protocol_minor, Some(0));
    let Some(Payload::ArmPlan(a)) = &plan.payload else {
        panic!("missing plan")
    };
    assert_eq!(a.expires_us, Some(9_007_199_255_640_993));
    assert_eq!(a.burns.len(), 2);
    assert_eq!(a.burns[0].start_us, Some(9_007_199_255_740_993));
    assert_eq!(a.burns[1].start_us, Some(9_007_199_878_370_265));
    assert_eq!(a.burns[0].reserve_mg, Some(0));
    assert_eq!(a.burns[0].thrust_axis.as_ref().unwrap().z, Some(0.0));
    let ack = receipt(Disposition::Scheduled as i32);
    for msg in [plan, ack] {
        let returned = bridge("echo", &msg.encode_to_vec())?;
        assert_eq!(checked(&returned)?, msg);
    }
    Ok(())
}
#[test]
fn both_decoders_reject_invalid_length_and_unknown_enum() -> Result<()> {
    let mut truncated = receipt(1).encode_to_vec();
    truncated.pop();
    for invalid in [
        truncated,
        vec![0x52, 0x80, 0x80, 0x08],
        vec![0u8; 65_537],
        receipt(99).encode_to_vec(),
        receipt(0).encode_to_vec(),
    ] {
        assert!(checked(&invalid).is_err());
        bridge("reject", &invalid)?;
    }
    Ok(())
}
