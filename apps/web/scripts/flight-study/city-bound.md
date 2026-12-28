# Street-wall shader cost controls

Run from apps/web against a production renderer-fixture build. The default course passes over the city. Use the same plans-enabled fixture and `--lowStreet` for the low corridor. Choose a new output directory each time.

```sh
node --test scripts/flight-study/city-bound.test.mjs
node scripts/flight-study/city-bound.mjs BUILD roof-proof --software --proofOnly --width 320 --steps 4 --warm 3 --timeout 600
node scripts/flight-study/city-bound.mjs BUILD roof-times --gpu --width 1280 --steps 32 --modes timed,zoom
node scripts/flight-study/city-bound.mjs BUILD roof-reverse --gpu --width 1280 --steps 32 --modes timed,zoom --reverse
```

The first rendering command uses Linux SwiftShader for a quick wiring check. It cannot predict timings on a physical GPU. The later commands request the disjoint timer extension. Omit `--gpu` to collect submission intervals without timer queries. Use `--family PROFILE_PANES` or `--family CITY_SHAPES` to inspect either other supported family. The default is `WALL_PANES`. Every arm uses only the main camera’s opaque, thin-instanced deferred draws carrying the selected define.

## Controls

| Arm | Work |
| --- | --- |
| proof | Replay the exact live draws in three scratch framebuffers and keep the production drawing on screen. No timing claims. |
| stock | Bound production program, original VAO, UBOs, ordinary uniforms, four outputs and depth. |
| flat | Identical vertex source and attribute bindings. A uniform returns constant values for all four outputs at the start of the fragment shader. The original material path stays linked. |
| lean | Same constant outputs. Transform positions using the original mesh, instance, chart curvature and jittered projection. For city shapes keep the real atlas corner and opposing-wall choice. |
| omit | Suppress those draws at the GL boundary. This also removes their depth, exposing previously hidden surfaces. |
| stock | Repeat the original control after the interventions. |

The proof runs at sample 1, halfway and at the final sample of each course. The outer two samples copy the scene depth present at the family's first submission. The middle sample clears depth so that nearer scenery cannot mask an error. Intervening draws from other families are excluded from the scratch copies. Read back the nonzero material kind as a **coverage mask**, then sample the depth texture and encode every float bit in a separate integer attachment. Report any new, missing or depth-changed pixels. The check covers the nearest surviving layer of that family at those poses. It does not prove equal hidden primitives or equal shading. The constant colors are deliberately wrong.

## Reading the result

Inspect `bounds.json` for the proof and timing groups. `trace.json` contains the original linked sources, attribute layouts, timer spans and failures. Each `pass-N.json` records the course, work, resolution and submitted camera frames. Compare stock against flat for the removable fragment cost, then flat against lean for the cost of the remaining vertex attributes, transforms for shading and interpolants. The lean draw still pays for instance and position fetches, clipping, triangle setup, depth and four attachment writes. Compare lean against omission only as a coarse bound because losing depth can make later draws more expensive.

Treat these as coupled interventions. Program switches, altered material inputs to later lighting, worker ordering and timer boundaries can affect the result. Check the two stock controls and repeat in reverse order. Pending or disjoint queries, changed internal resolution, wrong camera motion, missing draws, large changes in submitted index volume and failed depth or coverage checks invalidate the run. Neither these deliberately broken images nor the timing queries establish delivered frame rate or visual equivalence for a candidate change.
