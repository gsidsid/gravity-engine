# Example application for Gravity Engine

This design sketches how a future multiplayer space game could use Gravity Engine. Development of that game has not started. The flight sandbox is an engine demonstration. The ideas below inform engine design and can change independently of its contracts.

## Proposed design goals

- Discovery comes from capability, observation, overheard opportunities, technical progress and personal knowledge. The player begins near one launch site. Navigation and instrumentation reveal progressively larger scales. A known coordinate can be exchanged. A client cannot inspect a generation seed to discover the world.
- Spacecraft are built from components with mass, constraints, systems and finite resources. The basic launch service sells lift by wet mass and a specified release state. Building your own carrier can become a business. Getting to altitude, staying in orbit and matching velocity are different achievements.
- Instruments are precise within their limits. Make a missed orbit, thermal failure, inadequate landing reserve or poorly balanced craft diagnosable from measurements. Never rescue bad designs covertly. A destroyed craft is an expensive loss. The player can keep knowledge and blueprints and recover by flying equipment on contract.
- Other people can materially change a voyage while the browser is closed. A player can practice in a forecast, then issue actual orders with no promise the future will cooperate. Long waits can also be reduced through infrastructure. The [experimental travel model](Optional-Travel.md) explores another option.
- Economic advantage can come from transportation cost, engineering, access, scale or information. The title to an item can change remotely. Moving the physical item still takes work.
- Combat affects components, trajectories, preparedness and the trip home. Security responses come from actual stocked facilities. Legal status and physical possibility are distinct. Rare technology should reflect actual achievement and accessible assets.

## How the game could use engine capabilities

| Game feature | Build from | Remains application policy |
|---|---|---|
| Construction and launch | Assemblies, motion providers, actuators, validation, reservations | Catalogue, cost per kilogram, fairing and release contracts, booster recovery |
| Navigation | Frames, measurement, forecasting, scheduling, worker overlays | Instruments, chart horizon, orbital markers, paid data and pilot aids |
| Reentry and landing | Sampled atmosphere, body-relative motion, heating, ablation, contact and load limits | Material coefficients, service areas, permissible touchdown and recovery prices |
| Power, refit and transport | Networks, processes, exclusive stock, mount changes, reservations | Fluids, interfaces, operating cost, sale rules and payment conditions |
| Industry and trade | Conserved quantities, location, settlement, transactional outbox | Local order books, fees, matching, manufacturing recipes, collateral and contracts |
| Defense and piracy | Signals, swept interactions, impulses, damage, agents, moving legal regions | Weapons, target locks, law, rules of engagement, sponsor access, response selection and loot |
| Constellation and transit | Stable region generation, knowledge records, frames, custody transfer | Survey cost, star chart, drive hardware, charging, arrival envelopes and travel price |
| Fleet events | Reproducible scheduling, conditional work, autonomous actors, supply state and observation | Invasions, convoys, shortages, goals, faction politics and consequences |

## Suggested acceptance tests for a future game

Run a shared journey with a nominal and a disrupted execution. On the first pass, verify that the pilot sees an approach consistent with the plotted vehicle and carried mass. On the second, disconnect a user and let another change a relevant physical condition. Restore the authority at a partial operating point. On reconnect show exactly why an intended action was interrupted or rejected. The recorder may reveal information the pilot legitimately observed. It never reveals hidden enemy orders.

Further integration probes should include a real launch and return, incompatible dock or damaged craft, a physically contested transfer, a moving jurisdiction, a market affected by interrupted supply and a crash during a transition between regions. Choose content and narrative later. This list is intentionally outside the reusable engine gates.
