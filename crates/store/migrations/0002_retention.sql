-- Keep the newest two full checkpoints plus genesis. Earlier covered state
-- images can be retired, leaving their immutable clock, version and digest.
ALTER TABLE cuts ALTER COLUMN state DROP NOT NULL;
ALTER TABLE cuts ADD CONSTRAINT keep_genesis CHECK (tick<>0 OR state IS NOT NULL);
CREATE TABLE consumer_offsets (
    universe text NOT NULL, domain text NOT NULL, consumer text NOT NULL,
    tick bigint NOT NULL, actor bigint NOT NULL, seq bigint NOT NULL,
    PRIMARY KEY (universe,domain,consumer),
    FOREIGN KEY (universe,domain) REFERENCES frontier
);
CREATE INDEX cuts_pending ON cuts(universe,domain,tick) WHERE state IS NOT NULL AND tick>0;
