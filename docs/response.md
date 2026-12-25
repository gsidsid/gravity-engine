# Send help to an incident

[`response.rs`](../crates/guidance/examples/response.rs) is a small dispatcher built on the [encounter director](director.md). It reads [an authored scenario](../examples/response/incidents.json), decides which group answers each incident and prints every decision. It has no graphics, database or wall clock.

```sh
cargo run --locked --release -j 1 -p gravity-guidance --example response
cargo test --locked --release -j 1 -p gravity-guidance --example response
```

Pass a path after `--` to run your own scenario. [`expected.jsonl`](../examples/response/expected.jsonl) holds the exact output for the authored one, and a test compares them.

## Who decides what

| Part | Owner |
| --- | --- |
| Which group suits an incident | The two policies in this example |
| How many responses a region holds, how often they start, and that a group is sent only once | The director |
| Whether the origin can really launch, travel, recalls and time | The host in this example |

| Policy | Rule |
| --- | --- |
| `nearest`, for civilian regions | The open civilian group that arrives first |
| `measured`, for theater regions | The weakest open theater group that matches the threat and is in reach, then the one that arrives first |

Ties go to the lower group ID. Neither policy sends a group that would need more than 366 days, which is the longest trip the director accepts. A region names its policy, so one run uses both.

## The authored run

| Time | What happens |
| ---: | --- |
| 60 s | Alder is 10 s from incident 101, but its origin is closed. Birch goes, 42.4 s away. |
| 120 s | For theater incident 102, Cedar would arrive first but is too weak. Elm is stronger than needed. Dogwood goes and will arrive at 1,320 s. |
| 200 s | Incident 107 is turned away. Three more urgent or older ones already fill the queue. |
| 240 s | Birch is proposed for 104. Its origin closed at 215 s, which is not reported until 290 s, so the host declines. |
| 240 to 360 s | Cedar is ordered back from 103. The order arrives at 270 s, 90 s into the trip, so Cedar is home at 360 s and leaves for 104 at once. |
| 430 s | A second recall arrives 10 s after Cedar reached 104. It has no effect. |
| 720 s | Incident 105 has waited longer than 480 s and lapses. |
| 1,200 s | The observation window ends. Dogwood is still on its way, and 108 is waiting because the region allows one response. |

## Records

Each line is one JSON record with `t_us`, the time since the epoch.

- `assessed` lists every group with its travel time and a verdict: `chosen`, `eligible`, `closed`, `away`, `wrong_role`, `too_weak` or `too_far`. `closed` means that the closure was reported or that the origin has refused a request. The outcome is `proposed`, `no_group`, or `held` with the director's reason. It is written only when it changes.
- `dispatched` gives the group, ticket, arrival time and the end of the observation behind the decision.
- Every reported incident ends as one of `dispatched`, `turned_away`, `lapsed`, `withdrawn` or `still_waiting`.

The last line replays the run from its first active response and says whether the result is identical.

## Rules worth knowing

- **One clock.** All work happens at integer microseconds that the host passes to `step`. At one instant the order is: arrivals and returns, recalls, new reports, then one decision that covers both policies. An arrival therefore wins over a recall that lands in the same microsecond.
- **Hidden incidents.** Policies receive a `Sight`, which has only reported incidents in covered regions, group status as reported, and coverage. An incident that is never reported, or lies in an uncovered region, changes no record.
- **Bounded queue.** All regions share one queue. When it is full, the least urgent incident is turned away for good, and then the newest.
- **Refusals.** When the host refuses a closed origin, the dispatcher does not ask it again. The incident keeps its place, and the next decision offers another group if one is free.
- **Recalls.** A group keeps its claim and its region's slot until it is home, not when the order is given. The director's `Close` is sent at that point. A recalled incident gets no second response.
- **Late arrivals.** A response is not tied to the observation that started it. `still_out` reports one that outlasts the window. In a longer run it arrives at the promised microsecond.
- **Replay.** A save holds the director, the decision clock, the queue, the open responses, undelivered recalls and refusals. It opens only with the scenario it came from. It contains host truth, so never send it to an observer.

## Limits

- Groups travel in straight lines at constant speed. There is no orbital motion, fuel or danger on the way.
- Each incident offers one group per decision. If the host refuses it, or two incidents want the same group, the loser waits for the next decision even if another group is free now.
- A closed origin stays closed, but a group that is already out can still return to it.
- The host answers every proposal in the instant it is made, so proposals never expire here. The director's own tests cover that.
- Saves are kept in memory. No database or killed process is tested.
- The dispatcher knows the status of all groups. Only incidents and closures can be hidden or late.
