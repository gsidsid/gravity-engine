# Data-defined objectives

`gravity_processes::objectives` evaluates goals described as data against facts the host has already committed. It is optional: nothing else in the crate calls it. It has no clock, no payout and no built-in idea of what a fact means. Destinations, sponsors and weapons belong in the consumer's kinds, subjects and definitions.

```sh
cargo test --locked --release -j 1 -p gravity-processes --test objectives
cargo test --locked --release -j 1 -p gravity-processes --doc
```

The [module documentation](../crates/processes/src/objectives.rs) starts with a small compiled example.

## Data

| Type | Meaning |
| --- | --- |
| `Kind` | A declared fact type: a symbol and the largest amount one fact may carry. |
| `Fact` | One committed event: stable `id`, `scope`, `kind`, optional `subject`, `at_us` and a positive integer `amount`. |
| `Counter` | Sums the amounts of matching facts up to `target`. No `subject` matches any fact of that kind. |
| `Definition` | `holder`, `scope`, one to 16 counters, `Require::All` or `Require::Any`, and `expires_us`. |
| `Receipt` | Proof of completion: a gapless serial, the objective, holder and scope, and the deciding fact with its instant. |

A fact counts toward every matching counter in every active objective with the same scope. All and any do not nest.

## Operations

| Call | Effect |
| --- | --- |
| `Objectives::new(now, kinds)` | Creates an empty state at a cut. |
| `open(id, definition)` | Opens at the current cut. An ID can never be used again, even after closing. |
| `cancel(actor, id)` | Closes an active objective. Holder only, and final. |
| `next_boundary(upper)` | The next expiry, or `upper`. |
| `commit(through_us, facts)` | Seals `(now, through_us]` and returns new receipts, expiries and stale facts. |
| `receipt(id)` | The retained completion record. |
| `validate()` | Checks a decoded save. Call it before using restored state. |

Every failing call leaves the state unchanged.

## Time and ties

- An objective counts facts strictly after it opened and strictly before `expires_us`. A fact at the expiry instant does not count.
- Within a commit, facts apply in `(at_us, id)` order whatever their input order. The first fact that satisfies the requirement decides the receipt.
- If one fact completes several objectives, their serials follow objective ID.
- Cancellation happens at the current cut, after every fact in it. A completion there wins and the cancellation returns `INVALID_TRANSITION`.
- Splitting an interval into several commits gives the same state and receipts, provided opens and cancellations happen at the same cuts.

## Duplicates and late facts

An identical fact repeated within a commit counts once. The same ID with different content in one commit is an `ID_CONFLICT`.

A fact at or before the previous cut never counts. Its ID is returned in `Report::stale`. This is how redelivery is made harmless without storing every past fact ID. It has two consequences for the host:

- **Seal an instant only once all of its facts are committed.** A genuine fact that arrives late is reported as stale and is not counted. The evaluator cannot tell it from a redelivery.
- **Keep a fact's ID and instant fixed.** The same event sent again in a later commit with a later instant is a new fact, and can add progress twice. It still cannot award a closed objective twice.

### One instant holds at most 4,096 facts

`commit` takes at most 4,096 facts, repeats included. A longer interval can be split at an earlier cut, but a single instant cannot. A larger batch at one instant is refused with `BUDGET`, and sending it in parts seals the instant with the first part and reports the rest as stale. Those facts are never counted.

Filter the batch just before `commit`, after every open at that cut. Keep only facts whose scope and kind, and subject where the counter names one, match an objective in `entries()` that is still active. Dropping the rest then leaves progress, receipts and expiries unchanged, because an objective opened at a later cut never counts them. Dropped facts are also absent from `Report::stale`.

Do not filter first and open afterwards. An objective opened in between would have counted some of the dropped facts, and once the commit seals their instants they are lost for good.

If more than 4,096 matching facts can still share an instant, the host must commit fewer, larger facts, each within its kind's `max`, or give them distinct instants when it first commits them.

## Durability

Save the state, its receipts and any resulting payout in one transaction. This module does no storage, so exactly-once payout depends on that. Key the payout by objective ID, or by serial, within one `Objectives`. After a lost response, read `receipt(id)`.

The host authenticates actors and authorizes openings and fact scopes. `entries()` exposes every holder's objectives, so filter it before showing it to a client.

## Limits

256 kinds, 16 counters per objective, 4,096 facts per commit, 128 active objectives and 4,096 retained ones, including closed. There is no archival, so a full state refuses new objectives. Targets and fact amounts go up to `i64::MAX`, and progress stops at the target. There are no decreasing counters, ordered steps or resets.
