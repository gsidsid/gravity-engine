# Run a persistent flight world

Use a non-root account with PostgreSQL 16 server and client tools on `PATH`. Choose unused slot names. The first command creates a two-pilot world, advances to tick 120, closes the writer and keeps the journal.

```sh
./gravity world dockyard --profile physical --actors 2 --stop-at 120
./gravity world dockyard --inspect
./gravity world dockyard --stop-at 240
./gravity world dockyard --verify
```

`--stop-at` is an absolute tick. Inspection starts at the last checkpoint. Verification replays the full history. To keep serving, omit the stop tick and press Ctrl+C for a clean shutdown. The [server](../apps/universe) uses loopback port 8877 by default. The [SDK](../apps/host/sdk) consumes its protocol.

## Backup and recovery

With the writer stopped, keep the dump and its adjacent JSON manifest together. Restore into a fresh slot.

```sh
./gravity world dockyard --backup .local/dockyard.dump
./gravity world recovered --restore .local/dockyard.dump
./gravity world recovered --verify
```

Use `--blueprint examples/workshop/shipyard.json` when creating a new physical world to supply your own design. Keep private files under `.local/`. The default pilot identities are for local development. A keyed world requires `--keys` pointing to a private JSON object mapping pilot numbers to distinct long credentials. Keep the server on loopback or follow [Run a world on a server](deploy.md).

Run `python3 tools/test_world.py` for a disposable recovery drill. [Database checks](verification.md) exercise writer replacement, restore and multi-client behavior.
