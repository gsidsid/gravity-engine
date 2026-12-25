CREATE SCHEMA IF NOT EXISTS gravity_cosmos;
CREATE TABLE IF NOT EXISTS gravity_cosmos.universe (
    world TEXT PRIMARY KEY,
    identity BYTEA NOT NULL CHECK (octet_length(identity)=32)
);
CREATE TABLE IF NOT EXISTS gravity_cosmos.system (
    world TEXT REFERENCES gravity_cosmos.universe(world), x INT, y INT, z INT,
    definition BYTEA NOT NULL, definition_hash BYTEA NOT NULL CHECK (octet_length(definition_hash)=32),
    revision BIGINT NOT NULL CHECK (revision>=0), ledger BYTEA NOT NULL,
    ledger_hash BYTEA NOT NULL CHECK (octet_length(ledger_hash)=32),
    PRIMARY KEY (world,x,y,z)
);
CREATE TABLE IF NOT EXISTS gravity_cosmos.operation (
    world TEXT, x INT, y INT, z INT, revision BIGINT NOT NULL CHECK (revision>0),
    operation TEXT NOT NULL, request BYTEA NOT NULL, effects BYTEA NOT NULL,
    ledger_hash BYTEA NOT NULL CHECK (octet_length(ledger_hash)=32),
    PRIMARY KEY (world,x,y,z,revision), UNIQUE(world,x,y,z,operation),
    FOREIGN KEY (world,x,y,z) REFERENCES gravity_cosmos.system(world,x,y,z)
);
