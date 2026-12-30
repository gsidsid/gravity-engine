# Authoring and optional spatial clients

The [catalog compiler](../apps/web/scripts/content/catalog.mjs) runs in Node without a browser, GPU, database, WebAssembly or Rust build. It imports already authored GLB files. An optional [workshop check](../examples/assets/check.mjs) compares the compiled art with the actual Rust assembly. The [presentation modules](../apps/web/src/presentation/) consume authorized observations and ordinary Babylon objects. A simulation, forecast or replay can run without any of these clients.

## Run a focused check

From the project root, use the Node version in `.nvmrc` and `npm ci --prefix apps/web`. All recipe and source paths default to the project root. To import from another tree, pass `--root /absolute/path` and use paths relative to that directory.

```sh
npm run --silent assets --prefix apps/web -- schema
npm run --silent assets --prefix apps/web -- migrate examples/assets/legacy.json
npm run --silent assets --prefix apps/web -- inspect examples/assets/relay.json
npm run --silent assets --prefix apps/web -- pack examples/assets/relay.json --out .local/asset-pack
(cd apps/web && node --test tests/assets.test.mjs)
```

`migrate` prints a new document and leaves the source alone. Recipe 1 used `file` with an implicit glTF basis. Recipe 2 uses `source` and explicitly declares the basis and metre unit. Ambiguous predecessors, unknown fields and unsupported versions fail. The original orbital-lab generator and its older panel-count migration remain independent.

For an atomic material edit, change the second asset's `colors[0].rgba` in [the sample](../examples/assets/relay.json), then repeat `pack`. Inspect `imports[].action`, `key`, `model.sha256` and `manifests.public.path`. The untouched model should report `reused`. The modified model should report `imported`. Use `--force` for an uncached conversion and compare public manifest hashes. `inspect` always converts from source and writes nothing.

| Additional check | What it exercises |
| --- | --- |
| `npm run assets:workshop --prefix apps/web` | Builds the locked Rust compiler, applies a revision patch, packs and reopens a restricted workshop document, then compares the original, replacement and absent-art assemblies. `-- --prebuilt` explicitly reuses an existing release binary and records its hash. |
| `npm run assets:bench --prefix apps/web` | Saves 50 distinct recipe edits in isolation. Reads the new GLB material with glTF Transform, checks the unchanged sibling is reused and tests five invalid names with repairs. |
| `npm run presentation --prefix apps/web` | Builds a Vite test entry, creates a fresh catalog and runs Playwright on a temporary loopback port. Records the fixture, assertions, timings, WebGPU device, source revision and image digest. Use installed Chrome or set `GRAVITY_BROWSER=chromium` for Playwright's Chromium. |
| `npm run visual --prefix apps/web` | Uses the existing worker build, host JS dependencies and port 5195. Checks the original screenshots, worker startup failure and WebGPU device recovery. Setup is in the [browser guide](../apps/web/README.md). |

The presentation command prints a unique output directory under `apps/web/artifacts/presentation/`. It writes `report.json` and `frame.png` on success. Browser failures leave a trace, screenshot and failing assertion. No command approves visual baseline changes.

## Bind an external model

1. Export one binary glTF 2 scene in metres. Use right-handed +Y up, +Z forward. Put each connection on a uniquely named node with a rigid world transform. A nest of fixed transforms is fine.
2. Copy the [minimal legacy example](../examples/assets/legacy.json) through the migration command or adapt the [current recipe](../examples/assets/relay.json). Each entry needs a stable ID, local source, attribution, license and socket list. A decorative model may use an empty list. Omit `workshop` for profiles without ship assemblies.
3. Specify each connector's local outward and up axes. The relay node uses +X outward and +Y up. The importer composes its ancestors and converts world vectors `(x,y,z)` to simulation `(z,x,y)`. It compares the GLB digest, authored anchor and physical connector within 0.001 m, and outward and up vectors within 0.00001. Duplicate names, animated attachment chains, shear and mirrored frames fail.
4. An optional `fallback` names another asset in the same manifest. Its sockets must agree. An optional `colors` entry replaces a named material's glTF base color. `prune` calls glTF Transform while preserving empty leaves and attributes. The compiler validates the transformed bytes again and checks that attachment poses and animation targets survived.
5. If the workshop references the changed asset, update the workshop artwork digest in a new draft. The compiler refuses a stale binding. The [cross-language fixture](../examples/assets/check.mjs) demonstrates this without changing a checked-in design.

### Publication and freshness

The [schema](../apps/web/content/assets.schema.json) is checked by Ajv. [The importer](../apps/web/scripts/content/import.mjs) uses Khronos Validator, glTF Transform NodeIO, its world transforms and bounds, and Sharp for embedded texture checks. It reads only declared sources, verifies their resolved paths stay inside the import root, and checks them again before publishing. Inputs must remain stable over a run. The revision covers source digests and the compiler profile. The per-model conversion key covers GLB bytes, edit parameters, socket declarations, compiler sources, dependency lock, Node, platform and architecture. A camera edit has no geometry dependency.

Each release follows the [gravity-content](../crates/content/src/lib.rs) format 1 manifest layout. Each scope has its own `<sha256>.manifest.json` and content-addressed objects. Completed files publish through same-directory links without overwriting older bytes. No mutable current pointer can be moved backwards by a slower job.

- Public entries use `gravity.glb.1`. The JSON descriptor pins a companion `objects/<sha256>.glb`, byte length, bounds, material names, animation targets and socket poses. The entry's dependency names its fallback. The browser verifies every hop.
- Restricted entries use `gravity.glb.source.2`. They retain the conversion recipe, source provenance, compiler version and optional workshop fingerprint. Import reuse records stay under `restricted/imports`. Keep that tree private.
- Authorize the manifest digest outside this client. Only expose the selected public release and its reachable objects. A digest checks integrity. It does not grant access. Source GLB metadata, geometry, animations and credit fields are public when the model is published. Review them before distribution.
- The Rust workshop owns physical validity, authority state, instance identities, assembly definitions and their replay history. The visual catalog cannot change those records.

The bounded profile accepts up to 128 entries, eight fallback hops, 8 MiB per GLB, 64 MiB each of declared GLB input and output, a 1 MiB JSON envelope, 2,048 nodes, hierarchy depth 64, 500,000 submitted vertices and 1,500,000 submitted elements per model. It accepts embedded PNG and JPEG only. The [shared preflight](../apps/web/src/presentation/glb.ts) rejects external and data URIs, loader extensions, nested scripts, excessive accessors and unsupported payloads before decoder allocation. Compressed mesh extensions and animated attachment chains need a separately verified local tool profile. No public decoder CDN is configured.

## Build a client tool

Use [the test entry](../apps/web/tests/presentation/probe.ts) as a small composition example. The general API lives in [views.ts](../apps/web/src/presentation/views.ts). Register ordinary imports and supply only the host capabilities an extension needs.

```ts
const feed = new Observations({ source: 'draft', generation: 6n })
const registry = tools<typeof host>(spatialTool<typeof host>(), instrument)
const sceneView = registry.open('space', host, feed)
const gauge = registry.open('thermometer', host, feed)
feed.publish(snapshot)
sceneView.select({ id, epoch, element: 'socket.port-a' })
sceneView.suspend()
sceneView.resume()
gauge.dispose()
sceneView.dispose()
```

- Supply already authorized entity IDs, lifetimes, positions and named fields. A feed owns one immutable source and generation. Each snapshot has a monotonic publication sequence, revision, frame, integer microsecond sample and expiry. A replay seek advances publication sequence even when sample time decreases. A changed frame, seek or explicit discontinuity breaks interpolation. A vanished entity, component or sub-element clears its selection.
- Drive `observeTime` from the source clock. A new live cut cannot roll back the known time or silently restore expired controls. Pass a typed sink only for a live feed and submit against the exact displayed snapshot. `disconnect()` leaves stale telemetry, rejects further writes and publications, and requires the owner to reconcile before opening a new feed.
- [The example inspector](../apps/web/tests/presentation/inspector.ts) imports its own namespace, Ajv schema, migration and DOM output. Builds that omit this module omit the instrument. [Input contexts](../apps/web/src/presentation/input.ts) arbitrate configurable priority, edge, hold and dead-zone bindings. Release input ownership in the tool's suspension hook. Bind long-lived callbacks to the context signal. Confirmed effects use an independent ordered cursor, generation and a 512-ID deduplication window.
- [AssetLibrary](../apps/web/src/presentation/library.ts) shares a Babylon AssetContainer between consumers of one descriptor. Acquire a model with its observed entity ID and an optional AbortSignal. Release it exactly once per consumer, or abort its owner. Each lease has its own transform and socket handles. The last release closes the container. Defaults allow a 256 MiB estimate and 32,768 imported nodes across instances. Estimates account for compressed source, decoded attributes and texture uploads. They do not measure actual driver memory.
- [Spatial policies](../apps/web/src/presentation/space.ts) convert simulation coordinates to render `(y,z,x)` after subtracting a nearby origin in float64. Quaternion vector parts use the same cyclic permutation. Physical, distant and symbolic policies keep source measurements intact. [Trajectory overlays](../apps/web/src/presentation/path.ts) consume caller-supplied smooth intervals, angular rate bounds and samplers. Split at each event. Refinement checks projected quarter samples against a 0.75 CSS pixel target under a finite sample budget. Point refinement assumes a locally unimodal chosen interval.
- [Terrain](../apps/web/src/presentation/terrain.ts) consumes version 1 indexed top triangles from `target/release/gravity-surface --terrain examples/surface/landing.json`. The exact [fixture](../examples/surface/landing-terrain-v1.json) includes an epoch, frame and rotation rate. A slot retains the active patch during loading, discards superseded requests and supports a temporary interaction pin. Its shared vertices avoid re-triangulating tile boundaries. This implementation covers a bounded raised patch. Planet-wide spherical LOD selection remains open.

## Measured decisions

| Upstream facility and fixture | Local extension and evidence |
| --- | --- |
| glTF Transform and Khronos Validator can read conventional models, including resource forms unsuitable for a bounded local profile. | Apply resource limits before decoding and verify domain-specific connector poses afterward. [18 Node checks](../evidence/assets/tests.log) include invalid paths, stale jobs, malformed files, texture limits and selective rebuilds. [Inspection](../evidence/assets/inspection.json) found zero error at shipyard connector 9. |
| The actual Rust compiler can load a draft and restore a packed workshop. | The [art swap](../evidence/assets/workshop.json) preserved one physical digest and all member/socket transforms across three distinct display digests. [50 warm edits](../evidence/assets/edits.json) had 63.39 ms p95 on this M2, 45 correct replacements and five intended failures. This measurement covers a two-model catalog in one process. |
| Babylon's `useLargeWorldRendering` worked in a fresh JavaScript realm with 0.00420 px maximum CPU projection error. Enabling it after a standard engine in the same realm produced 1,314 px maximum CPU projection error despite 32 successful ray picks. | The optional adapter uses one explicit rebase owner and rejects a second floating-origin owner. Its [production-bundle check](../evidence/assets/presentation.json) measured 0.00456 px worst drift at astronomical coordinates, 32 stable picks, and 0.000082 px across the landing patch. All 1,089 kernel vertices and 2,048 triangles matched. |
| Babylon owns picking, graphics recovery, layers, containers and shaders. | The [captured fixture](../evidence/assets/frame.png) ran WebGL 2 on Chrome 159 and M2 Metal. It also initialized WebGPU, loaded and picked the model. A separate forced backend failure recreated the canvas. Twelve repeated view replacements kept residency and observer counts stable. [Worker recovery and both existing references](../evidence/assets/playwright.log) passed without changing baselines. |

The freeze check injects the DOM lifecycle event because this foreground headless browser did not emit a freeze on request. Actual operating-system suspension, sustained graphics budgets, GPU residency telemetry, cross-browser parity and production asset distribution remain unverified. The native WebGPU check uses WGSL. GLSL compiler downloads are disabled.
