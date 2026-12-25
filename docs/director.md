# Encounter scheduling v1

[`gravity_guidance::director`](../crates/guidance/src/director.rs) turns an authorized observation into typed spawn or dispatch proposals. It limits how many encounters a region holds, how often new ones start and which exclusive resources they use. It does not create entities, choose ships, move anything or read a world. The consumer ranks candidates and resolves the opaque `brief` key. The host performs an accepted proposal through its ordinary typed actions and reports what happened.

The module needs no optional feature and adds no dependency. For a complete consumer and host, see [Send help to an incident](response.md).

## One decision

1. Build a `View` from one observer's permitted projection. `regions` is the coverage disclosed to that observer. Each `Candidate` names its trigger, region, rank, action, `brief` and exclusive `claims`.
2. Bind it with `Cut::new(source, &view)` and issue a `Job` through the existing `Controller`. The cut's `scope` must equal the director's scope. Use one director per scope.
3. Call `advance(now)` to reach the decision instant. It returns the tickets of proposals that expired without an answer.
4. Call `plan(&job, &view)`. This is pure. The `Plan` lists proposals, held candidates with a reason, and the number deferred by the work cap.
5. Pass the decision through `Controller::accept`, then call `reserve(&plan)`. It holds every proposal or none. A plan built on an older state is refused. A plan does not record coverage, so reserve only one that `Controller::accept` returned.
6. Commit the checkpoint, execute the proposals, and report each with `settle(ticket, notice)`.

```rust
director.advance(now)?;
let decision = director.plan(&job, &view);
if let Some(Outcome::Ready(plan)) = controller.accept(decision, &current_cut, now) {
    director.reserve(&plan)?;
}
```

## Reservations

| Notice | Slot and claims | Cooldown | Trigger |
| --- | --- | --- | --- |
| Proposed, unanswered | Held until `confirm_by_us` | Held | Held |
| `Accept { arrive_us }` | Held | Runs from the issue time | Spent |
| `Decline`, or expiry | Released | Released | May be proposed again |
| `Delay { arrive_us }` | Held | No change | Spent |
| `Arrive` | Held | No change | Spent |
| `Close` | Released | No change | Spent |

Capacity counts proposed, travelling and present encounters. Nothing accepted ends by timeout, because only the host knows whether the group is still there. To recall a group in transit, send `Close` when its claims are really free.

`settle` returns `Applied` or `Unchanged`. A repeated notice, a superseded delay and an answer to an expired ticket are all `Unchanged`. **The host may act on the world only after `Applied`, in the same transaction.** Otherwise a late acceptance can create a second dispatch for a trigger that was proposed again. Contradictory notices return an error and change nothing.

## Order, time and work

- Candidates are considered by rank (lowest first), then trigger time, trigger ID, region, action, `brief` and claims. Input order has no effect. When two share a claim or a trigger, the first eligible one wins.
- All instants are integer microseconds. Cooldown and confirmation intervals are half-open, so a region is ready at exactly `issued_us + cooldown_us`. With a nonzero cooldown a region starts at most one encounter per decision.
- `next_boundary()` gives the next expiry, cooldown end or due arrival for the host's scheduler. While trigger memory is full, it also gives the instant at which the next trigger is forgotten.
- Planning first charges one unit per candidate. If the allowance is smaller than that, the result is `Exhausted`. It then charges one unit per candidate plus one per claim, and stops before the first candidate it cannot cover. The covered prefix is still a valid plan. `View::cost()` is the allowance that covers everything.
- A trigger older than `memory_us` is ineligible, which lets its identity be forgotten safely. Trigger IDs must come from immutable facts. Do not reuse one with a different time.

## Privacy

A candidate outside the disclosed coverage gets the reason `Unavailable`, which is also the reason for a region that is not configured. Neither the proposals, the reasons nor the work count depend on an unseen region's limits, cooldown or occupancy. Ticket serials count per region, so gaps do not reveal activity elsewhere. `open(&visible)` returns only encounters in the regions named by the caller. The caller must derive that set from authorized coverage.

Three things are shared across a scope by design. A trigger or claim already used in one region reports `Duplicate` or `Claimed` in another, and a full trigger memory reports `Full`. `State`, `advance` results, `next_boundary` and `settle` cover every region. Keep them on the host.

## Restore

`state()` is a serializable checkpoint for JSON or bincode. `Director::restore(scope, &rules, state)` requires the same scope and rules, checks the reservations against each other and rebuilds the claim index. A mismatch or damaged cut is refused. You can save after any call, including between a `settle` and the next `advance`. Changing rules for a live director is not supported.

## Bounds

| Item | Limit |
| --- | ---: |
| Regions | 1,024 |
| Capacity per region | 64 |
| Candidates per view | 256 |
| Claims per candidate | 8 |
| Retained triggers | 4,096 |
| Any interval | 366 days |

When trigger memory is full, new candidates are held as `Full`. Nothing is evicted early.

## Current limits

- An allowance below `View::cost()` always covers the same leading candidates. If those stay held, later ones wait. Give the full cost or remove ineligible candidates first.
- A declined trigger is eligible again at once. The consumer should drop an origin it knows is unavailable, or offer another origin for the same trigger.
- Travel time and feasibility come from the consumer and host. The director does no routing or physics.
- This is a library. It is not wired to a durable host, and no profile uses it yet. The [response example](response.md) runs it from an in-memory host.

## Check

```sh
cargo test --release --locked -j 1 -p gravity-guidance --test director
```
