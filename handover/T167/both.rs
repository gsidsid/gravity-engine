//! Compares two versions of the store on one model that makes any events we like.
//! both VERSION run UNIVERSE UNTIL_TICK KIND   commit until this tick, print time per tick
//! both VERSION audit UNIVERSE                 replay everything and check every stored row
use anyhow::{Result, anyhow, ensure};
use gravity_authority::*;
use serde::{Deserialize, Serialize};
#[derive(Clone, Serialize, Deserialize)]
struct Noise { tick: u64, kind: String }
fn count(kind: &str, tick: u64) -> u64 {
    match kind {
        // none, one, a few, a crowd, and as many as one tick may have
        "mixed" => [0, 1, 3, 700, 0, 8_320, 2, 65_536][tick as usize % 8],
        "crowd" => 8_320,
        "large" => 1_500, // of 4 kB each
        _ => 3_000 + tick % 5_000,
    }
}
impl Model for Noise {
    type Action = u8;
    type Control = u8;
    fn validate(&self, _: i64) -> Result<(), String> { Ok(()) }
    fn permit(&self, _: Actor, _: Slot, _: &Op<u8>) -> Option<Permit> { None }
    fn arrive(&mut self, _: i64, out: &mut Emit) -> Result<(), String> {
        self.tick += 1;
        let (t, large) = (self.tick, self.kind == "large");
        for n in 0..count(&self.kind, t) {
            // Actors out of order, up to the largest number; empty, zero, quoted and long details.
            let actor = if n % 97 == 0 { Actor::MAX } else { (n * 7919 % 128) as Actor + 1 };
            let size = if large { 4_096 } else { [0, 1, 24, 63, 300][(n % 5) as usize] };
            let detail: Vec<u8> = (0..size).map(|i| (i as u64 * 31 + n * 7 + t) as u8).collect();
            let kind = ["BURN", "a,\"b\"{}\\", "NULL", "é∆"][(n % 4) as usize];
            out.to(actor, n.wrapping_mul(u64::MAX / 3), kind, if n % 3 == 0 { "" } else { "c'1" }, &detail)?;
        }
        Ok(())
    }
    fn apply(&mut self, _: Call<u8>, _: &u8, _: &mut Emit) -> Result<&'static str, String> { Ok("DONE") }
    fn neutral(v: &u8) -> bool { *v == 0 }
    fn control(&mut self, _: Slot, _: Option<&u8>, _: &mut Emit) -> Result<bool, String> { Ok(true) }
}
macro_rules! version { ($store:ident, $a:expr) => {{
    let a: &[String] = $a;
    let key = $store::Key::new(&a[3], "main")?;
    let pool = $store::connect().await?;
    match a[2].as_str() {
        "run" => {
            let first = Domain::new(0, 60, Noise { tick: 0, kind: a[5].clone() }).map_err(|e| anyhow!(e))?;
            let mut j = $store::Journal::acquire(pool, key, "noise-1", first).await?;
            let until: u64 = a[4].parse()?;
            println!("from {}", j.state().tick);
            while j.state().tick < until {
                let (fx, t) = j.commit_timed(&[]).await?;
                println!("{} {} {:.1}", j.state().tick, fx.events.len(), t.storage_us as f64 / 1e3);
                ensure!(t.retries == 0, "retried");
            }
        }
        _ => {
            let (w, audit) = $store::inspect::<Noise>(&pool, &key, "noise-1", true).await?;
            let hex: String = audit.digest.iter().take(8).map(|b| format!("{b:02x}")).collect();
            println!("audit ok tick {} events {} digest {hex}", w.tick, audit.events);
        }
    }
}}; }
#[tokio::main]
async fn main() -> Result<()> {
    let a: Vec<String> = std::env::args().collect();
    if a[1] == "before" { version!(store_before, &a) } else { version!(store_after, &a) }
    Ok(())
}
