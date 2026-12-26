# Irregular bodies: what assumes a sphere today


| Part | Today | Where |
| --- | --- | --- |
| Shape | Height above a sphere, never negative, at most 12% of the radius. Radius at least 1 km | `crates/environment/src/planet/mod.rs` |
| Local up | Direction from the centre | `planet/mod.rs`, `planet/patch.rs` |
| Landing patch | A flat chart on the sphere, at most a quarter of the radius. The sandbox asks for 20.5 km, so its radius must be above about 82 km | `planet/patch.rs`, `apps/worker/src/planet.rs` |
| Gravity in flight | `Field` is a trait and accepts any pull. But live flight calls `PointMass` directly | `crates/dynamics/src/lib.rs:43`, `crates/dynamics/src/flight.rs:255`, `crates/flight/src/lib.rs:566` |
| Gravity model beyond a point | Second zonal harmonic only, not valid below the reference radius | `crates/dynamics/src/perturbations.rs:64` |
| Many worlds | Each world pulls as a point | `crates/cosmos/src/motion.rs:323` |
| Free flight | `coast` is a two-body solution. Used by flight, forecast, interception, guidance, coupling and custody | `crates/flight/src/lib.rs:392`, `crates/forecast/src/flight.rs:314`, `crates/guidance/src/transfers.rs:83`, `crates/coupling/src/lib.rs:39` |
| Ground avoidance | An orbit whose lowest point is above one radius counts as clear | `apps/worker/src/sandbox.rs:235`, `crates/forecast/src/flight.rs:240` |
| Sandbox | Earth's radius and pull are constants | `apps/worker/src/sandbox.rs:12`, `apps/worker/src/descent.rs:27` |

## A possible way (a proposal, not a decision)
1. Base figure: three half-axes, or a coarse closed mesh. The present sphere is the case of equal axes and must keep its exact heights.
2. Heights are measured along the figure's normal. Craters and beds already work in body coordinates, so they carry over. An ellipsoid leaves one height per place. A two-lobed body needs the mesh.
3. Gravity from the same figure with uniform density. Outside a bounding sphere, a few harmonics. Inside it, the pull of the closed mesh, which is exact for uniform density.
4. Up for weight, landing legs and the horizon is against pull plus spin, not from the centre. On a fast small body they differ clearly.
5. `coast` stays for far away. Inside a set distance, flight uses numerical integration with the same `Field`, and ground avoidance uses the largest radius of the figure.
6. Fields must give the same bits on every machine, so no `ln` or `atan` from the system library in the mesh formula, or a shared implementation.
