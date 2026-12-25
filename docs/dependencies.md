# Dependencies and bundled files

Run this before a release and after any change to a lockfile, an image, a model or a sound.

```sh
python3 -m tools.supply_chain
```

It needs Python 3.11, Git, Cargo and a network connection. It builds and installs nothing. The report is JSON.

| Exit | Meaning |
| --- | --- |
| 0 | Everything passed, or a reviewed exception covers it |
| 1 | Something needs a decision. `errors` says what |
| 2 | A lookup or a Cargo command did not finish. This is never a pass |

## What it checks

| Rule | A package or file fails when |
| --- | --- |
| Source | It comes from anywhere but crates.io or the npm registry, or has no checksum |
| Licence | Its licence is missing, malformed or not on the accepted list |
| Withdrawn | The version was yanked, deprecated or removed, or its checksum differs from the registry's |
| Advisory | [OSV](https://osv.dev) lists a problem for that version. OSV includes the RustSec and GitHub advisories |
| Inventory | [dependencies.json](../evidence/dependencies.json) does not match the Rust lockfile |
| Files | A binary or media file that Git would publish has no stated origin, or a third-party file changed |

It reads `Cargo.lock` and every `package-lock.json` that Git would publish. Any other kind of lockfile fails, so a new package manager cannot go unchecked.

The three lookup services receive the names and versions of public packages. The names of this project's own packages, and of packages from unknown sources, are not sent.

Without a network, add `--offline`. That skips the withdrawn and advisory rules, and the report then says `"registries": "not checked"`.

## Fix a failure

- **Advisory or withdrawn.** Update the package, for example `cargo update -p rustls`.
- **Inventory.** Run `python3 -m tools.supply_chain --write`.
- **Licence.** Replace the package. If its licence allows redistribution, add the licence to `licences` in [policy.json](../tools/supply_chain/policy.json).
- **Files.** Add an entry to [assets.json](../tools/supply_chain/assets.json) with the origin, the terms and, for third-party work, the SHA-256 and the credits file that names its author.

If a finding does not apply here, add an exception to `policy.json`.

```json
{
  "rule": "advisory",
  "kind": "cargo",
  "package": "rsa",
  "finding": "RUSTSEC-2023-0071",
  "owner": "who decided",
  "reason": "why it does not apply",
  "not_built": true
}
```

For an advisory, `finding` is its ID. For any other rule it is the whole message after the version, such as `is under MPL-2.0`. Another advisory or licence for the same package still fails. An optional `version` limits the exception to that version. `not_built` holds only while no target compiles the crate. `dev_only` holds only while npm marks the package as a development tool. Both are checked on every run. An exception that matches nothing fails, so remove it when the package is fixed.

## Current exceptions

- **heapless 0.8.** Nine soundness advisories, fixed in 0.9.4. `bevy_tasks` 0.17 and `rstar` 0.12 still need 0.8. Neither can trigger the flaws, and each exception says why.
- **rsa and libsqlite3-sys.** Drivers for MySQL and SQLite that no target compiles.
- **bincode and paste.** No longer maintained, with no known vulnerability. Saved worlds use bincode's format, so replacing it needs a save upgrade.
- **sharp and lightningcss.** Build tools under LGPL and MPL. They are not in the repository or in a web build.

## Limits

- The licence is the one each package declares. Its files are not read.
- Media embedded as text, such as base64 inside a JSON file, is not detected.
- System packages, GitHub Actions and tools installed with `cargo install` are not checked.
- The check covers the source repository. Compiled builds need notices of their own, as described below.

The rules are tested with planted bad packages and files, without a network.

```sh
python3 -m unittest tools.supply_chain.test_supply_chain
```

## Notices in compiled builds

The web build and the JavaScript SDK contain compiled Rust crates, whose licences ask for their notices to be included. A second tool collects them from the crate sources and the Rust toolchain.

| Bundle | Notices |
| --- | --- |
| Web build | [rust-notices.txt](../apps/web/public/rust-notices.txt), which the build copies |
| JavaScript SDK | [rust-notices.txt](../apps/host/sdk/rust-notices.txt), which `tools/sdk.sh` copies into the package |

```sh
python3 -m tools.notices
python3 -m tools.notices --write
```

The first command fails when a file is out of date, for example after a change to `Cargo.lock` or to the features of a build. The second refreshes both files. They depend on the pinned Rust release, and the tool uses no network.

A crate without a licence text fails by name. Add it to [entries.json](../tools/notices/entries.json) with the licence you chose and the reason. Notices inside source comments are found by their usual wording, so read the source of a new crate that adapts other code.

### Native programs

A package that ships a compiled program, such as a container with the world server, needs the notices of that program. They are written while the package is built and are not kept in the repository.

```sh
cargo fetch --locked
python3 -m tools.notices --package gravity-universe --features workshop \
  --target x86_64-unknown-linux-gnu --output rust-notices.txt \
  --binary target/x86_64-unknown-linux-gnu/release/gravity-universe
```

- **Match the build.** Give the package, features and target that the program is built with. The features decide which crates are listed.
- **`--binary` is optional.** It checks that every crate visible in the built program is listed. Without `--target` in the build, the program is in `target/release`.
- **Failures.** Exit 1 means a licence text is missing or a crate is not listed, and exit 2 means the tool could not finish. An earlier file at `--output` is removed first, so a failed run leaves none. Stop the package build when it fails.
- **Targets.** `x86_64-unknown-linux-gnu` and `aarch64-unknown-linux-gnu`, written from a Mac or Linux. Musl targets are refused, because their programs also contain the musl C library.
- **New Rust release.** The tool refuses it until the `native` part of [entries.json](../tools/notices/entries.json) has been checked against the crates in that release's standard library.

The file covers Rust crates and the C code inside them. System libraries in a container image have their own notices. Ship [LICENSE](../LICENSE) and [NOTICE](../NOTICE) as well.
