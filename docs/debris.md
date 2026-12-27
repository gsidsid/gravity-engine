# Belts and rings

Asteroid belts and planet rings as places to fly through. Pieces are listed around a ship, so a belt of any size costs only what is near. What gets hit flies off, hits others and breaks.

```sh
cargo run --release -p gravity-cosmos --example debris -- examples/systems/sol.json
cargo test --release -p gravity-cosmos --test debris
```

The first lists what drifts at the busiest place of each belt and ring of our solar system.

```rust
use gravity_cosmos::debris::*;

let drift = Drift::new(Look::of(&field, mu_m3_s2, seed))?; // field from Made::fields()
let seen = drift.near(position_m, 3000., 0., elapsed_s, 2_000_000);  // to draw
let mut fray = Fray::new(&drift, position_m, elapsed_s);             // around ships
let events = fray.step(&drift, elapsed_s + 0.02, &guests)?;          // knocks and dust
```

## How it works

| Part | What it does |
| --- | --- |
| `Look` | The settings: extent, height, largest piece, spacing, share of ice, crowds. `Look::of` fills them for a belt or ring of a [star system](star-systems.md) |
| `Drift` | A pure function of seed, place and time. It stores nothing. Six sizes, each with half the radius of the one before |
| `mesh` | The shape of a piece, a ball cut by flat breaks. It never reaches outside the radius that collisions use |
| `Fray` | What was disturbed: pieces taken out of the belt, those that fly loose, and which are gone. Save it whole |

- **Motion.** The belt is cut into lanes. A lane goes round as one, at the speed of its middle. Lanes slip past each other slowly.
- **Crowds.** A belt has dense stretches of about 40 km with empty space between them. `Drift::crowded` finds them. A ring has bands and gaps instead.
- **Density.** A real belt is so empty that a ship would never see a stone. These are crowded on purpose. Rings have the cover that the settings give.
- **Breaking.** A hit breaks a piece when its energy per kilogram nears the strength of rock or ice at that size, from Benz and Asphaug (1999). The largest rest follows from the same law. Mass and momentum are kept, in the parts and in the dust.
- **Limits.** A break leaves at most 8 solid parts. Parts of parts break too, three times at most. Parts under 0.25 m are dust, and above 256 loose pieces the smallest turn to dust. These are rules, not measurements of speed, so a replay gives the same result.

## In the game

The flight "Rings of Saturn" (`/sandbox.html?flight=rings`) begins 65 m over a dense band. `worlds/rings.json` holds the settings, written by the example `rings`. In `apps/web/src/sandbox/aloft`, `ringed.ts` draws every piece near the ship from `Drift::seen`, and further out one sheet with the cover of the same bands (`Drift::cover`). A piece ends at 150 times the largest radius of its size, where it is about a hundredth as wide as it is far, and the sheet takes over size by size. Up on the screen is out of the rings.

## Cost

One core of a cloud machine, at the busiest places of our solar system:

| Question | Belt | Rings of Saturn |
| --- | ---: | ---: |
| All pieces to draw | 58,900 within 3 km, 140 ms | 47,300 within 100 m, 75 ms |
| What touches a ship, each step | 7 µs | 0.7 ms |

## Not yet

- A ship in the sandbox does not touch the pieces yet, it passes through them. A ship is a ball here. The host gets `Knock` with place and push, and has to apply it to the real ship.
- Pieces collide as balls and do not rub, so hits do not change their spin.
- Loose pieces fly straight, seen from a point that falls with the belt. That is good for a few kilometres and minutes.
- Two things that cross their two radii together within one step can pass through each other. Use shorter steps for fast ships.
- A ship does not feel pieces under 1/64 of its own radius. `Events::cut` says when even larger ones were too many to look at.
