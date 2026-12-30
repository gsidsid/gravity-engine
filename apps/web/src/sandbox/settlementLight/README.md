# Settlement light

The shadow caster is the structural mesh generated for each lot. Viaducts, open supports and overlapping wings all use their own triangle silhouettes. A lower sun extends the projection across roads and hillside receivers. Direct light fades over the last 18% of a 2.6 km ray.

## Integrating new architecture

- In `districts/index.ts` call `relight.collect(batch, mesh, matrices)` after all transforms are populated and before LOD compaction. The collector borrows position and index arrays and copies each matrix once. Meshes use the existing site chart, metres and Y-axis turns. Vertex displacements in a custom shader need equivalent caster positions.
- The `mass` stage casts at every range. The `fittings` stage casts only in the high-resolution tile. Keep major overhangs and spans in the structural batch. Keep moving shapes in `motion` to avoid permanent shadows. Tiny `services` details can receive light without entering the depth map.
- In `districts/materials/survey.wgsl.ts`, `exposure(site, normal)` gives direct visibility in X and sky visibility in Y when `STREETS` is defined. The flight and inspection materials share this survey. Apply direct visibility to the sun and its specular lobe. Apply sky visibility to ambient and reflection terms. Keep emissive windows, route lights and fog independent.
- In `districts/streets.ts` interpolate `settlementGLSL` after `routeRecord` and `terrainReceiver` after `pave`. The current `GRADED_SITE` terrain adapter uses the fragment variables `landPoint`, `side`, `sun` and `beamTint()`. Keep these available if replacing the terrain material.
- The route texture owns the combined data and its context recovery. Pass the road record count to `settlementAtlas`. The existing route headers in RG and all road records stay intact. At 256 texels wide, the combined texture can use up to 2048 rows or 8 MiB. Incompatible surveys and scenes without float textures skip the receiver.

## Verification

Run `node --test apps/web/tests/settlement-light.test.mjs`. Inspect the courtyard, an exposed bridge and a rooftop from both sides of the sun. The high-resolution tile selects the nearest district within 1,375 m from the observer. Changing that selection or changing the reference sun triggers a projection update and a texture upload. Holding position and changing simulation time alone cause no uploads.
