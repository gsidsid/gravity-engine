-- A slow domain saves more checkpoints, so that a restart has little to compute. Such an
-- extra one is only of use while it is the latest. The next one deletes it, so nothing may
-- refer to it, packed history included.
ALTER TABLE cuts ADD COLUMN extra boolean NOT NULL DEFAULT false;
-- PostgreSQL looks here whenever a checkpoint is deleted.
CREATE INDEX packed_cover ON packed(universe,domain,covered_by);
