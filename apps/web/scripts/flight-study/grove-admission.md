# Near tree admission

The local planting survey chooses trees within 55 m of a snapped point. Its
result arrives asynchronously. The individually grown form of a standing
tree has zero coverage at 47 m from the current eye to its ground-adjusted
root. The two distances can differ enough for a gardener to spend almost
its whole turn on a request that has already passed behind the ship.

This study changes only the selection of waiting jobs in a private build.
It keeps posted requests, accepted geometry, slot reservations, ordinary
withdrawals, branches and crown cards. It leaves the current drawing lists
intact. It does not modify the application camera or the scored route.

## Remote commands

Run these in `apps/web` on a remote Node 24 runner with the ordinary
release WASM and Chromium. Use new output directories for each comparison.

```sh
node --test scripts/flight-study/grove-admission.test.mjs
node --import ./scripts/flight-study/grove-admission-build.mjs scripts/renderer-fixture.mjs --root . --out ../../../runs/grove --native
node scripts/flight-study/grove-admission.mjs ../../../runs/grove ../../../runs/grove-flight --arms=fifo,rank,pause,glide
node scripts/flight-study/grove-admission.mjs ../../../runs/grove ../../../runs/grove-reverse --arms=glide,pause,rank,fifo
node scripts/flight-study/grove-admission.mjs ../../../runs/grove ../../../runs/grove-brake --stress --arms=fifo,pause,glide
node scripts/flight-study/grove-admission.mjs ../../../runs/grove ../../../runs/grove-zoom --zoom --arms=fifo,pause,glide
```

Each arm has its own fresh page and startup. Retain the frame logs and the
worker trace. The normal 60-step flight covers 320 m. To examine the longer
640 m corridor use `--steps=120` consistently in a separate comparison.
The safety exercise with `--stress` uses its own trajectory. It follows the
first quarter of the ordinary corridor, brakes and zooms in, backs up over
the same ground with a fixed attitude, then brakes and zooms again. Use
this exercise only to reveal exposure after changes of direction and lens.
The timing run never uses this trajectory.

## Reading the evidence

* `fifo` observes the original first-in first-out selection.
* `rank` gives an eligible job precedence over stale requests. It still
  posts the original head if every job is stale.
* `pause` also holds the queue if all remaining requests are stale. A
  candidate has to be behind the direction of travel by more than a metre
  and outside a 47.25 m eye radius during two steady advances.
* `glide` tests a further ceiling if other requests take up the released
  worker time. It can hold a forward tree while the eye is more than
  47.25 m above its snapped root after allowing two steps of descent at
  the observed rate. That extrapolation needs rechecking at every update.

The sampler reads the actual nested field of the plant shader using the
same lattice and triangular interpolation as `land/foliage.ts` and
`land/footing.ts`. It allows 25 cm of margin around the shader cutoff.
Unknown ground, tipped trees, changed lens, sudden camera displacement,
turns or stopping allow ordinary service. All policies recheck the queue
on every live view, including views that do not publish a new survey.

First reject logs with observer, timestamp, trajectory or renderer errors.
Compare the jobs actually dispatched. A request overtaken by another
request may free no time. The address comparison is a multiset over both
passes, ignoring slot routing. Worker milliseconds count only the replies
to requests both sent and answered within the measurement interval. They
are elapsed time on that worker, including contention. Compare actual
frame times separately and reverse arm order before interpreting gains.

Inspect `riskReached`, `riskMissing`, `riskUnknown` and the individual
`monitored` rows, then compare full-form presence against the first
`fifo` at matched eyes. `lostFull` includes conservative root candidates
whether or not the tree projects onto the screen. `failedBranch` records
when the trial also lacks a branch handover for a sampled candidate.
Unknown or unobserved rows are inconclusive. The monitor does not prove
pixel equality. The gardener uses species-specific sampling history, so
changed request order can affect later leaves even when all available
forms appear at the same times. No production admission change follows
from isolated worker savings or an unchanged radius count alone.
