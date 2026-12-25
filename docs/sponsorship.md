# Sponsorship with earned access

A headless example in which a pilot earns the right to a catalog item. Completing a survey or a recovery is enough. The example consumes the receipts of the [objective evaluator](objectives.md) and changes nothing in the engine.

```sh
cargo test --locked --release -j 1 -p gravity-processes --example sponsor
cargo run --locked --release -j 1 -p gravity-processes --example sponsor -- examples/sponsorship/scenario.json
```

With no path, the example uses the copy of the scenario compiled into it. It prints the final grants as JSON, or exits with the first step whose reply differs from the authored expectation.

## Files

| Path | Holds |
| --- | --- |
| [`scenario.json`](../examples/sponsorship/scenario.json) | Fact kinds, routes, items and a script with the expected reply to each step. |
| [`sponsor.rs`](../crates/processes/examples/sponsor.rs) | The composition: enrollment, redemption, access, revocation and restart. |

All game policy is in the JSON. In the supplied one, the survey needs two scans of site 501 **and** one of site 502 within 60 seconds. The recovery needs beacon 601 **or** 500 kg of debris within 90 seconds. `items` lists the routes that authorize each item. The program refuses a policy with an unknown fact kind or route, an item without routes, or a goal the evaluator rejects.

## Who may send what

| Input | Sender | Effect |
| --- | --- | --- |
| `Client` with `Enroll` or `Access` | A player, under the actor the host authenticated | Starts a route, or asks whether an item is allowed. |
| `Observe` | The simulation authority | Commits events up to a cut. Each new receipt is redeemed in the same step. |
| `Redeem` | The authority | Handles a receipt that is delivered again. |
| `Revoke` | The operator | Withdraws what one route earned for one actor. |

A client request has no form that grants, redeems or revokes. A redeemed receipt must equal the one the evaluator retains, so an altered copy is `Forged`.

## Rules

- **Independent routes.** Access stands while at least one unrevoked grant from a listed route remains. Revoking the survey does not affect a recovery.
- **Duplicates.** A receipt grants once. Sending it again is a `Duplicate`, and it does not restore a revoked grant.
- **Revocation.** That actor cannot earn the revoked route again. Another route is still open.
- **Expiry.** An expired enrollment can be started again. An event at the expiry instant does not count.
- **Event times.** The evaluator would count an event resent with a new time as new progress. This host therefore keeps every event it has seen and refuses the whole batch with `ID_CONFLICT` if one changed.

## Restart

`Desk::apply` works on a copy and replaces the state only when the step succeeds. The receipt and its grant are therefore always saved together. `Restart` in the script encodes the state and its input journal, decodes and validates them, then replays the journal from the authored policy and requires an identical state.

The tests restart after every step of the scenario. They also repeat each step from the state before it, as after a crash before saving.

## Limits

- Events are scripted. A real host must produce them from committed simulation results and authenticate actors.
- Saving happens in memory. There is no database, file or killed process in this example.
- `Access` answers a question. It does not deliver, price or reserve the item, and a revocation does not recall one already handed over.
- All players share 128 active enrollments. Each route a player has open uses one. When all are in use, the next enrollment fails with `Error::Limit`, which prints as `BUDGET`. This is an error from `Desk::apply` and not a `Reply`, so the host must turn it into a message such as "enrollment is full, try again later". Nothing is saved, and existing enrollments, access and grants are unaffected. A place becomes free when a route is completed, or when the authority commits a cut at or after its expiry. Players cannot cancel an enrollment, and there is no queue or share per player.
- The event history and journal grow without limit. The evaluator keeps at most 4,096 objectives, and a player who repeatedly enrolls and lets routes expire uses them up. A real host needs a rate limit.
- Policy is fixed for the life of a save. There is no migration to a changed policy.
- The example is not registered as a `run-scenario` profile, because `profiles/` is outside this task.
