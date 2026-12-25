-- One row for each change of rules in a saved world. History up to and including
-- `tick` belongs to `from_rules`. The converted `state` is the genesis of the
-- history after it. Rows are never changed or removed.
CREATE TABLE upgrades (
    universe text NOT NULL, domain text NOT NULL, part bigint NOT NULL CHECK(part>0),
    tick bigint NOT NULL CHECK(tick>=0), at_us bigint NOT NULL,
    from_rules text NOT NULL, from_genesis bytea NOT NULL,
    from_digest bytea NOT NULL CHECK(octet_length(from_digest)=32),
    from_fence bigint NOT NULL CHECK(from_fence>0),
    to_rules text NOT NULL CHECK(to_rules<>from_rules),
    state bytea NOT NULL, digest bytea NOT NULL CHECK(octet_length(digest)=32),
    PRIMARY KEY (universe,domain,part),
    -- Rules name one part of a world, so a world never returns to earlier rules.
    UNIQUE (universe,domain,from_rules),
    FOREIGN KEY (universe,domain) REFERENCES frontier
);
