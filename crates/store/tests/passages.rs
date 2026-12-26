//! Entities on their way between two domains. Whenever a server ends, each of them is in
//! exactly one place: in one domain, or in one open passage.
use anyhow::{Result, ensure};
use gravity_authority::*;
use gravity_store::*;
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use std::collections::BTreeMap;
use std::time::Duration;

const E: i64 = 9_007_199_254_740_993;
const RULES: &str = "gravity.tests.herd.1";

/// Each entity counts the steps it has lived through.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
struct Herd(BTreeMap<u64, u64>);
impl Model for Herd {
    type Action = u32;
    type Control = u32;
    fn validate(&self, _: i64) -> Result<(), String> {
        Ok(())
    }
    fn permit(&self, _: Actor, _: Slot, _: &Op<u32>) -> Option<Permit> {
        None
    }
    fn arrive(&mut self, _: i64, _: &mut Emit) -> Result<(), String> {
        self.0.values_mut().for_each(|age| *age += 1);
        Ok(())
    }
    fn apply(&mut self, _: Call<u32>, _: &u32, _: &mut Emit) -> Result<&'static str, String> {
        Ok("DONE")
    }
    fn neutral(_: &u32) -> bool {
        true
    }
    fn control(&mut self, _: Slot, _: Option<&u32>, _: &mut Emit) -> Result<bool, String> {
        Ok(true)
    }
    fn members(&self) -> Vec<u64> {
        self.0.keys().copied().collect()
    }
    fn depart(&mut self, ids: &[u64], _: bool) -> Result<(Vec<u8>, Vec<Actor>), String> {
        let mut gone = BTreeMap::new();
        for id in ids {
            gone.insert(*id, self.0.remove(id).ok_or("unknown")?);
        }
        Ok((
            bincode::serialize(&gone).map_err(|e| e.to_string())?,
            vec![],
        ))
    }
    fn admit(&mut self, body: &[u8], _: i64, _: i64) -> Result<(), String> {
        let new: BTreeMap<u64, u64> = bincode::deserialize(body).map_err(|e| e.to_string())?;
        for (id, age) in new {
            if self.0.insert(id, age).is_some() {
                return Err("exists twice".into());
            }
        }
        Ok(())
    }
}
fn world(ids: &[u64]) -> Domain<Herd> {
    Domain::new(E, 60, Herd(ids.iter().map(|id| (*id, 0)).collect())).unwrap()
}
fn depart(passage: &str, target: &str, ids: &[u64]) -> Sealed<Herd> {
    Input::Depart {
        passage: passage.into(),
        target: target.into(),
        ids: ids.into(),
        guide: false,
    }
}
fn arrive((passage, cargo): &(String, Vec<u8>)) -> Sealed<Herd> {
    Input::Arrive {
        passage: passage.clone(),
        cargo: cargo.clone(),
    }
}
async fn resume(db: &PgPool, universe: &str, domain: &str) -> Result<Journal<Herd>> {
    Journal::resume(db.clone(), Key::new(universe, domain)?, RULES).await
}
/// Where each entity is, from the saved rows alone.
async fn places(db: &PgPool, universe: &str) -> Result<Vec<(u64, String)>> {
    let mut all = vec![];
    for domain in ["sky", "region"] {
        let journal = resume(db, universe, domain).await?;
        let here = journal.state().model.members().into_iter();
        all.extend(here.map(|id| (id, domain.to_owned())));
        for (passage, _) in journal.waiting().await? {
            all.push((0, format!("{passage} to {domain}")));
        }
    }
    all.sort();
    Ok(all)
}

#[tokio::test]
#[ignore = "private postgres"]
async fn a_server_that_ends_at_any_step_loses_and_doubles_nothing() -> Result<()> {
    const NAME: &str = "herd";
    let db = connect().await?;
    let (ks, kr) = (Key::new(NAME, "sky")?, Key::new(NAME, "region")?);
    let mut sky = Journal::acquire(db.clone(), ks.clone(), RULES, world(&[1, 2, 3])).await?;
    let region = Journal::region(db.clone(), kr.clone(), RULES, world(&[])).await?;
    assert_eq!(regions(&db, NAME).await?, ["region"]);
    sky.commit(&[]).await?;
    sky.commit(&[depart("p1", "region", &[1, 2])]).await?;
    drop((sky, region));

    // The server ended between the two steps.
    let place = |id, at: &str| (id, at.to_owned());
    let between = [place(0, "p1 to region"), place(3, "sky")];
    assert_eq!(places(&db, NAME).await?, between);
    let closed = close_region(&db, NAME, "region").await;
    assert!(closed.is_err(), "closed while something was on its way");

    let mut region = resume(&db, NAME, "region").await?;
    let waiting = region.waiting().await?;
    // A passage can't enter with other contents or under another name.
    let (hash, tick) = (region.hash().to_owned(), region.state().tick);
    let forged = bincode::serialize(&(E, 0u64, 0u64, vec![0u8; 8]))?;
    for wrong in [
        ("p1".to_owned(), forged),
        ("p2".to_owned(), waiting[0].1.clone()),
    ] {
        assert!(region.commit(&[arrive(&wrong)]).await.is_err());
        assert_eq!((region.hash(), region.state().tick), (&*hash, tick));
    }
    region.commit(&[arrive(&waiting[0])]).await?;
    assert!(region.waiting().await?.is_empty());
    drop(region);
    let inside = [place(1, "region"), place(2, "region"), place(3, "sky")];
    assert_eq!(places(&db, NAME).await?, inside);

    // Nor can it enter twice, also when the first copy has left again.
    let mut region = resume(&db, NAME, "region").await?;
    region.commit(&[depart("p3", "sky", &[1, 2])]).await?;
    let again = region.commit(&[arrive(&waiting[0])]).await;
    assert!(again.unwrap_err().to_string().contains("PASSAGE"));
    close_region(&db, NAME, "region").await?;
    assert!(regions(&db, NAME).await?.is_empty());
    let mut sky = resume(&db, NAME, "sky").await?;
    let back = sky.waiting().await?;
    sky.commit(&[arrive(&back[0])]).await?;
    // One step in the sky, one in the region and one back in the sky. An entity takes part
    // in the step in which it enters, and not in the one in which it leaves.
    let ages = &sky.state().model.0;
    assert_eq!(ages, &BTreeMap::from([(1, 3), (2, 3), (3, 3)]));

    let sides = async |key| anyhow::Ok(audit::<Herd>(&db, key, RULES).await?.passages);
    assert_eq!((sides(&ks).await?, sides(&kr).await?), ([1, 1], [1, 1]));
    // The audit notices when the rows and the histories disagree.
    for change in [
        "UPDATE passages SET entered=entered+1 WHERE universe='herd' AND id='p3'",
        "DELETE FROM passages WHERE universe='herd' AND id='p3'",
    ] {
        sqlx::query(change).execute(&db).await?;
        assert!(sides(&ks).await.is_err(), "{change}");
    }
    assert!(sides(&kr).await.is_err(), "a departure without its row");
    Ok(())
}

/// The sky must not wait for a region whose step takes long.
#[tokio::test(flavor = "multi_thread")]
#[ignore = "private postgres"]
async fn a_departure_does_not_wait_for_the_other_domain() -> Result<()> {
    const NAME: &str = "patience";
    let db = connect().await?;
    let mut sky = Journal::acquire(db.clone(), Key::new(NAME, "sky")?, RULES, world(&[1])).await?;
    let key = Key::new(NAME, "region")?;
    let mut region = Journal::region(db.clone(), key, RULES, world(&[])).await?;
    // What a step of the region holds until it is saved.
    let mut step = db.begin().await?;
    sqlx::query("SELECT 1 FROM frontier WHERE universe=$1 AND domain='region' FOR UPDATE")
        .bind(NAME)
        .execute(&mut *step)
        .await?;
    let leave = [depart("p", "region", &[1])];
    let left = tokio::time::timeout(Duration::from_secs(2), sky.commit(&leave)).await;
    ensure!(left.is_ok(), "the departure waited");
    left??;
    step.rollback().await?;
    let waiting = region.waiting().await?;
    region.commit(&[arrive(&waiting[0])]).await?;
    assert_eq!(region.state().model.members(), [1]);
    Ok(())
}
