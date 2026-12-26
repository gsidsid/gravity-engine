//! A read-only recovery path. Full audit also checks durable outputs outside the tape.
//!
//! An upgrade splits a world's history into parts, each under one set of rules.
//! The caller's rules choose the part. An earlier part is always replayed in full.
use super::*;
#[derive(Debug, Serialize)]
pub struct Audit {
    pub fence: i64,
    pub checkpoint: i64,
    pub tick: i64,
    pub at_us: i64,
    pub digest: Vec<u8>,
    pub replayed: u64,
    pub actions: u64,
    pub events: u64,
    /// Passages that left this domain and that entered it.
    pub passages: [u64; 2],
    /// Where these rules took over from earlier ones, or 0 for a world's first rules.
    pub from_tick: i64,
    /// The rules that replaced these ones at `tick`, if any.
    pub replaced_by: Option<String>,
}
pub async fn audit<M: Model>(pool: &PgPool, key: &Key, rules: &str) -> Result<Audit> {
    Ok(read::<M>(pool, key, rules, true).await?.1)
}
pub(super) async fn read<M: Model>(
    pool: &PgPool,
    key: &Key,
    rules: &str,
    full: bool,
) -> Result<(Domain<M>, Audit)> {
    let mut tx = pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        .execute(&mut *tx)
        .await?;
    let h = sqlx::query("SELECT * FROM frontier WHERE universe=$1 AND domain=$2")
        .bind(&key.universe)
        .bind(&key.domain)
        .fetch_one(&mut *tx)
        .await?;
    let parts: Vec<Part> = sqlx::query_as(
        "SELECT from_rules,to_rules,tick,at_us,from_genesis,from_digest,from_fence,state,digest
         FROM upgrades WHERE universe=$1 AND domain=$2 ORDER BY part",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .fetch_all(&mut *tx)
    .await?;
    let past = parts.iter().position(|p| p.from_rules == rules);
    let active: &str = h.try_get("rules")?;
    ensure!(past.is_some() || active == rules, "unsupported rules");
    ensure!(
        parts.iter().map(|p| p.to_rules.as_str()).eq(parts
            .iter()
            .skip(1)
            .map(|p| p.from_rules.as_str())
            .chain((!parts.is_empty()).then_some(active))),
        "broken upgrade chain"
    );
    let index = past.unwrap_or(parts.len());
    let origin = index.checked_sub(1).map(|i| &parts[i]);
    let end = past.map(|i| &parts[i]);
    let mut report = Audit {
        fence: h.try_get("fence")?,
        checkpoint: h.try_get("checkpoint")?,
        tick: h.try_get("tick")?,
        at_us: h.try_get("at_us")?,
        digest: h.try_get("digest")?,
        replayed: 0,
        actions: 0,
        events: 0,
        passages: [0; 2],
        from_tick: origin.map_or(0, |p| p.tick),
        replaced_by: end.map(|p| p.to_rules.clone()),
    };
    let latest: Vec<i64> = sqlx::query_scalar(
        "SELECT tick FROM cuts WHERE universe=$1 AND domain=$2 ORDER BY tick DESC LIMIT 2",
    )
    .bind(&key.universe)
    .bind(&key.domain)
    .fetch_all(&mut *tx)
    .await?;
    ensure!(
        latest.first() == Some(&report.checkpoint),
        "frontier and latest checkpoint disagree"
    );
    let retained = *latest.last().context("missing genesis")?;
    let mut genesis: Vec<u8> = h.try_get("genesis")?;
    if let Some(end) = end {
        report.fence = end.from_fence;
        report.checkpoint = end.tick;
        report.tick = end.tick;
        report.at_us = end.at_us;
        report.digest = end.from_digest.clone();
        genesis = end.from_genesis.clone();
    }
    let full = full || end.is_some();
    let start = if full {
        report.from_tick
    } else {
        report.checkpoint
    };
    let mut current = match origin {
        // The converted state is this part's genesis. The cut at the same tick
        // is the last state under the earlier rules.
        Some(p) if p.tick == start => restore::<M>(start, p.at_us, &p.state, &p.digest)?,
        _ => load::<M>(&mut tx, key, start, rules).await?,
    };
    if origin.is_none() && start == 0 {
        ensure!(digest(&encode(&current)?) == genesis, "genesis mismatch")
    }
    let mut last_fence = origin.map_or(0, |p| p.from_fence + 1);
    while (current.tick as i64) < report.tick {
        let first = i64::try_from(current.tick)? + 1;
        let packed:Option<(i64,Vec<u8>,Vec<u8>)>=sqlx::query_as("SELECT last_tick,records,digest FROM packed WHERE universe=$1 AND domain=$2 AND first_tick=$3")
            .bind(&key.universe).bind(&key.domain).bind(first).fetch_optional(&mut *tx).await?;
        let steps = if let Some((last, bytes, hash)) = packed {
            ensure!(
                digest(&bytes) == hash,
                "corrupt packed records starting at {first}"
            );
            let steps: Vec<Step> = decode(&bytes)?;
            ensure!(
                steps.len() as i64 == last - first + 1 && last <= report.tick,
                "invalid packed extent"
            );
            steps
        } else {
            let rows=sqlx::query("SELECT * FROM history WHERE universe=$1 AND domain=$2 AND tick BETWEEN $3 AND $4 ORDER BY tick LIMIT 1800")
                .bind(&key.universe).bind(&key.domain).bind(first).bind(report.tick).fetch_all(&mut *tx).await?;
            rows.into_iter()
                .map(Step::from_row)
                .collect::<Result<Vec<_>>>()?
        };
        ensure!(!steps.is_empty(), "missing journal batch at {first}");
        // A transfer or operator cut may force checkpoints between normal
        // cadence boundaries. Check every such cut under the same read snapshot.
        let headers:Vec<i64>=sqlx::query_scalar("SELECT tick FROM cuts WHERE universe=$1 AND domain=$2 AND tick BETWEEN $3 AND $4 ORDER BY tick")
            .bind(&key.universe).bind(&key.domain).bind(first).bind(steps.last().unwrap().tick).fetch_all(&mut *tx).await?;
        for step in steps {
            let tick = step.tick;
            ensure!(
                tick == current.tick as i64 + 1
                    && step.from == current.now
                    && step.fence >= last_fence
                    && step.fence <= report.fence,
                "discontinuous clock or fence at {tick}"
            );
            last_fence = step.fence;
            let sealed: Vec<Sealed<M>> =
                decode(&step.inputs).with_context(|| format!("inputs at {tick}"))?;
            let gravity_authority::Proposal {
                next,
                effects,
                cargo,
            } = internal(current.compute(&sealed)).with_context(|| format!("advance at {tick}"))?;
            ensure!(
                next.now == step.to && encode(&effects)? == step.effects,
                "effect mismatch at tick {tick}"
            );
            ensure!(
                digest(&encode(&next)?) == step.digest,
                "state mismatch at tick {tick}: this build computes another world than the saved one, see docs/database.md"
            );
            for (c, r) in sealed
                .iter()
                .filter_map(|i| {
                    if let Input::Command(c) = i {
                        Some(c)
                    } else {
                        None
                    }
                })
                .zip(&effects.receipts)
            {
                let stored:Option<(Vec<u8>,Vec<u8>)>=sqlx::query_as("SELECT payload,reply FROM outcomes WHERE universe=$1 AND domain=$2 AND tick=$3 AND actor=$4 AND command=$5")
                    .bind(&key.universe).bind(&key.domain).bind(tick).bind(r.actor as i64).bind(&r.id).fetch_optional(&mut *tx).await?;
                ensure!(
                    stored == Some((encode(&c.order)?, encode(r)?)),
                    "receipt mismatch at {tick}"
                );
                report.actions += 1;
            }
            for passage in Passage::list::<M>(&sealed, cargo)? {
                let (side, id, cargo) = match &passage {
                    Passage::Depart { id, cargo, .. } => (0, id, cargo),
                    Passage::Arrive { id, cargo } => (1, id, cargo),
                };
                let found: bool = sqlx::query_scalar(
                    "SELECT EXISTS(SELECT 1 FROM passages WHERE universe=$1 AND id=$2 AND cargo=$3
                     AND CASE WHEN $4 THEN source=$5 AND departed=$6 ELSE target=$5 AND entered=$6 END)",
                )
                .bind(&key.universe).bind(id).bind(cargo).bind(side == 0).bind(&key.domain).bind(tick)
                .fetch_one(&mut *tx).await?;
                ensure!(found, "passage mismatch at {tick}");
                report.passages[side] += 1;
            }
            for event in &effects.events {
                let stored:Option<Vec<u8>>=sqlx::query_scalar("SELECT event FROM mail WHERE universe=$1 AND domain=$2 AND tick=$3 AND actor=$4 AND seq=$5")
                    .bind(&key.universe).bind(&key.domain).bind(tick).bind(event.actor as i64)
                    .bind(i64::try_from(event.seq)?).fetch_optional(&mut *tx).await?;
                ensure!(
                    stored == Some(encode(event)?),
                    "scoped event mismatch at {tick}"
                );
                report.events += 1;
            }
            if next.tick.is_multiple_of(next.hz as u64 * 30) || headers.binary_search(&tick).is_ok()
            {
                let (at,bytes,hash):(i64,Option<Vec<u8>>,Vec<u8>)=sqlx::query_as(
                    "SELECT at_us,state,digest FROM cuts WHERE universe=$1 AND domain=$2 AND tick=$3 AND rules=$4")
                    .bind(&key.universe).bind(&key.domain).bind(tick).bind(rules).fetch_one(&mut *tx).await?;
                ensure!(
                    at == step.to
                        && hash == step.digest
                        && bytes.as_ref().is_none_or(|b| digest(b) == hash)
                        && (bytes.is_some() || tick < retained),
                    "checkpoint disagrees at tick {tick}"
                );
            }
            current = next;
            report.replayed += 1;
        }
    }
    ensure!(
        current.now == report.at_us
            && current.tick as i64 == report.tick
            && digest(&encode(&current)?) == report.digest,
        "frontier mismatch at {}",
        report.tick
    );
    if full {
        let counts: (i64, i64, i64, i64, i64) = sqlx::query_as(
            "SELECT
            (SELECT count(*) FROM outcomes WHERE universe=$1 AND domain=$2 AND tick>$3 AND tick<=$4),
            (SELECT count(*) FROM mail WHERE universe=$1 AND domain=$2 AND tick>$3 AND tick<=$4),
            (SELECT count(*) FROM deliveries d JOIN mail m USING(universe,domain,actor,seq)
                WHERE d.universe=$1 AND d.domain=$2 AND d.event<>m.event),
            (SELECT count(*) FROM passages WHERE universe=$1 AND source=$2 AND departed>$3 AND departed<=$4),
            (SELECT count(*) FROM passages WHERE universe=$1 AND target=$2 AND entered>$3 AND entered<=$4)",
        )
        .bind(&key.universe)
        .bind(&key.domain)
        // The first part also owns output before tick 1, and the active part
        // owns output after the head. Neither should exist.
        .bind(origin.map_or(i64::MIN, |p| p.tick))
        .bind(end.map_or(i64::MAX, |p| p.tick))
        .fetch_one(&mut *tx)
        .await?;
        ensure!(
            counts
                == (
                    report.actions as i64,
                    report.events as i64,
                    0,
                    report.passages[0] as i64,
                    report.passages[1] as i64
                ),
            "orphaned output or conflicting delivery"
        );
    }
    tx.commit().await?;
    Ok((current, report))
}
async fn load<M: Model>(
    tx: &mut Transaction<'_, Postgres>,
    k: &Key,
    tick: i64,
    rules: &str,
) -> Result<Domain<M>> {
    let (at,bytes,hash):(i64,Vec<u8>,Vec<u8>)=sqlx::query_as(
        "SELECT at_us,state,digest FROM cuts WHERE universe=$1 AND domain=$2 AND tick=$3 AND rules=$4")
        .bind(&k.universe).bind(&k.domain).bind(tick).bind(rules).fetch_one(&mut **tx).await?;
    restore(tick, at, &bytes, &hash)
}
fn restore<M: Model>(tick: i64, at: i64, bytes: &[u8], hash: &[u8]) -> Result<Domain<M>> {
    ensure!(digest(bytes) == hash, "corrupt checkpoint at {tick}");
    let state: Domain<M> = decode(bytes)?;
    ensure!(
        state.tick as i64 == tick && state.now == at,
        "bad checkpoint clock at {tick}"
    );
    internal(state.validate())?;
    Ok(state)
}
/// One row of `upgrades`: the end of the part under `from_rules`, and the start
/// of the part under `to_rules`.
#[derive(sqlx::FromRow)]
struct Part {
    from_rules: String,
    to_rules: String,
    tick: i64,
    at_us: i64,
    from_genesis: Vec<u8>,
    from_digest: Vec<u8>,
    from_fence: i64,
    state: Vec<u8>,
    digest: Vec<u8>,
}
