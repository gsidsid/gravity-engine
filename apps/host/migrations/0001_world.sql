-- One isolated local universe per seed. The first authority domain is 'main'.
CREATE TABLE heads (
    world text PRIMARY KEY,
    fence bigint NOT NULL DEFAULT 0 CHECK(fence >= 0),
    tick bigint NOT NULL DEFAULT 0 CHECK(tick >= 0),
    at_us bigint NOT NULL,
    snapshot_tick bigint NOT NULL DEFAULT 0 CHECK(snapshot_tick BETWEEN 0 AND tick),
    rules text NOT NULL
);
CREATE TABLE snapshots (
    world text NOT NULL REFERENCES heads,
    tick bigint NOT NULL,
    state jsonb NOT NULL,
    PRIMARY KEY (world, tick)
);
CREATE TABLE journal (
    world text NOT NULL REFERENCES heads,
    tick bigint NOT NULL,
    prior bigint NOT NULL CHECK(tick = prior + 1),
    from_us bigint NOT NULL,
    to_us bigint NOT NULL CHECK(to_us > from_us),
    fence bigint NOT NULL,
    rules text NOT NULL,
    inputs jsonb NOT NULL,
    replies jsonb NOT NULL,
    state jsonb NOT NULL,
    PRIMARY KEY (world, tick)
);
CREATE TABLE receipts (
    world text NOT NULL,
    actor text NOT NULL,
    command_id text NOT NULL,
    tick bigint NOT NULL,
    payload jsonb NOT NULL,
    reply jsonb NOT NULL,
    PRIMARY KEY (world, actor, command_id),
    FOREIGN KEY (world,tick) REFERENCES journal
);
CREATE TABLE outbox (
    world text NOT NULL,
    event_id bigint NOT NULL,
    tick bigint NOT NULL,
    fact jsonb NOT NULL,
    PRIMARY KEY (world,event_id),
    FOREIGN KEY (world,tick) REFERENCES journal
);
CREATE TABLE recorder (
    world text NOT NULL,
    consumer text NOT NULL,
    event_id bigint NOT NULL,
    fact jsonb NOT NULL,
    PRIMARY KEY (world,consumer,event_id),
    FOREIGN KEY(world,event_id) REFERENCES outbox
);
