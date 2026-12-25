-- A checkpoint span may contain more than one bounded chunk of input.
-- Each chunk points to the durable cut covering it. Preserve original records.
ALTER TABLE packed ADD COLUMN covered_by bigint;
UPDATE packed SET covered_by=last_tick;
ALTER TABLE packed
    ALTER COLUMN covered_by SET NOT NULL,
    ADD CONSTRAINT packed_covered CHECK(last_tick<=covered_by),
    ADD CONSTRAINT covering_checkpoint FOREIGN KEY (universe,domain,covered_by) REFERENCES cuts,
    DROP CONSTRAINT packed_universe_domain_last_tick_fkey;
CREATE UNIQUE INDEX packed_tail ON packed(universe,domain,last_tick);
