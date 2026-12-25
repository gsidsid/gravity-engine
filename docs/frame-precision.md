# Reference frame precision

`Frame::lift` and `Frame::lower` change a state's parent at one instant. This page gives the range in which they meet the specification's handoff budget of 1 mm and 0.01 mm/s, the errors measured around it, and what the API refuses.

```sh
cargo test --release --locked -j 1 -p gravity-spatial --test precision_envelopes -- --nocapture --test-threads=1
```

That command prints every table here. Inputs are seeded. The figures below come from one Apple silicon Mac with Rust 1.90.

## Operating range

One lift and the lower that undoes it stay within budget when **all** of these hold.

| Quantity | Limit | Reason |
| --- | --- | --- |
| Distance from the parent's origin to the child's | 4e12 m, about 27 au | The parent position is stored in f64, whose spacing grows with distance |
| Distance from the child's origin to the state (the arm) | 1e10 m | Rotation error is proportional to the arm |
| Spin of the child frame | 0.01 rad/s at those distances | A position error of e becomes a velocity error of spin × e |
| Rotation | Normalized, as `rotation()` returns it | See the rotation guard below |

The test proves this corner from the error bound described next, so it does not depend on sampling. Origin speed was 30 km/s and local speed 1 km/s. A faster spin is fine closer in: position error is about 1.1e-16 × origin distance, and the velocity error is that times the spin. At 1 rad/s the budget holds at 1e10 m and fails at 1e12 m.

| origin m | arm m | spin rad/s | m | m/s | within budget |
| --- | --- | --- | --- | --- | --- |
| 1e12 | 1e6 | 0.00007292 | 8.9e-5 | 6.2e-9 | true |
| 4e12 | 1e10 | 0.01 | 3.6e-4 | 3.6e-6 | true |
| 1e14 | 1e6 | 0.00007292 | 9.2e-3 | 6.2e-7 | false |
| 1e10 | 1e3 | 1 | 1.1e-6 | 1.0e-6 | true |
| 1e12 | 1e3 | 1 | 8.8e-5 | 8.4e-5 | false |
| 0e0 | 1e11 | 0 | 1.4e-4 | 3.1e-12 | true |
| 0e0 | 1e14 | 0 | 1.5e-1 | 3.1e-12 | false |

The `false` rows are the failing guard cases. The same budget check that accepts the range rejects them.

## Checking the error in your own code

`lift` and `lower` succeed even when a distant origin absorbs the local position. To find out, use the variants that carry an error bound.

```rust
let (parent, bound) = child.lift_with_bound(state, ErrorBound::default())?;
let (local, bound) = sibling.lower_with_bound(parent, bound)?;
if bound.position_m > 1e-3 || bound.velocity_m_s > 1e-5 {
    // Choose a nearer common frame, or refuse the handoff.
}
```

- `ErrorBound` holds the largest position and velocity error as Euclidean norms. The default means an exact input. Pass the returned bound to the next call to cover a chain.
- The returned state is identical to that of `lift` or `lower`. Neither of those changed.
- The bound counts roundoffs from the actual magnitudes in the call and includes any departure of the rotation from unit norm. An input position error also adds spin × error to the velocity bound.
- The frame's origin, rates and rotation are taken as exact. Errors in an ephemeris are the caller's to add.
- A negative or nonfinite input bound is refused, as is a bound that overflows.

With an identity rotation, a 1 m position survives an origin at 2^52 m and the bound is below 1 m. At 2^54 m the position becomes 0 and the bound is above 1 m.

## Absolute and relative error

"Lift" compares the parent state with independent truth. "Return" compares the state after lowering it again with the original. "Share of limit" is the worst error divided by the bound the library returned for that case. Spins cycle through 0, 7.292e-5, 0.1 and 10 rad/s, so the return velocity column is dominated by 10 rad/s.

| origin m | arm m | lift m | lift m/s | return m | return m/s | return m relative to arm | share of limit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0e0 | 1e0 | 7.6e-16 | 4.6e-12 | 1.3e-15 | 4.6e-12 | 1.3e-15 | 0.31 |
| 0e0 | 1e6 | 6.8e-10 | 6.0e-9 | 1.2e-9 | 1.6e-9 | 1.2e-15 | 0.31 |
| 1e6 | 1e0 | 9.3e-11 | 5.0e-12 | 9.3e-11 | 7.8e-10 | 9.3e-11 | 0.83 |
| 1e6 | 1e6 | 7.6e-10 | 6.0e-9 | 1.3e-9 | 2.9e-9 | 1.3e-15 | 0.26 |
| 1e9 | 1e0 | 9.0e-8 | 4.6e-12 | 9.0e-8 | 7.7e-7 | 9.0e-8 | 0.81 |
| 1e9 | 1e6 | 8.7e-8 | 6.0e-9 | 8.7e-8 | 7.6e-7 | 8.7e-14 | 0.74 |
| 1e12 | 1e0 | 8.7e-5 | 4.6e-12 | 8.7e-5 | 7.6e-4 | 8.7e-5 | 0.79 |
| 1e12 | 1e6 | 8.5e-5 | 7.0e-9 | 8.5e-5 | 7.7e-4 | 8.5e-11 | 0.77 |
| 1e13 | 1e0 | 1.0e-3 | 4.4e-12 | 1.0e-3 | 9.8e-3 | 1.0e-3 | 0.90 |
| 1e13 | 1e6 | 1.0e-3 | 7.4e-9 | 1.0e-3 | 9.4e-3 | 1.0e-9 | 0.94 |
| 1e15 | 1e0 | 8.8e-2 | 4.4e-12 | 8.8e-2 | 8.6e-1 | 8.8e-2 | 0.79 |
| 1e15 | 1e6 | 8.5e-2 | 6.0e-9 | 8.5e-2 | 7.8e-1 | 8.5e-8 | 0.77 |
| 1e18 | 1e0 | 1.0e0 | 4.5e-12 | 1.0e0 | 1.0e1 | 1.0e0 | 0.21 |
| 1e18 | 1e6 | 9.0e1 | 7.8e-9 | 9.0e1 | 7.7e2 | 9.0e-5 | 0.81 |

The loss is in storing the parent position. `lower` itself is accurate for the state it receives, which the test checks separately. With a 1 m arm and an origin at 1e18 m, the arm is lost completely.

## Several parents

A turret at 20 m on a ship, 2,000 km from a moon, 4e8 m from a planet, 1.5e11 m from the system origin. The state climbs to the named frame and returns.

| turned around at | in that frame m | m/s | back at turret m | m/s |
| --- | --- | --- | --- | --- |
| ship | 2.1e-15 | 8.8e-15 | 2.3e-15 | 1.5e-14 |
| moon | 1.7e-10 | 2.4e-13 | 1.7e-10 | 1.7e-10 |
| planet | 3.9e-8 | 1.3e-12 | 3.9e-8 | 3.7e-8 |
| system | 1.6e-5 | 2.5e-11 | 1.6e-5 | 1.6e-5 |

Go through the nearest common ancestor. Routing by the system frame costs about five orders of magnitude over the moon. `Frame` does not choose the route.

| origin m | 1 cycle m | 100 cycles m | 10,000 cycles m | 10,000 cycles m/s |
| --- | --- | --- | --- | --- |
| 1e6 | 7.6e-11 | 7.6e-11 | 7.6e-11 | 9.2e-13 |
| 1e9 | 6.2e-8 | 6.2e-8 | 6.2e-8 | 6.0e-10 |
| 1e12 | 6.7e-5 | 6.7e-5 | 6.7e-5 | 6.1e-7 |

Repeating a handoff between the same two frames at one instant did not accumulate error. The state settles after the first cycle. This says nothing about handoffs with integration between them.

## Consistency in time

Lifted velocity must be the derivative of lifted position, and the derivative of lifted velocity must contain the frame acceleration, Coriolis and centripetal terms. Each path is sampled at an integer number of microseconds before and after an epoch above 2^53 µs.

| origin m | half step s | velocity gap m/s | acceleration gap m/s² |
| --- | --- | --- | --- |
| 1e3 | 0.5 | 5.8e-2 | 1.3e-2 |
| 1e3 | 0.015625 | 5.7e-5 | 1.3e-5 |
| 1e3 | 0.001 | 2.3e-7 | 5.3e-8 |
| 1e9 | 0.5 | 5.8e-2 | 1.3e-2 |
| 1e9 | 0.015625 | 5.7e-5 | 1.3e-5 |
| 1e9 | 0.001 | 1.0e-4 | 5.3e-8 |
| 1e12 | 0.5 | 5.8e-2 | 1.3e-2 |
| 1e12 | 0.015625 | 6.8e-3 | 1.3e-5 |
| 1e12 | 0.001 | 1.2e-1 | 5.3e-8 |

At 1e3 m the gap shrinks with the square of the step, as it should for a central difference. At 1e12 m a shorter step makes it worse, because position spacing is divided by the step. Use the velocity `lift` returns. Do not difference large coordinates to get one.

Epochs are compared as integers. A difference of 1 µs is refused from `i64::MIN` to `i64::MAX`, including above 2^53, where f64 cannot represent it. At 7.8 km/s that 1 µs would be a 7.8 mm error.

## Out-of-range values

| magnitudes | accurate | refused | digest |
| --- | --- | --- | --- |
| 1e-100 to 1e100 | 50000 | 0 | 0b379224acd38b50 |
| 1e300 to 1e308.2 | 47283 | 2717 | 406db3f15ae7cb36 |

Every accepted result was within its bound. Every refusal had a term within a factor of 16 of the largest f64. Replaying the seed gives the same digest of the output bits. Digests can differ between platforms because the generator uses `powf`.

Refused with an error: NaN or infinity in any field, overflow in the result, a mismatched frame or epoch, a frame that is its own parent, a zero or nonfinite quaternion, and a render offset beyond f32.

## Rotation guard

`Frame` refuses a quaternion whose norm is more than 1e-14 from one. The limit was 1e-12, which let a return error reach 7.2e-12 of the arm, or 1 mm at 1.4e8 m. At 0.9e-14 the return error is 7.4e-14 of the arm, or 1 mm at 1.4e10 m, and the bound includes it.

The limit leaves room for rotations composed without normalizing. In 200,000 random chains the norm was at most 3.3e-16 from one for a single `rotation()`, 1.1e-15 after 8 factors, and 6.6e-15 after 256. A caller that integrates attitude for longer has to normalize, as the specification requires.

## Known gaps

- `lift` and `lower` still return `Ok` when detail is lost. Only the variants with a bound report it, and no engine module uses them yet.
- `Frame::acceleration_m_s2` is checked for finiteness but `lift` and `lower` do not use it. A consumer that integrates in an accelerating frame has to apply it.

## Camera rebase

`render_relative` subtracts in f64 and then narrows. Errors are relative to the separation.

| common origin m | separation m | subtract, then narrow | narrow, then subtract |
| --- | --- | --- | --- |
| 1e6 | 1e1 | 5.3e-8 | 7.8e-3 |
| 1e6 | 1e6 | 4.4e-8 | 1.1e-7 |
| 1e9 | 1e1 | 5.3e-8 | 8.2e0 |
| 1e9 | 1e6 | 4.9e-8 | 7.9e-5 |
| 1e12 | 1e1 | 4.8e-8 | 6.6e3 |
| 1e12 | 1e6 | 4.6e-8 | 8.1e-2 |

## Method and limits of this evidence

Truth uses integer quaternions, whose rotation matrices are exactly rational, evaluated in double-double arithmetic. It shares no code with nalgebra's rotation. The oracle is itself checked against pure integer arithmetic. The limits are the library's own bounds. They count operations, with 32 roundoffs allowed for a normalized rotation, and were not adjusted to the results.

Broken copies of the library confirm that the tests notice. Each of these fails at least one: flipping the sign of the spin term in both `lift` and `lower`, dropping the origin, spin or norm term from the bound, inflating the bound a hundredfold, and restoring the old rotation guard.

Not covered: WebAssembly, x86, propagation between handoffs, frames supplied by the cosmos ephemerides, and serialized round trips, since the crate has no serialization format among its test dependencies.
