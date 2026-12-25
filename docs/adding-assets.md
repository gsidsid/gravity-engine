# Add an authored GLB

Run from the repository root with the Node version in [`.nvmrc`](../.nvmrc). The catalog compiler runs without Rust, a browser or a GPU.

```sh
npm ci --prefix apps/web
npm run --silent assets --prefix apps/web -- inspect examples/assets/relay.json
```

The [relay example](../examples/assets/relay.json) reports two imports and a `socket.port-a` binding with `error_m` equal to zero. Inspection writes no files.

## Add a model

Export a self-contained glTF 2 binary with exactly one scene and one embedded buffer. Use metres, right-handed, +Y up and +Z forward. Keep it under 8 MiB. Embed PNG or JPEG textures. External URLs and all glTF extensions, including material extensions, are rejected.

Save this starter as `examples/assets/antenna.json`. It uses the checked-in model so you can test the recipe immediately.

```json
{
  "schema": 2,
  "unit": "m",
  "basis": "RH +Y up +Z forward",
  "assets": [{
    "id": "antenna",
    "source": "apps/web/public/relay.glb",
    "credit": {"author": "Gravity Engine", "origin": "apps/web/scripts/pack.mjs", "license": "Local project fixture"},
    "sockets": [{"node": "socket.port-a", "outward": "+X", "up": "+Y"}]
  }]
}
```

Change `source` to your project-relative GLB path. Replace the credit and socket axes. Use unique rigid nodes for attachments or `"sockets": []` for decoration. Keep the ID stable when replacing art.

## Validate and pack

```sh
npm run --silent assets --prefix apps/web -- inspect examples/assets/antenna.json
npm run --silent assets --prefix apps/web -- pack examples/assets/antenna.json --out .local/antenna
npm test --prefix apps/web
```

A fresh pack reports `imports[0].action` as `imported`. Repeat the pack unchanged and expect `reused` with the same public manifest digest. A nonexistent socket must fail inspection.

**Public** — Serve only the approved `manifests.public.path` and its referenced files in `public/objects/`. Review embedded metadata and credits before release.

**Private** — Keep `restricted/` off the web server. It contains source recipes, provenance and the import cache. Keep private originals outside `apps/web/public/`.

## Check a physical attachment

1. To try the [shipyard example](../examples/workshop/shipyard.json), add `"workshop": "examples/workshop/shipyard.json"` at the top level of the starter recipe and change its asset ID from `antenna` to `relay-01`.
2. For your own workshop, match each `artwork[].asset` and `artwork[].credit` to the recipe asset’s `id` and `credit`. Pin `artwork[].sha256` to the corresponding `imports[].model.sha256` from inspection. Map each anchor’s node to its physical connector.
3. Repeat `inspect`. Expect a nonempty `bindings` list containing each intended connector with `error_m` ≤ 0.001 (1 mm). The example reports zero. An empty list means no physical connector was checked.

See [asset contracts](assets.md) and the [recipe schema](../apps/web/content/assets.schema.json).
