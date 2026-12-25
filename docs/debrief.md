# Mission debrief

`tools/debrief` turns a saved orbital experiment report into a short summary: when each burn actually ran, how much propellant it used, whether the run reached its horizon, and where it first differed from its baseline. It needs only Python 3.11 or later and does not build or run the engine.

```sh
./gravity run-scenario --profile orbital --output .local/voyage examples/debrief/cases/cancelled.json
python3 -m tools.debrief .local/voyage/result.json
python3 -m tools.debrief .local/voyage/result.json --format json
python3 -m unittest tools.debrief.test_debrief
```

Only the first command builds anything. To try the reader without a build, pass it one of the [saved example reports](../examples/debrief/reports). Use `-` to read from standard input. Run the commands from the project root.

The [cancelled flight](../examples/debrief/expected/cancelled.md) and the [sweep with a real divergence](../examples/debrief/expected/sweep.md) show the Markdown output.

## What it reads

Reports with version `gravity.experiment.orbital@1`, from `run-scenario`, `sweep`, `replay-diff`, `snapshot` and `restore`. Other profiles, including `timers`, use different formats and are refused.

| Exit code | Meaning |
| --- | --- |
| 0 | The report was read. The missions in it may still have failed. |
| 2 | The report could not be used. Standard error has one JSON object with `kind` and `error`. |

| `kind` | Cause |
| --- | --- |
| `truncated` | The file is not one complete JSON document |
| `incompatible` | Unknown version or status, or a report over 64 MiB |
| `inconsistent` | Missing rows, fields or burn events, values that contradict each other, or a number or text that cannot be represented |
| `unavailable` | The file could not be opened |

## JSON output

The output has `format: "gravity.debrief@1"`. A change that breaks readers gets a new number. The same report always gives the same bytes, in UTF-8 whatever the terminal uses.

| Field | Meaning |
| --- | --- |
| `source` | Report version and SHA-256, with the saved command and revision when present |
| `missions[].horizon` | Tick reached, tick requested, why the run stopped, and whether it is `complete` |
| `missions[].burns` | One row per planned burn, with its result, reason, actual start, end, length and use |
| `missions[].propellant` | Total used and left. `other_mg` is use that no ended burn accounts for. |
| `missions[].commands` | Outcome of each command the observer sent |
| `missions[].checks` | Number passed, and each failed expectation with its actual value |
| `missions[].first_difference` | Tick, instant and reason, and what each side saw at that tick |
| `omitted` | Fields the report did not contain |

- Instants are decimal strings in microseconds, as in the report. Fields ending in `_us` count from `epoch_us`. Epochs above 2^53 stay exact in Python and in the strings. Do not convert them to JavaScript numbers.
- Amounts are integers in milligrams.
- A missing field stays missing and is never filled with zero. A `null` in `first_difference` means the runs were compared and matched. If the field is absent, nothing was compared.

## Reading the results

- An active burn that is cancelled is `INTERRUPTED` with reason `CANCELLED`, and has a length and an amount. A burn cancelled before ignition is `CANCELLED`, and has neither a start nor a length.
- A burn still running when the report ends is `BURNING`. If the report says the engine was off by then, an event was lost and the report is refused. Its amount is unknown, so its use appears under `other_mg`. Manual thrust creates no burn record and is also counted there.
- In a sweep, a difference with reason `input` or `initial` is expected, because the variation changed something. In `replay-diff`, any difference is a fault.
- When a run stops early and was started with `--stop`, the requested tick is listed as omitted. The saved case still shows the original horizon.

## Limits

- Burns and commands cover the observer named in the case. Other vessels are not in the report.
- The summary drops hashes, inputs and snapshot images, but it is still an operator report. Review it before you publish it.
- Lost events are noticed only where they contradict something else. A report that lost both the start and the end of a burn is still read, and that burn's use appears under `other_mg`. A lost burn that never lit leaves no trace.
- The reader checks that a report is complete and consistent. It cannot tell whether someone edited it carefully, and it does not repeat the simulation.
- The replay test edits a saved report to show a difference, because the engine's own replays match. The divergence in the sweep example is real.
