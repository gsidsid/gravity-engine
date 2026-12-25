# Browser edit latency on the M2

Both warm browser checks passed in all six workload combinations. The run took 91.52 seconds, including isolated worktree setup, indexing, browser startup and a clean restart. It exercised 1,200 edits, including 120 introduced failures and 120 repairs. All expected failures were detected. No measured edit exceeded its deadline or returned an incorrect verdict.

## Reproduce

Use the project's Node version, installed Chrome channel and `npm ci --prefix apps/web`. No Rust build, game server, external network or database service is required once those dependencies are installed.

```sh
node tools/iteration/browser.mjs --preview
node tools/iteration/browser.mjs
node tools/iteration/browser/verify.mjs evidence/iteration/browser/run-2ab654ed71e9-3hEb8u
```

The final command rechecks the recorded trial archive, current source revision and derived results without launching Chrome. Use the output path printed by the second command for a new run. The [method and options](../tools/iteration/browser/README.md) describe exactly what the runner changes, measures and excludes.

## Observed warm latency

Each row covers 50 edits per path per worktree. Times are milliseconds. “First” reports p95 through the source check and assertion. “Total” includes the receipt and workload verification. The first two columns identify simultaneous worktrees and unrelated project data volume.

| Worktrees | Volume | Instrument first | Instrument total p50 / p95 / max | Camera first | Camera total p50 / p95 / max |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Small | 101.3 | 99.4 / 103.2 / 115.5 | 104.7 | 101.0 / 105.2 / 108.0 |
| 1 | 1× | 103.9 | 99.8 / 104.2 / 105.1 | 103.2 | 101.4 / 104.1 / 157.5 |
| 1 | 10× | 107.2 | 99.3 / 107.4 / 155.5 | 105.7 | 101.5 / 106.0 / 122.4 |
| 3 | Small | 104.5 | 99.3 / 105.1 / 138.1 | 107.3 | 101.6 / 107.7 / 135.5 |
| 3 | 1× | 102.7 | 99.4 / 102.9 / 110.1 | 104.3 | 101.6 / 104.6 / 108.7 |
| 3 | 10× | 103.1 | 99.0 / 103.4 / 259.5 | 104.3 | 101.4 / 104.5 / 262.5 |

The largest padded p95 increase over its corresponding small workload was 4.23 ms. All padded cases stayed below the specification's growth bound of 1.25 × small p95 + 50 ms. The absolute p95 targets were 2,000 ms for the instrument and 3,000 ms for camera edits.

The dominant measured delay was Vite's file watch, about 95–97 ms p95. Browser work took at most 0.5 ms p95 for the typed DOM projection and 4.8 ms p95 for rendering, picking and full pixel readback. At 10× with three worktrees, maxima reached 259.5 and 262.5 ms. Inspect the distributions before extrapolating from medians.

## Scope and receipts

- The [summary and per-lane configuration](../evidence/iteration/browser/run-2ab654ed71e9-3hEb8u/summary.json) record Node 24.16.0, Vite 8.4.6, Chrome 159.0.8154.113, WebGL 2 on Apple M2 Metal, a 384 × 256 drawing buffer and a fixed snapshot above JavaScript's safe integer range.
- The [trial archive](../evidence/iteration/browser/run-2ab654ed71e9-3hEb8u/trials.ndjson.gz) contains 1,200 measured verdicts and 16 exact restart comparisons. The [event archive](../evidence/iteration/browser/run-2ab654ed71e9-3hEb8u/events.ndjson.gz) retains progress and early verdicts. Each lane rejected a superseded reply, then caught a transitive calibration change and its repair.
- The measured edits transformed 1,200 changed modules and issued 1,200 HTTP requests. They touched one worktree file per edit with 437,436 bytes written, 874,872 bytes read and 1,553,868 HTTP body bytes. They read back 235,929,600 bytes from the GPU. They did not request another model, rebuild geometry, compile another shader or traverse the padded directories.
- Peak sampled Node process RSS was 389,627,904 bytes and peak sampled renderer JS heap was 17,620,612 bytes. These figures exclude driver allocations. Browser startup took 423 ms. Initial GLB conversion took 147 ms and the fixture type check took 2,054 ms. Cold worktree and indexing times are itemized separately.
- At 10×, each Vite root included 100,000 unrelated definitions, 10,000 asset references, 1,000 test groups, an index and a dormant 50,000-object world. The tested dependency set stayed fixed. One worktree meant no other lane from this runner. Other host activity remained uncontrolled. A genuinely larger dependency set, other hardware and the full game need separate measurements.
