"""T122 draft. Usage: apply.py ROOT. Written against the tree before T150."""
import sys
R=sys.argv[1]
def edit(p,rs):
    s=open(f'{R}/{p}').read()
    for a,b in rs:
        assert s.count(a)==1,(p,s.count(a),a); s=s.replace(a,b)
    open(f'{R}/{p}','w').write(s)
edit('crates/store/src/maintenance.rs',[('''    /// Pack immutable, fully checkpointed batches,''','''    /// Bytes on disk of every table and index of the store. This covers all worlds in
    /// the database, because PostgreSQL knows the size of a table without reading it.
    pub async fn size(&self) -> Result<u64> {
        let bytes: i64 = sqlx::query_scalar(
            "SELECT coalesce(sum(pg_total_relation_size(oid)),0)::bigint FROM pg_class
             WHERE relnamespace='gravity'::regnamespace AND relkind='r'",
        )
        .fetch_one(&self.pool)
        .await?;
        Ok(bytes as u64)
    }
    /// Pack immutable, fully checkpointed batches,''')])
edit('crates/transport/src/lib.rs',[('''    fn event(&self, e: &gravity_authority::Event) -> Result<wire::Event> {
''','''    /// Figures about the world for the operator, such as how many contacts it has
    /// resolved. They are read from the last committed view when the metrics page is.
    fn figures(&self, _world: &Domain<Self::Simulation>) -> Vec<Figure> {
        vec![]
    }
    fn event(&self, e: &gravity_authority::Event) -> Result<wire::Event> {
'''),('''pub trait Adapter: Clone''','''/// One line of the operator's metrics page, shown as `gravity_world_NAME`. The name and
/// the help are fixed in the program, so they cannot hold a pilot, ship or command.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Figure {
    /// Lower case words joined by `_`. A total ends in `_total`.
    pub name: &'static str,
    pub help: &'static str,
    pub value: f64,
}
pub trait Adapter: Clone''')])
edit('crates/transport/src/server.rs',[('''    /// Why connections ended, in the order of [`End::ALL`].
''','''    /// The time from when the last tick was due until it was committed.
    lag_us: AtomicU64,
    /// Bytes on disk, or 0 while not measured yet.
    journal_bytes: AtomicU64,
    ticks: Count,
    step_us: Count,
    storage_us: Count,
    /// How far slow steps have moved the clock of the world.
    slowed_us: Count,
    holds: Count,
    retries: Count,
    checkpoints: Count,
    checkpoint_us: Count,
    archive_us: Count,
    archived: Count,
    /// Why connections ended, in the order of [`End::ALL`].
''')])
edit('crates/transport/src/server/writer.rs',[
('''        metrics.retries += timing.retries as u64;
        let lag = wake.elapsed().as_micros() as u64;
''','''        metrics.retries += timing.retries as u64;
        let lag = wake.elapsed().as_micros() as u64;
        stats.lag_us.store(lag, Ordering::Relaxed);
        stats.ticks.add(1);
        stats.step_us.add(timing.simulation_us);
        stats.storage_us.add(timing.storage_us);
        stats.retries.add(timing.retries as u64);
        stats.slowed_us.add(more.as_micros() as u64);
        stats.holds.add(stalled.into());
'''),
('''            metrics.checkpoints.push(checkpoint);
''','''            metrics.checkpoints.push(checkpoint);
            stats.checkpoints.add(1);
            stats.checkpoint_us.add(checkpoint);
'''),
('''                interval.pack_us.push(us);
''','''                interval.pack_us.push(us);
                stats.archived.add(rows);
                stats.archive_us.add(us);
'''),
('''        interval: &mut Interval,
        timings: &mut Timings,
    ) -> Result<()> {
''','''        interval: &mut Interval,
        timings: &mut Timings,
        stats: &Counters,
    ) -> Result<()> {
'''),
('jobs.collect(false, &mut metrics, &mut timings)','jobs.collect(false, &mut metrics, &mut timings, &stats)'),
('jobs.collect(true, &mut metrics, &mut timings)','jobs.collect(true, &mut metrics, &mut timings, &stats)'),
('''    let mut aggregate_pending = false;
''','''    jobs.measure(maintenance.clone(), stats.clone());
    let mut aggregate_pending = false;
'''),
('''            jobs.compact(maintenance.clone(), measured)?;
''','''            jobs.compact(maintenance.clone(), measured)?;
            jobs.measure(maintenance.clone(), stats.clone());
'''),
('''impl Background {
''','''impl Background {
    /// Reads the size of the journal on the side. A figure for the operator must not
    /// stop the world, so a failure only leaves the last one in place.
    fn measure(&mut self, m: gravity_store::Maintenance, stats: Arc<Counters>) {
        if self.size.as_ref().is_some_and(|job| !job.is_finished()) {
            return;
        }
        self.size = Some(tokio::spawn(async move {
            match m.size().await {
                Ok(bytes) => stats.journal_bytes.store(bytes, Ordering::Relaxed),
                Err(error) => tracing::warn!("journal size: {error:#}"),
            }
        }));
    }
'''),
('''    delivery: Option<tokio::task::JoinHandle<Result<u64>>>,
}
''','''    delivery: Option<tokio::task::JoinHandle<Result<u64>>>,
    size: Option<tokio::task::JoinHandle<()>>,
}
'''),
])
edit('crates/transport/src/server/operator.rs',[
('''            (
                "pending_bytes_peak",
''','''            (
                "lag_seconds",
                "Time from when the last tick was due until it was committed.",
                seconds(stats.lag_us.load(Ordering::Relaxed)),
            ),
            (
                "journal_bytes",
                "Size on disk of all worlds in the database, read every 30 s of world time.",
                stats.journal_bytes.load(Ordering::Relaxed) as f64,
            ),
            (
                "pending_bytes_peak",
'''),
('''        let evicted = self.gate.evicted() as f64;
''','''        for (name, help, count) in [
            ("ticks_total", "Ticks committed.", &stats.ticks),
            (
                "holds_total",
                "Times the world was held after a pause.",
                &stats.holds,
            ),
            (
                "transaction_retries_total",
                "Commits tried again after a conflict.",
                &stats.retries,
            ),
            (
                "checkpoints_total",
                "Ticks that also saved the whole world.",
                &stats.checkpoints,
            ),
            (
                "archived_ticks_total",
                "Ticks moved to the compressed history.",
                &stats.archived,
            ),
        ] {
            put(name, "counter", help, count.total() as f64);
        }
        for (name, help, count) in [
            ("step_seconds_total", "Time in simulation.", &stats.step_us),
            (
                "storage_seconds_total",
                "Time in database commits.",
                &stats.storage_us,
            ),
            (
                "slowed_seconds_total",
                "Time the world fell behind the wall clock because its steps are slow.",
                &stats.slowed_us,
            ),
            (
                "checkpoint_seconds_total",
                "Time in ticks that also saved the whole world.",
                &stats.checkpoint_us,
            ),
            (
                "archive_seconds_total",
                "Time in the background job that compresses the history.",
                &stats.archive_us,
            ),
        ] {
            put(name, "counter", help, seconds(count.total()));
        }
        for figure in self.app.adapter.figures(&view.state) {
            let kind = if figure.name.ends_with("_total") {
                "counter"
            } else {
                "gauge"
            };
            put(
                &format!("world_{}", figure.name),
                kind,
                figure.help,
                figure.value,
            );
        }
        let evicted = self.gate.evicted() as f64;
'''),
('''fn answer(status: StatusCode, text: String) -> Response {
''','''fn seconds(us: u64) -> f64 {
    us as f64 / 1e6
}
fn answer(status: StatusCode, text: String) -> Response {
'''),
])
edit('apps/universe/src/physical.rs',[('''    fn project(&self, world: &Domain<Physical>, actor: Actor) -> Result<Sections> {
''','''    fn figures(&self, world: &Domain<Physical>) -> Vec<Figure> {
        let p = &world.model;
        let figure = |name, help, value| Figure { name, help, value };
        vec![
            figure(
                "active_ships",
                "Ships whose contacts are being solved.",
                p.active_count() as f64,
            ),
            figure("contacts_total", "Contacts resolved.", p.contacts as f64),
            figure(
                "activations_total",
                "Times a ship came close enough to need contact solving.",
                p.promotions as f64,
            ),
            figure(
                "retirements_total",
                "Times a ship went back to free flight.",
                p.retirements as f64,
            ),
            figure(
                "failed_ships",
                "Ships that failed in this world.",
                p.rigs.values().filter(|r| r.failed).count() as f64,
            ),
        ]
    }
    fn project(&self, world: &Domain<Physical>, actor: Actor) -> Result<Sections> {
''')])
