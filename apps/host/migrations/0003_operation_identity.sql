-- Preserve previous records as readable but do not infer missing guards on retry.
ALTER TABLE reservations ADD COLUMN src_revision bigint, ADD COLUMN dest_revision bigint;
ALTER TABLE tickets ADD COLUMN assembly text, ADD COLUMN original_epoch bigint;
