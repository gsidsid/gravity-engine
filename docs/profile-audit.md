# Check profile references

From the repository root, run these checks before publishing a [new module](new-module.md).

```sh
python3 -B -m tools.profile_audit
python3 -B -m unittest tools.profile_audit.test_profiles
./gravity describe --profile markets
```

The first command checks every TOML registration against locked Cargo metadata, local fixtures, editable fields, target sources, guide links and literal command references. It prints JSON and exits nonzero on errors. It never builds a package or runs a command from a guide.

Use the [markets registration](../profiles/markets.toml) and its [runnable example](../examples/markets/README.md) as a pair. Shell expansion, remote URLs, Markdown anchors and runtime behavior need separate checks.
