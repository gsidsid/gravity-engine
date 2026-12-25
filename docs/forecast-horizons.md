# How far to trust a forecast after losing sight of a target

A private forecast from [gravity-forecast](../crates/forecast/src/lib.rs) extrapolates the last observed state of another craft and assumes it does not maneuver. This page measures what that assumption costs when it is wrong. The checks are in [stale_tracks.rs](../crates/forecast/tests/stale_tracks.rs).

```sh
cargo test --locked --release -j 1 -p gravity-forecast --features flight --test stale_tracks -- --nocapture --test-threads=1
```

The `flight` feature is required. Without it the file compiles to zero tests.

## Scenario

Three craft follow a circular orbit of 200 km radius around a primary with μ = 10¹¹ m³/s². Pilot 1 observes craft 3 from about 12.4 km away. Craft 3 holds a plan that pilot 1 is never shown. It burns at full throttle, about 3 m/s², from 4 s to 12 s. The authority advances at 60 Hz. The query is made at 14 s.

*Observation age* is the time from the last cut to the query. *Horizon* is the time from the query to the predicted instant. The three ages place the cut before the burn (13 s), halfway through it (6 s) and after it (0 s).

## Position error against the authority

| Horizon | Age 13 s, cut before burn | Age 6 s, cut during burn | Age 0 s, cut after burn |
| ---: | ---: | ---: | ---: |
| 0 s | 144.4 m | 48.3 m | 0 |
| 0.25 s | 150.5 m | 51.3 m | below 1 µm |
| 0.5 s | 156.5 m | 54.3 m | below 1 µm |
| 1 s | 168.5 m | 60.3 m | below 1 µm |
| 10 s | 385.2 m | 168.9 m | below 1 µm |
| 60 s | 1,577.8 m | 767.0 m | below 1 µm |
| 300 s | 7,843.1 m | 3,904.9 m | below 1 µm |
| 600 s | 30,100.6 m | 14,752.9 m | below 1 µm |

Velocity error at 600 s is 120.2 m/s, 57.7 m/s and below 1 µm/s. The test asserts looser limits of 1 mm and 10 µm/s for the last column. In a control world with no burn, the largest position error over all ages and horizons is below 1 µm. Age by itself therefore costs almost nothing here. The error comes from the undisclosed burn.

The burn direction matters. An independent review tried 12 directions and found 5.8 to 37 km at 600 s, so 30 km is one case and not a typical or worst value.

## Validity

The sensor's window is 0.5 s. `inside_observation_window` is true only while age plus horizon is at most 0.5 s, so in the table only the first three rows of the last column qualify. Sampling a forecast at intermediate times does not refresh the track. The final reading is byte-identical with or without them.

`measurement_uncertainty_m` is the uncertainty of the original measurement and does not grow. In the 600 s row it still reads 0 while the error is 30 km. Use `extrapolation` for how far the target may have strayed.

## Extrapolation

Each `Relative` reading carries an `extrapolation`:

| JSON | Meaning |
| --- | --- |
| `{"state":"unknown"}` | The target came without `unseen` limits. The error could be anything. |
| `{"state":"within","radius_m":264.2}` | The target is within this distance of its predicted position if the limits are true. |
| `{"state":"unbounded"}` | Limits were given, but this method finds no finite radius. The target may still be bounded. |

The caller discloses the limits on the `Target`:

```json
"unseen": {"velocity_m_s": 0.5, "acceleration_m_s2": 3.125}
```

`velocity_m_s` is the largest error in the measured velocity. `acceleration_m_s2` is the largest acceleration from anything except the primary's gravity. The position error comes from `uncertainty_m`. These are the caller's assumptions. The forecast never reads them from the live target, and a wrong limit gives a wrong radius. Zero claims that the velocity is exact or that the target cannot thrust.

For position error *u*, velocity error *v*, acceleration limit *a* and time since the cut *t*, the radius is

```
u·cosh(w·t) + (v / w)·sinh(w·t) + (a / w²)·(cosh(w·t) − 1),   w² = 2μ / r³
```

where *r* is the lowest radius the predicted path reaches, less the reported radius itself. The radius is therefore widened until it contains its own consequences. When that never settles the state is `unbounded`. For small *t* the radius is close to u + v·t + ½·a·t².

With *a* = 3.125 m/s², full thrust at dry mass, and an exact fix:

| Time since cut | Reported radius | Hidden burn error |
| ---: | ---: | ---: |
| 6 s | 56.3 m | 48.3 m |
| 13 s | 264 m | 144 m |
| 23 s | 827 m | 385 m |
| 73 s | 8.4 km | 1.6 km |
| 306 s and later | unbounded | 3.9 km and more |

Every finite radius in the sweep contains the measured error. The radius allows thrust for the entire interval, which is why it is loose against an 8 s burn. A limit on total velocity change would tighten it, and is not implemented.

In this orbit the radius is about 77 km at 190 s, then climbs quickly and ends at about 86 km just after 192 s. That is a limit of the method, which assumes the strongest gravity anywhere inside the radius for the whole interval. It is not when a craft can reach the primary. A separate search over steered thrust at 3.125 m/s² found these closest approaches:

| Time since cut | Closest approach found |
| ---: | ---: |
| 180 s | 146 km |
| 240 s | 96 km |
| 270 s | 61 km |
| 300 s | 9 km |
| 313 s | 0.4 km |

From about 200 s to 300 s, `unbounded` therefore means only that the method cannot tell. Near 300 s the craft can pass so close to the primary that an acceleration limit alone gives no useful radius. The search was a one-off numerical check and is not part of the tests.

At the instant of the cut the radius is always `uncertainty_m`. Later, a position error as large as the distance to the primary is `unbounded`.

A second check compares the radius with a separate RK4 integrator. It applies the worst position error, velocity error and sustained thrust together in 26 directions, on a circular path, a falling path and an escaping path. All cases stay inside. The closest reaches 99.9999% of the radius at 2 s, so the radius is not padded.

The radius excludes solver rounding, below 1 µm here, and any error in the observer's own craft.

### Compatibility

`unseen` is optional, so existing worker requests decode unchanged and report `unknown`. Answers gain the `extrapolation` field. An older worker refuses a request that contains `unseen`. The browser SDK takes the limits as an optional argument of its forecast call and declares the three results in its types.

## Work and refusal

Work counts are deterministic charges, not timings.

| Forecast | Work |
| --- | ---: |
| One coasting sample at 30, 60 or 600 s | 3 each |
| Eight coasting samples, cut before the first | 24 |
| Own planned burn of 1, 10 or 30 s, sampled at 600 s | 66, 606, 1,806 |

Horizon and age do not change coasting work. Powered work grows by about 60 units per second of the observer's own burn. The counts are the same with and without the hidden burn, so they reveal nothing about it. Reporting a radius adds no charge. Its cost is capped at 64 rounds per sample.

A run given exactly its measured work passes. One unit less for the 30 s burn is refused with `WORK_LIMIT`. A stage beyond `horizon_us` and a work limit above 2,000,000 are also refused. After all three refusals the previous branch is still cached and returns the same bytes.

## Invalidation, restore and isolation

- **Before a new cut.** Worlds with and without the hidden plan give pilot 1 identical cuts and identical forecasts. Nothing tells the observer that the track is wrong.
- **After a new cut.** No cached stage is reused, and the prediction for 60 s moves by more than 100 m. Pairing the new source with the old target or the old craft is refused, even while the old signal is inside its own window.
- **Own edits.** Changing the second of three stages reuses only the first.
- **Restore.** A branch rebuilt from its saved source, target, craft and stages gives byte-identical readings from a cold cache. Exploring an alternative and returning does too. An authority saved during the burn reaches the same bytes at 60 s as the uninterrupted run.
- **No mutation.** Forecasting an own burn leaves the serialized authority unchanged.
- **No borrowed sight.** Pilot 1 cannot observe as pilot 2 or 3. Contact handles differ per recipient. Changing the source scope prevents cache reuse. When the host withdraws pilot 1's sight of craft 3, pilot 2 keeps its own.

## Limits

- The error table covers one orbit, one burn direction and one target. It is not a general accuracy claim.
- The host's contacts are exact in these runs. Contact, transfers and other forces count against the acceleration limit, and an impulse breaks it.
- Visibility is enforced when the host builds the observation. The forecast crate cannot tell whether a `Target` it is given was disclosed to that pilot, and a retained old cut can still be extrapolated after sight is withdrawn.
- `Source.valid_until_us` does not stop a longer forecast. Only the per-reading flag marks it.
- These are native runs. The SDK check, `apps/web/scripts/sdk.mjs`, compares the radius from WASM and native workers for one case with a finite radius. Nothing else here was compared.
