-- What the server may do. Run as gravity_migrate after every gravity-migrate.
\set ON_ERROR_STOP on
GRANT USAGE ON SCHEMA gravity TO gravity_runtime;
GRANT SELECT ON ALL TABLES IN SCHEMA gravity TO gravity_runtime;
GRANT INSERT ON gravity.frontier, gravity.cuts, gravity.history, gravity.outcomes,
  gravity.mail, gravity.deliveries, gravity.consumer_offsets, gravity.packed,
  gravity.passages, gravity.regions, gravity.placements TO gravity_runtime;
GRANT UPDATE ON gravity.frontier, gravity.cuts, gravity.history,
  gravity.consumer_offsets, gravity.passages, gravity.regions, gravity.placements TO gravity_runtime;
GRANT DELETE ON gravity.history, gravity.cuts TO gravity_runtime;
