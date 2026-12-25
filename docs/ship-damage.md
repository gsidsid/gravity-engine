# Damage by degrees

In a physical world one hard hit or one overheated part loses the whole ship. With damage by degrees, hits and heat wear down the parts they reach. An engine loses thrust before it fails, and every pilot who can see the ship sees its damage. The rules and their limits are in [the design](design/damage.md).

## Start a world with damage

Add `--damage` to a server built with `--features physical`:

```sh
cargo run --locked --release -p gravity-universe --features physical --bin gravity-universe -- \
  --world dockyard --profile physical --damage
```

The choice is made when the world is created. It gives the world the rules `gravity.physical.1.6.0`. An older physical world keeps its rules and its bytes until you [upgrade it](world-upgrades.md) with `Worn::initial` as the initial world and `Worn::convert` as the converter.

## Read damage in a client

A client must offer the feature `damage.v1`, or a world with damage refuses it. It then receives the section `damage` for the own ship and `damage.HANDLE` next to `contact.HANDLE` for each ship in sight. A ship that was never harmed has no such section. The message is `ShipDamage` in [operations.proto](../apps/universe/proto/operations.proto).

| Field | Meaning |
| --- | --- |
| `parts` | Number of parts of the design |
| `levels` | Four bytes for each part, by ascending part number: damage as two bytes, low byte first, then cause and char |
| `marks` | Up to 16 recent hits, oldest first. Point and normal are in the frame of the part, in metres |
| `lost` | The ship no longer works |

The cause is 0 for none, 1 for impact, 2 for heat, 3 for air load and 4 for overload. Nothing raises the last two yet.

## Use it in your own world

`Physical::with_damage()` turns a world into a `Damaged` one, and `damage().ship(id)` returns the record of a harmed ship. The events are the same as before, with three more: `ENGINE_LOST` when the last of the thrust is gone, `PARTS_LOST` when parts break off, and `BROKEN_UP` when the ship is lost by that.

A destroyed part lets go of its neighbours. `damage().wreckage()` holds the solid pieces and tells you what left as debris. `Damaged::scrap` removes a lost ship, so that its pilot can have a new one. Clients do not receive wreckage yet.

Measure the cost with:

```sh
cargo run --locked --release -p gravity-coupling --example damage_bench -- 100 256
# 100 ships of 256 parts for 60 seconds, 10 destroyed and replaced each second
cargo run --locked --release -p gravity-coupling --example wreck_bench -- 100 256 60 10
```
