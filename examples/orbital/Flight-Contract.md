# Gravity Engine | Optional flight profile

This standalone conformance exercise tests one adapter. No flight type is part of the common engine envelope. Fixed-duration burns, vector naming and release assumptions are local to this profile. A flight projection maps generic outcomes to its own fields. Keep its protobuf package inside this plugin.

At release the sample payload already has the expected epoch and configuration. A real launch must bind the scheduled command to an identified post-separation payload and verify successful detachment before ignition. A delayed or failed separation skips the action. An accepted retry never shifts its time. The fixture accepts a maximum of 1 hour in a single burn, bounds its cases to the declared end and supports only the full-throttle main group. A real profile has its own content-dependent limits.

## Flight protocol v1

The kit includes `contracts/flight.v1.proto`, example decoded JSON and a scenario. Freeze the names and meanings below for the initial adapter. Have the integration owner compile the IDL into both languages, perform a binary round trip, test malformed lengths and unknown enums, then extend the versioned schema for sessions, snapshots and history as described in the main specification. The contract fixtures exercise decoded values only.

- One binary Protobuf envelope carries protocol major and minor, universe ID, system ID and exactly one typed payload. Enforce the size cap before decoding. Flight identifiers are 1–96 ASCII characters matching letters, digits, dot, underscore, colon and hyphen. Never encode a 64-bit integer through a JS Number. Diagnostic JSON uses decimal strings and the original snake_case names. Reject out-of-range integers, duplicate keys, missing required fields, infinities, NaNs and zero axes. Explicitly distinguish absent and zero where zero is meaningful.
- `ArmPlan` has `command_id, ship_id, owner_epoch, config_rev, lease_id, plan_id, snapshot_id, expires_us, burns[]`. Allow 1–64 burns, ordered by start and stable ID, each with a unique ID. Normalize an accepted thrust direction before use. Zero or negative durations fail. Initial maximum duration is 3,600 s per burn and maximum scheduled horizon is seven shared days. Use checked addition. A whole submitted set either schedules or fails.
- Each burn supplies `burn_id, start_us, duration_us, engine_group_id, thrust_axis, frame_id, throttle_ppm, reserve_mg`. Direction is force on the craft, a unit vector within 10⁻⁹ of unit length. Initial v1 freezes an inertial vector in the named frame. Throttle is an integer from 1 to 1,000,000. A guarded ignition requires the planned accessible propellant plus reserve. If a profile is variable use a conservative validated consumption bound or reject. Later tracked frames require an explicit feature and loss policy.
- Reserve half-open actuator intervals. Adjacent burns can share an edge. On overlap, missing actuators or insufficient admission lead, reject the set. Minimum admission lead is max(250 ms, 2 × server-estimated RTT + 50 ms). A plan receipt gives first effective time and a durable event ID. Fuel is never locked against actual damage. On skip, record the reason. A later independent burn retains its own guard.
- Normalize semantic fields in a tagged, length-delimited, versioned record for request equivalence. Canonical order, fixed signedness, explicit units, normalized zeros, no unknown action fields and preserved order when significant. Compare the validated canonical request on duplicate ID. Raw Protobuf output bytes are unsuitable for equivalence. Reserve removed field numbers and names. Reject incompatible capabilities before dispatch.
- For the conformance adapter the status vocabulary includes `SCHEDULED, MALFORMED, STALE_OWNER, STALE_CONFIG, NO_LEASE, EXPIRED, TOO_LATE, OVERLAP, BAD_AXIS, BAD_FRAME_OR_GROUP, ID_CONFLICT`. A projected `SKIPPED_FUEL` corresponds to an actual `SKIPPED` event with reason `FUEL`. The fixture's full-throttle restriction applies solely to its ideal engine. Standardize rejection precedence for combinations before public clients rely on specific errors.

## Reference exercise

The adapter reads one JSON array on stdin and returns one JSON array on stdout. Each record supplies an isolated scenario, a decoded plan envelope, an optional instantaneous mass loss and an optional checkpoint instant. Responses retain array order, case ID and status. Successful schedules return final vectors, exact fuel milligrams and ordered triples of subject, outcome and decimal instant. Write diagnostics to stderr. The kit runner rejects divergent event sequences, nonfinite states, mass discrepancies or differences over 0.1 m or 0.001 m/s. A local agent can supply an independent native executable or a Node wrapper that invokes its compiled WebAssembly module.

The test epoch lies just beyond the exact integer range of a JavaScript Number. In this fixture admission is one second before release, and plan expiry is 0.1 s before release. A confirmation received later remains valid. The tests distinguish a 12 kg puncture before ignition from the same mass loss one second into capture. Test-only punctures remove mass with no recoil. Real ruptures use the vent model.


## Execution and limits

Run from this directory.

```sh
node --test reference/flight.test.mjs acceptance/contract.test.mjs
node tools/verify.mjs
node tools/verify.mjs -- /path/to/your/adapter
python3 reference/independent_check.py
```

The third command is for a future adapter. The Python check requires NumPy and SciPy. The frozen expected records were generated from the JS adapter. They are regression fixtures, not independent truth. The independent numerical check covers the baseline trajectories and two-burn solution. The adapter exercises an in-memory JSON checkpoint, including mid-burn cases, and an already authenticated actor's local receipt map. It does not implement storage, lease issuance, actual sockets or generated wire bindings.

A cancel action ends the remaining scoped controls at its assigned instant. A takeover adds a new authority or control mode through a distinct extension. A manual control includes a short-lived server-issued window ID. The illustrative schema does not yet define session negotiation, window issuance, held-fire extensions, takeover, history or replication. Compile and exercise the IDL before adopting it.
