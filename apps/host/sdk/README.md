# Browser client kit

Connects a browser page or worker to a world server. It has no page, rendering or fleet code.

| File | Purpose |
| --- | --- |
| [channel.ts](channel.ts) | Session, frames, commands, receipts and world time |
| [clock.ts](clock.ts) | The time estimate, without a connection |
| [flight.ts](flight.ts) | Optional orbital commands and observations |
| [forecast.ts](forecast.ts) | Private forecasts in a worker |

[tests/sdk/run.ts](../tests/sdk/run.ts) shows a full session. `tools/sdk.sh` builds the kit and checks it against a real server in Chrome.

## World time

A frame arrives about 20 times a second and is already old when it does. Use the time estimate to draw between frames or to show the delay.

```ts
const link = await Channel.open(endpoint, grant)
const stop = link.measureTime()

const time = link.worldTime()
if (time) show(time.atUs, time.errorUs, time.roundTripUs)
```

- `atUs` is the world clock, which says which tick is due. It is within `errorUs` of it, apart from the cases below. Expect about half a round trip plus 13 ms at 60 ticks a second: near 25 ms for a 30 ms trip and 110 ms for a 200 ms trip.
- `frameAgeUs` is how old the newest frame is.
- `worldTime()` is undefined until frames and an answer have arrived, usually within a second. Use `link.cut.frame.atUs` until then.
- The estimate can step back by a little, so smooth it before you draw with it. Never use it to decide what the server has accepted. Receipts and frames say that.
- `stalled` means that frames stopped for 250 ms. The bound then grows until they return, because a server that recovers from a stall sets its clock back. It also grows for a second or more when the download suddenly gets much slower, because that looks the same at first.
- The estimate disappears when no answer has come for 20 seconds. This happens in a hidden tab, where browsers may run timers only once a minute. It returns within a second or so of the next answer.
- On some systems the local clock stands still while the computer sleeps. The kit compares it with wall time and starts again after a jump of more than 200 ms, so `worldTime()` is undefined for a moment after waking. A correction of the computer's clock does the same. No real sleep has been tested.

### Slow worlds

When a crowd makes the server's steps longer than a tick, the server runs its world slowly. `link.cut.frame.speed` then says how fast, in percent of real time and in steps of 5. It is 0 at normal speed, and with older servers. Its newest tick is then about 100 ms older than the one that is due. The estimate follows, but it is less exact, and `measureTime` asks twice a second. The usual `errorUs` in a simulation with a 30 ms trip:

| World speed | `errorUs` |
| --- | --- |
| 98% | about 170 ms |
| 80% | about 230 ms |
| 50% | about 360 ms |
| 30% | about 560 ms |

Below about a quarter of real speed, frames are more than 250 ms apart. The bound still holds, but it grows for as long as that lasts. It is back to normal within about 20 seconds of the world's return to full speed.

### Regions with their own clock

A heavy fight runs in [a region with its own, slower clock](../../../docs/design/regions.md). The kit follows your ship in and out on the same connection, and commands that wait for a receipt still get it. `cut.moves` counts the crossings. When it changes:

- `frame.atUs` can step, also backward, so a wait for a later time can take longer.
- `worldTime()` is undefined until the new clock is measured, usually within a second. `measureTime` does that by itself.
- A forecast from before is no longer `current`. Ask for a new one.
- A command that was on its way during the crossing can come back with the outcome `MOVED`. It was not recorded, so you can send it again.
- On the way out, your ship and everything near it are carried along the orbit to the time of the universe. Draw the others relative to your ship, in the frame of its orbit (up, along and across), and nothing jumps.

`frame.speed` is the speed of the region in percent of real time, rounded to steps of 5, and 0 is normal. To draw between frames, move things on by the time since the frame arrived times this speed. Because it is rounded, don't use it for anything that adds up.

```ts
const speed = (link.cut.frame.speed || 100) / 100
const ahead = secondsSinceFrame * speed
```

`node apps/web/scripts/regions.mjs` checks all this in a browser with made-up values.

### When the bound can be wrong

The bound assumes that one of the last 20 seconds' frames was saved within one tick and travelled about as fast as the fastest.

- When the server pauses while the download takes more than about 250 ms, the bound can be wrong for a moment, because the news of the pause is still on its way.
- A server can be too slow to catch up without slowing down further. After 20 seconds of that, or after a pause of 200 ms or more in a busy world, the due tick can be ahead of the bound. This also happens at full speed when steps take 9 to 11 ms of the 16.7 ms tick. In simulation this usually ended within 9 seconds. Once it lasted 20 seconds, with the bound wrong by 17 ms. The tick was usually less than 80 ms ahead of the bound, and up to 177 ms for about a second while the server caught up.

In 4,000 simulated mixes of slow worlds, pauses and network changes, the bound was wrong for 0.04% of the time. No crowd on a real server has been measured yet.

Nothing is sent before `measureTime`. A server that ignores the question leaves the session as it was, without an estimate. One that rejects it ends the session, so leave this off for such a server.

## What arrives, and what the kit works out

The kit names its prediction rules when it joins. A server that knows them sends a section only when the prediction would look wrong from where the pilot is. `link.cut` always holds the full view at the time of its frame, so your code does not need to know which parts were sent and which were predicted.

- Other ships are at most half a pixel off in a view 60 degrees high on 1,080 lines. Your own ship is within 1 mm and 1 cm/s. Fuel, plans and flags are exact.
- In a world with ship hulls, each contact in `sensors` also tells how it is turned. `orientationE6` holds x, y, z and w, from the frame of its design. Divide them by the length of all four. `spinE5` is its rate of turn in 1/100000 rad/s, and `radiusM` its size. An older server leaves them empty.
- On a slow connection, the ships that look most wrong are sent first. The others can then be further off for a moment. Your own ship's state never waits.
- The view can hold up to 1,024 contacts instead of 10.
- A server without these rules sends the older updates, and nothing changes for your code.

## When a session ends

`onClose`, `until` and a waiting command all report the same error. It is an `Ended` when the server said why, with a fixed word in `reason` for your code and a sentence in `message` for the pilot.

```ts
link.onClose((error) => {
  if (error instanceof Ended && error.reason === 'replaced') return showOtherWindow()
  offerReconnect(error.message)
})
```

| `reason` | What to do |
| --- | --- |
| `replaced` | The same pilot joined elsewhere. Do not reconnect by itself, or the two will push each other out. |
| `incompatible` | Load the current version of the app. |
| `bad_grant` | Get a new grant. |
| `refused` | Check the world and domain names, then get a new grant. This is all that a client hears before its grant is accepted, unless the server sends a more exact message. |
| `moved` | The ship entered a region that the client can't follow. This kit can. Join again at once. |
| `slow`, `busy`, `late`, `stopping`, `internal` | Wait, then reconnect. |
| `flood`, `malformed` | A fault in the app. Reconnecting will not cure it. |

Any other error is not a reason from the server. The connection broke, your app closed it, or the kit found a fault itself, such as `wrong session`. Text from the server is only compared with these words and never shown.

## Reconnect

The kit does not reconnect. Watch `onClose`, get a new grant and open a new channel with `lastEvent` set to the last `frame.lastEvent` you handled. Call `measureTime` again on the new channel. After a lost receipt, use `lookup` with the same command ID before you send the command again.
