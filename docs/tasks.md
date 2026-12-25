# Assigning work on the Gravity desk

[Open Tasks](http://127.0.0.1:8794/#tasks) or run `./gravity desk --open`. New boards start empty. Create a task before asking another contributor to claim work. The CLI uses the same board and works without a running server. See [Kickoff for another swarm](../SWARM.md).

## Give the team work

1. Enter your name. Use a distinct identifier for every contributor, for example `lead`, `atlas.1`, `atlas.reviewer`. Choose **Copy kickoff** to onboard a group.
2. From a saved requirement, module or work package, choose **New task**. You can also start from **Tasks**. Give it a concrete outcome, its acceptance check, and project-relative files or folders the owner may edit. Specify prerequisites when another result must land first. Save the task. The linked requirement keeps its own text, status and tree position.
3. Leave the owner blank for self-service pickup. To delegate, choose **Assign**, name the assignee, then **Copy task brief**. This copies the current owner, scope, requirements by title, dependencies, acceptance and working commands. Review the contents before sharing, especially linked titles and the latest note.
4. Search by task, owner, reviewer or path. **Mine** includes assigned reviews. A version conflict preserves your draft while you inspect the latest changes.
5. In **Review**, choose **Take next review**, **Take review** on one task or **Assign reviewer**. A different contributor checks the evidence and chooses **Approve** or **Request changes**. Approval releases paths and can unlock dependent work. Coverage and requirements stay separate.

## One board across teams

All local workers use the same coordinator checkout for the board. Use the task commands in that checkout even when compiling in independent worktrees. The launcher resolves paths relative to its own project. A different copy of the project has an independent board. Keep the canonical checkout accessible throughout the work.

If a worker has no access to that machine, assign the worker an ID locally, copy its brief, and provide the corresponding source revision through your normal handoff. Relay their progress, files and checks back to the coordinator. Reproduce their results on the integrated version. The server binds only to 127.0.0.1. Actor names are coordination labels for trusted local collaborators. They provide no authentication or file-system enforcement. Do not forward this port or copy the private database into a shared repository.

## CLI examples

Use your own actor name, task ID and current version. Each command that changes work acts immediately. Use `--json` after any subcommand for structured output. These commands illustrate distinct decisions.

```sh
./gravity tasks kickoff
./gravity tasks list --available
./gravity tasks list --link G21 --json
./gravity tasks list --owner atlas.1
./gravity tasks list --stale
./gravity tasks list --status review
./gravity tasks show T001
./gravity tasks brief T001
```

Either take the highest priority available task, claim a particular job, or use the assignment the coordinator already made. A retry of `next` while you have a claimed job reports that ID. Use an explicit `claim` to take additional work intentionally.

```sh
./gravity tasks next --actor atlas.1 --link G21
./gravity tasks claim T001 --actor atlas.1 --version 1
./gravity tasks assign T001 --actor lead --owner atlas.1
```

Add a milestone, request help, or hand off. Only the implementer can release, block, resume, edit the scope of active work or submit the implementation for review. A transfer requires a note. A blocked task keeps its reservations and remains blocked across a handoff.

```sh
./gravity tasks note T001 --actor atlas.1 --note 'Restore passed, testing expiry ties'
./gravity tasks heartbeat T001 --actor atlas.1
./gravity tasks block T001 --actor atlas.1 --note 'Need the shared fact schema'
./gravity tasks assign T001 --actor lead --owner atlas.2 --note 'Continue from the saved expiry case'
./gravity tasks resume T001 --actor atlas.2
./gravity tasks release T001 --actor atlas.2 --note 'No changes remain in this scope'
```

## Independent reviews

For review include the exact tests, actual counts, result, file paths and known gaps. Evidence is text. No shell commands are executed by the board. Reopening a review sends work back to the same owner. Reopening completed work returns it to the queue once all active dependents have been resolved.

```sh
./gravity tasks submit T001 --actor atlas.1 --note 'Describe changes and limitations' \
  --evidence 'Paste command and observed results here' --evidence 'Report path'
./gravity tasks list --unreviewed
./gravity tasks next-review --actor atlas.reviewer --link G21
./gravity tasks list --status review --reviewer atlas.reviewer
./gravity tasks show T001 --json
```

Reserve a submission before checking it. `next-review` skips your own work and existing reservations. A retry returns a conflict if a review is already yours. For a known ID use `take-review`. A coordinator can `assign-review`, or an implementer can include `--reviewer NAME` on `submit`. Choose one way to reserve the review. The original implementer and file reservations remain in place. A reviewer can check in with a note or heartbeat, give up the review, approve, or request changes. Replacing a reviewer requires an explicit handoff note. The examples below represent alternative actions with illustrative versions.

```sh
./gravity tasks take-review T001 --actor atlas.reviewer --version 3
./gravity tasks assign-review T001 --actor lead --reviewer atlas.other --note 'Reviewed the diff, rerun the restore tests'
./gravity tasks heartbeat T001 --actor atlas.reviewer
./gravity tasks release-review T001 --actor atlas.reviewer --note 'Restore check still needed'
./gravity tasks reopen T001 --actor atlas.reviewer --version 4 --note 'Add a case for a late receipt'
./gravity tasks approve T001 --actor atlas.reviewer --version 4 --note 'I reproduced the expiry and restore cases' --evidence 'Paste independent results here'
```

Only the assigned reviewer can approve or return a reserved submission. An unreserved submission still accepts an immediate decision by a different contributor. Approval records the reviewer and releases the paths. Returning changes clears the reviewer and restores the implementer’s responsibility. Always read the latest version after reserving or checking in.

Create a scoped follow-up and optionally attach saved requirement IDs from `./gravity requirements --json`. Repeat an option for multiple values. When editing a list field, provide the complete replacement list. Other fields are unchanged. Use `--clear-paths`, `--clear-links`, `--clear-requires` or `--clear-requirements` to remove an entire list.

```sh
./gravity tasks create --actor lead --title 'Exercise a second objective consumer' \
  --acceptance 'Verify a rejected claim and a restart using a new integration test' \
  --path crates/processes/tests/second_consumer.rs --link G21 --link processes --requires T001
```

## Coordination guarantees

- The private board lives in `.local/requirements/board.sqlite3`. Initial [tasks](../work/tasks.json) default to an empty list. Changes to that file leave existing assignments and history intact. The independent tree lives in `.local/requirements/tree.json`. Static reports and release packaging omit both private stores.
- A transaction serializes pickup, dependencies and path checks across browser and CLI processes. Priority 1 comes first, then 2 then 3, with creation order breaking ties. Cycles and missing prerequisites are rejected. A path reserves its descendants with case and Unicode normalization. The task board rejects overlapping reservations even for the same actor. A task with no paths reserves no code. Scope it before editing.
- Browser writes include the displayed task version. The CLI compares `--version` when supplied. With no version it applies the requested transition to the latest state under the same transaction. Use the version for handoffs, scope edits and reviews. A 409 conflict or a nonzero CLI result calls for a fresh read.
- Owners and assigned reviewers check in with a heartbeat or a milestone note. Ninety minutes without a check-in from the currently responsible contributor marks a task stale. There is no automatic reassignment. Coordinate explicitly before a handoff. Completing a review requires another name and submitted evidence.
- The desk does not run a worker, allot paid resources, edit a user's requirement, commit code or infer that tests passed from task state. Independent checks are recorded via [coverage](../tools/coverage/README.md). Agent and coordinator guidance is in [AGENTS.md](../AGENTS.md).

## Verification

```sh
python3 -m unittest tools.test_desk tools.test_tasks
python3 tools/coverage/verify_tasks.py
```

Both suites use temporary stores. The browser check loads [synthetic tasks](../tools/coverage/sample_tasks.json) into its disposable board and uses Playwright and local Chrome.
