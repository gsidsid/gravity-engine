# Catalog transitions

A catalog revision is an immutable manifest over content-addressed objects. [gravity-content](../crates/content/src/lib.rs) builds, publishes and verifies one manifest per scope. [The transition tests](../crates/content/tests/manifest_transitions.rs) move a small graph of restricted sources and public projections between revisions, using only the public API.

```sh
./gravity check -p content --features publish --target-test manifest_transitions
```

The `publish` feature is required. Without it the test file is empty.

## What a change invalidates

`Manifest::changes_from` compares two verified manifests of one scope and returns four separate sets of IDs. It is part of the `publish` feature.

```rust
let old = Build::verify(&last, Scope::Public)?;
let new = Build::verify(&next, Scope::Public)?;
let changes = new.changes_from(&old)?; // added, removed, changed, dependents
```

It works in two steps.

1. An entry is **changed** if any field differs. The whole entry counts. A new license or a rewired dependency leaves the object digest alone.
2. A **dependent** is an unchanged entry that reaches a changed one through `requires`. A dependency names an ID and not a digest, so a consumer's own entry stays identical when its dependency is swapped. Comparing entries alone misses it.

A new entry is only **added**, even if it needs something that changed. Different scopes or an unsupported format are refused. The call does not verify references or objects, so verify both manifests first.

In the fixture `ship` needs `frame` and `engine`, both of those need the hidden `alloy`, and `engine` also needs `plume` and the hidden `tune`. `lamp` stands alone.

| Edit | Restricted scope | Public scope | New files |
| --- | --- | --- | --- |
| Swap the `plume` mesh | `plume` changed. `engine` and `ship` are dependents. | The same three | One object and one manifest per scope |
| Edit private fields of `tune` and `engine` | Both changed. `ship` is a dependent. | Nothing. The manifest digest is the same. | Restricted only |
| Rewire or relicense `frame` | Not asserted | `frame` changed with the same object. `ship` is a dependent. | Not published in the test |
| Remove `lamp` | Not asserted | `lamp` removed. Nothing else. | Not asserted |
| Remove `plume` while `engine` needs it | Rejected | Rejected | None |
| Remove `plume` after `engine` lets go | Published | `plume` removed, `engine` changed, `ship` a dependent | Not asserted |
| Repeat a revision, reorder its definitions, or roll back | The same manifest | The same manifest | None |

All 128 combinations of simultaneous mesh swaps are also compared with a dependency closure written out by hand for each scope.

## Failed updates

The crate stores no "current" pointer. The host keeps the paths of its last release and replaces them only after both scopes publish and verify, as `Release::publish` does in the test. Under that rule:

- A rejected definition writes nothing, because both graphs are built before either is published. The tests cover missing, unknown, circular and self references, repeated and unsafe IDs, a missing license and an oversized source.
- Publication can stop at any object. The test blocks each new object in turn. The previous release still verifies, no manifest appears before its objects, and a retry after the obstruction is removed gives the same digests as a clean store.
- Verification rejects a correctly named manifest with a dangling reference, a cycle or a restricted dependency. It also rejects an intact manifest under the wrong name or opened as the other scope.

## What stays private

After private, mixed, rejected, removing and rollback updates, the test scans every public file name and byte. It looks for restricted content, attribution, source IDs, hidden names, object digests and manifest digests, and finds none. The same scan finds them in the restricted tree. A public definition that keeps a hidden dependency is rejected with an error that names only the public consumer.

## Limits

- `Build` does not redact. If a projection passes a private field to a public build, it is published. One test records this. Review the projection itself.
- A manifest declares its own scope. Verification compares that label with the one the caller expects and does not authenticate it. A restricted manifest relabeled as public and placed in the public folder fails, but only because its objects are missing there. Relabeled beside its objects in the restricted folder, it verifies as public. One test records this. Privacy depends on keeping the folders separate and serving only the public one.
- The Node importer decides reuse from its own conversion keys and does not call this comparison.
- The scopes are separate commits. If the public one fails, a complete but unreferenced restricted manifest can remain. Nothing collects unused manifests or objects.
- Revisions share unchanged objects. Losing a shared object breaks every release that uses it. Republishing restores a missing object and refuses to replace an altered one.
- Interruptions are simulated with conflicting files. Killing the process, power loss, a full disk and concurrent publishers are not tested here.
- The fixture is synthetic JSON. The [GLB importer](assets.md) writes the same layout with its own JavaScript code, which these tests do not run.
