# Recipient views

What each observer may receive from `gravity-regions`, what the tests prove about it, and what the host still has to do.

```sh
cargo test --locked --release -j 1 -p gravity-regions --test recipient_views
cargo test --locked --release -j 1 -p gravity-fleet --test authority_control
```

The [first test](../crates/regions/tests/recipient_views.rs) covers what each recipient receives. The [second](../crates/fleet/tests/authority_control.rs) checks that seeing something gives no control over it. Neither needs a server, database or browser.

## The setup

One world, two groups with their own instruments, and two recipients who only get shares.

| Recipient | Channel | Range | Blocked by | Samples | Receives |
| --- | --- | --- | --- | --- | --- |
| Alpha | 7 | 120 m | a rock | every 100 µs, 10 µs delay | its own `Report` and `View` |
| Beta | 9 | 900 m | a hull | every 200 µs, instant | its own `Report` and `View` |
| Mate | none | none | none | on request | Alpha's shares, until 760 µs |
| Liaison | none | none | none | on request | one shared track, steps 2 to 6 |

Each history runs for nine steps. The test compares the serialized bytes given to every recipient. It also tries every combination of recipient, revision and handle in a fixed range, and compares which ones are admitted.

## What is checked

- **Hidden objects leave no trace.** Each history runs with and without a moving, flickering hidden object. It is hidden by occlusion, range, channel or missing assignment, with four global IDs that sort before, between and after the visible ones. All records, admitted actions and sensor states are identical. The visible count equals the result cap, so one leaked slot would set `truncated`.
- **The comparison can fail.** In every case, one change that unhides the object changes the records. Leaks added on purpose through a world revision, a world count, a dense index and a sort order are all noticed.
- **Records are scoped.** No record contains a global ID. The same search does find them in the private scanner state. A share leaves out the sender's identity, revision and handle, but [it does reveal where the sender was](#what-a-share-reveals-about-its-sender).
- **Late grants do not backfill.** A new grant yields the current reading only, with its original age. Older revisions are refused. Other recipients' records do not change when a grant comes or goes.
- **Revocation holds.** An expired or withdrawn grant yields nothing. A handle that is swapped or reused never exposes the new object under the old grant.
- **Replay matches.** The same inputs give the same bytes. Restoring from JSON at each of the nine cuts gives the same records and the same `Scanner` state, byte for byte. The crate turns on `float_roundtrip` in `serde_json` for this. A host that saves state another way must also keep every float exact.
- **Seeing is not controlling.** Both groups can track their public beacon. Neither can control it without a lease. A shared handle is not admitted by any view. This part uses a small lease table inside the test. The next section uses real leases.

## Control with real leases

The second test uses `gravity-authority` leases. An observer with an admitted track sends every claim, release, action and control sample it can build. It uses the object's handle and its global ID, and no lease, its own lease or the holder's exact lease name. It also copies the holder's session name.

- **The holder is not disturbed.** The world ends up exactly as if the observer had sent nothing, even when both send in the same tick. The holder can steer, act and release throughout.
- **Real ships behave the same.** With the `gravity-fleet` rules, a ship in sight cannot be claimed, steered, armed, cancelled, taken over, drained or have its feed closed. A holder's planned burn and manual thrust both run unchanged. The ships here have not named each other as service peers. A named peer in reach may work the feed valve without a lease, by design.
- **A lease covers one object.** The observer's own lease on a tug does nothing on the beacon.
- **Control changes hands only when a lease ends.** The holder releases it, or the host stops permitting it.
- **Hidden answers like missing.** For an object the observer cannot see, every receipt is the same as if the object did not exist, even while its owner holds a lease on it. A ship with its beacon off, and one out of range on the far side of the planet, also answer as if they did not exist. No one held a lease on those two.

The last point depends on the host's `Model::permit`. The test includes a rule that lets anyone claim whatever exists, and that rule does reveal the hidden object.

## What a share reveals about its sender

| Field | What the recipient learns |
| --- | --- |
| `origin_m`, `frame` | The exact position of the sender's instrument when it sampled. It is not rounded. Several shares show how the sender moves. |
| `emitted_us` | When the observed signal left its source |
| `expires_us` | The end of the grant or of the sender's own report, whichever comes first |
| `reading.direction`, `distance_m`, `flux_w_m2`, `hz` | Where the object was as seen from the sender, and the signal the sender received |
| `reading.uncertainty_m` | The range resolution of the sender's instrument |

Share only with recipients who may know where the sender was. The sender's name is left out, but a recipient who knows who was at that position can work it out. The test fails if a field is added to a share, so that this table stays complete.

## What the host must do

- **Permit control only for what the actor may see or owns.** Return `None` from `Model::permit` for anything else. An actor that may claim learns from `OCCUPIED` that someone else holds the lease, but not who.
- **Choose handles without revealing hidden objects.** The crate returns the handles it is given. Numbering them in world order, or leaving a gap for each hidden object, leaks through the numbers.
- **Give each observer its own revision.** `Scanner` does this. `Receiver::project` returns whatever revision the caller passes.
- **Take the observer from the authenticated session.** `View::admit` compares the observer in the request and cannot tell who sent it.
- **Keep share handles separate from the recipient's own.** Otherwise a shared handle could match an unrelated object in that recipient's view.
- **Withdraw share grants when an assignment ends.** Removing an object from `Receiver::scope` takes effect at the next sample. Until then the last report stands and can still be shared.
- **Treat delivered data as delivered.** Withdrawing a grant stops new packets. It does not recall one already sent, which stays valid until its `expires_us`.
- **Never send `Scanner` state or raw errors to a client.** The state holds global IDs.

## Known gaps

1. **Rounded ranges are not a privacy control.** `distance_m` is rounded, but readings are sorted by true distance and `flux_w_m2` is not rounded. A recipient can learn more about a visible object than the rounding suggests.

The tests do not cover network delivery, stored events, response timing or what an observer could infer from a hidden body blocking a visible one.
