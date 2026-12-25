# Upgrading saves when plugins change

A save records the version of every module and a fingerprint of every registered type. `Composition::restore` opens a save only when both match the running build. `Composition::migrate` converts an older save, or refuses it. It never returns a partly converted one.

The [upgrade matrix](../crates/composition/tests/upgrade_matrix.rs) checks these rules with two small plugins. `press` produces batches. `tally` is an optional consumer that mirrors them. Version 1 counts units and version 2 counts grams, at 250 g per unit.

```sh
cargo test --locked --release -j 1 -p gravity-composition --test upgrade_matrix
```

## Example records

The save is taken at 15 µs, with three actions pending. Action 5 was scheduled by an earlier lot.

| Record | Version 1 | Version 2 |
| --- | --- | --- |
| `press.batch`, station 1 | `{"hot": 12, "ready": 4, "lots": 1}` | `{"hot_g": 3000, "ready_g": 1000, "lots": 1}` |
| `tally.count`, station 1 | `{"ready": 4, "lots": 1}` | `{"ready_g": 1000, "lots": 1}` |
| Pending `press.make`, action 2 | `{"units": 3}` | `{"grams": 750}` |
| Pending `tally.audit`, action 3 | `{"strict": true}` | `{"strict": true}` |
| Pending `press.release`, action 5 | `{"units": 12}` | `{"grams": 3000}` |

The clock, action IDs, committed facts, seed and next entity ID do not change. `tally.audit` has the same schema in both versions, so it stays at type version 1 while its module moves to 2.

## Writing an upgrade

1. Change the type and append one `Conversion` to its `MIGRATIONS`. The type version is the number of conversions plus one. Do this for operations as well as components, because pending actions are saved with their payload.
2. Raise the module version, and the exact version in the `requires` entry of every consumer. A build whose consumer asks for another provider version does not compose.
3. Rename a field when its unit or meaning changes, as `hot` becomes `hot_g` here. Older code then fails to read the new value instead of misreading it.
4. Put `#[serde(deny_unknown_fields)]` on every saved type. Without it, a conversion that forgets to rename a field can lose the old value without an error. That happens when the new field is optional or has a default. A new field that is required is still refused, with `missing field`.
5. Return an error from the conversion when an old record has no safe meaning in the new version.
6. Order systems that depend on another plugin with `Before(phase)` or `After(phase)`. Registration order then has no effect on the save.

Adding a new type to an existing module, or removing one, is not an upgrade that `migrate` can do. Such a save is refused with `unknown or missing type in save`, even if the module version is raised.

## What is accepted and refused

| Attempt | Result |
| --- | --- |
| Migrate 1 to 2, either registration order on either side | Accepted, same records |
| Migrate the producer without the consumer installed | Accepted |
| Restore a version 1 save directly in version 2 | `incompatible checkpoint` |
| Migrate a save from a newer module version | `unsupported module transition` |
| Type version 0, or newer than the build | `unversioned schema change` |
| Schema changed without a new type version | `unversioned schema change` |
| Consumer or provider added or removed between save and build | `unsupported module transition` |
| Consumer hidden from the manifest but still in the save | `unknown or missing type` |
| Compose a consumer without its provider, or with another version of it | `tally requires press@2` |
| Migrate the same save twice | `unsupported module transition` |

## Failed upgrades

`migrate` takes the save by value and returns either a complete new save or an error. Three cases fail at different depths: in the second entity's batch, in a pending action, and in a cross-record check after all five records were converted. Each time the stored version 1 bytes are unchanged, still open in the old build and play on to the same end state.

Hosts must replace the stored save only after `migrate` returns `Ok`. The tests do this with an in-memory slot. They do not cover a crash while a database writes the result.

## Rolling back

There is no downgrade. An older build refuses an upgraded save as written. Do not edit the version labels to force it open. A relabeled save is refused only if one of its records no longer decodes or validates. Otherwise the old build opens it and can misread it. In a review probe, a field kept its name while its unit changed from units to grams, and the old build read 1000 where the original was 4. **Keep the original save until the upgrade is accepted.** Restoring that copy in the old build works, but anything played after the upgrade is lost.

## Removing a plugin

`migrate` does not add or remove modules. Do it as a separate step under the old build: revoke the plugin's pending actions, take a cut, then remove its records, type fingerprints and manifest entry. Restore the result in the smaller build. If an action was left pending, that restore fails with `unregistered type`. Past facts stay in the history.

## Limits

- `migrate` does not check the fingerprint of an older type version, because the build no longer has that schema. Two different schemas that both called themselves version 1 can only be told apart if a conversion or the new type rejects the data.
- The matrix covers one upgrade step. In a review probe, a chain from version 1 to 2 to 3 and a direct step from 1 to 3 agreed for a component and a pending action. That probe is not in the suite.
- A pending action keeps its phase. If a new version of an operation runs in a different phase, saves with that action pending are refused with `incorrect phase`. This was checked with a temporary variant of the test and is not in the suite.
- Behavior can change without a schema change. Raise the module version when it does, otherwise old saves open without a warning.
