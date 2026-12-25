# Shipyard catalog

Three flyable ships authored only as data, in the existing [workshop](../crates/workshop/src/lib.rs) blueprint format. No engine code is involved.

```sh
python3 examples/shipyard/check.py
python3 examples/shipyard/check.py --fly
```

The first command checks everything below against the real inspector. `--fly` also flies each ship in the coupled orbital world with a ten-second full-throttle burn. Both use release binaries that are already built, print JSON with the binaries' hashes, and exit nonzero at the first disagreement. If a binary is missing, the message gives its build command.

## Ships

| | Survey (201) | Survey long range (202) | Freighter (301) |
| --- | --- | --- | --- |
| Layout | Bus, tank and thruster in line, two sensor booms | Same bus and thruster, two tanks, no booms | Spine with four side tanks, four cargo pods, bridge and engine keel |
| Dry mass | 840 kg | 915 kg | 54,600 kg |
| Engines | 1 × 7,402.5 N | 1 × 7,402.5 N | 4 × 97,500 N |
| Propellant, held / capacity | 900 / 1,125 kg | 2,250 / 2,250 kg | 180,000 / 240,000 kg |
| Battery | 1.2 MJ | 1.2 MJ | 90 MJ |
| Cargo | none | none | 24,000 kg in 4 pods |
| Speed change as loaded | 2,396 m/s | 4,083 m/s | 5,686 m/s |
| Acceleration as loaded | 4.25 m/s² | 2.34 m/s² | 1.66 m/s² |

The ships start on one vertical line. The long range ship is 60 m above the survey ship and the freighter is 120 m below it, along +X and -X. That is across the thrust axis (+Y), so each can burn straight ahead. Every pilot sees the other two.

The spacing also keeps idle ships apart. All three start at the same velocity, so the lower ships run ahead and the gaps only grow. Do not space them along Z instead: those orbits cross a quarter of an orbit later, about 24 minutes in, and the ships touch.

The survey ship and the freighter share no parts or structural connector types. The long range ship is the variant: a second assembly built from the survey ship's parts.

## Files

| Path | Holds |
| --- | --- |
| [`catalog.json`](../examples/shipyard/catalog.json) | Parts, assemblies and one placed instance of each ship. |
| [`manifest.json`](../examples/shipyard/manifest.json) | The published figures and what each ship holds: propellant, battery and cargo. |
| [`tuning.json`](../examples/shipyard/tuning.json) | Data-only tuning: near-empty pods, weaker freighter engines, less fuel. |
| [`refused.json`](../examples/shipyard/refused.json) | Puts the freighter's engine on the survey ship's tank. |
| [`check.py`](../examples/shipyard/check.py) | The check. Python standard library only. |

## What is checked

- **Masses, thrust, capacities:** the published figure, the sum of the authored parts and the inspector's report must agree. Each ship's center of mass must lie on its thrust axis.
- **Held manifests:** propellant, battery and cargo match the authored instance and parts. Exactly full tanks are accepted and one milligram more is refused. With `--fly`, the live world must start with the same propellant and total mass, and lose exactly what the engines burn.
- **Idle ships:** the first command works out each ship's orbit from the catalog's gravity and starting state. If nobody touches the controls, no two ships may come within 40 m, center to center, in ten orbits (about 16 hours). This is a two-body calculation, not an engine run.
- **Clear path:** with `--fly`, each ship burns along +Y while the other two coast. Every pilot must see both other ships in every sample, ten a second, and none may come within 40 m, center to center. The hulls reach at most 16 m and 5 m from their centers.
- **Tuning:** `revise` accepts the patch, the freighter changes to its published tuned figures, and the inspector's report for the other two ships is identical.
- **Refused connector:** the engine's `truss` flange does not fit the tank's `ring`, so the inspector reports `mismatched socket`. The same design is accepted once the two interface names match, so the connector type is the only reason.
- **Packed manifest:** `pack` lists every part and assembly, and the packed copy reopens as the same physical design.

## Changing it

Edit `catalog.json`, then update `manifest.json` on purpose. `--catalog PATH` checks a draft elsewhere against the same manifest. Tuning paths are list positions, so keep the order of `parts` and `instances` or update the patches.

## Limits

- Only a burn along +Y, or no burn at all, is known to be clear. A pilot who turns can still hit another ship.
- The format has no cargo inventory. A pod's cargo is its authored mass, including the pod itself, and cannot be unloaded in flight.
- All motors on one ship must share one motor ID and exhaust speed. They draw on one propellant pool and one throttle.
- Shapes are the primitive stand-ins the inspector tests for overlap. Only the survey bus has artwork, the existing relay model. Its digest is pinned here, but this check does not open the GLB.
- Figures are plausible game values, not a real vehicle's.
