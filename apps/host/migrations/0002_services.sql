CREATE TABLE regions (
  world text NOT NULL REFERENCES heads,
  x integer NOT NULL, y integer NOT NULL,
  version integer NOT NULL CHECK(version>0),
  definition jsonb NOT NULL,
  PRIMARY KEY(world,x,y)
);
CREATE TABLE stores (
  world text NOT NULL REFERENCES heads, id text NOT NULL,
  unit text NOT NULL, qty bigint NOT NULL,
  capacity bigint NOT NULL CHECK(qty BETWEEN 0 AND capacity),
  revision bigint NOT NULL DEFAULT 1,
  PRIMARY KEY(world,id)
);
CREATE TABLE reservations (
  world text NOT NULL, operation text NOT NULL, actor text NOT NULL,
  src text NOT NULL, dest text NOT NULL CHECK(src<>dest),
  amount bigint NOT NULL CHECK(amount>0),
  expires_us bigint NOT NULL, state text NOT NULL CHECK(state in ('held','expired','settled')),
  PRIMARY KEY(world,operation),
  FOREIGN KEY (world,src) REFERENCES stores, FOREIGN KEY (world,dest) REFERENCES stores
);
CREATE TABLE postings (
  world text NOT NULL, operation text NOT NULL, store text NOT NULL, at_us bigint NOT NULL,
  delta bigint NOT NULL, unit text NOT NULL, revision bigint NOT NULL,
  PRIMARY KEY(world,operation,store),
  FOREIGN KEY(world,operation) REFERENCES reservations, FOREIGN KEY(world,store) REFERENCES stores
);
CREATE TABLE domains (
  world text NOT NULL REFERENCES heads, id text NOT NULL, generation bigint NOT NULL,
  PRIMARY KEY(world,id)
);
CREATE TABLE tickets (
  world text NOT NULL, id text NOT NULL, source text NOT NULL, destination text NOT NULL,
  departure_us bigint NOT NULL, maturity_us bigint NOT NULL CHECK(maturity_us>departure_us),
  version integer NOT NULL, manifest jsonb NOT NULL,
  arrival_us bigint CHECK(arrival_us>=maturity_us),
  disposition jsonb,
  PRIMARY KEY(world,id),
  FOREIGN KEY(world,source) REFERENCES domains,
  FOREIGN KEY(world,destination) REFERENCES domains,
  CHECK((arrival_us IS NULL)=(disposition IS NULL) AND source<>destination)
);
CREATE TABLE members (
  world text NOT NULL, id text NOT NULL,
  domain text, ticket text,
  epoch bigint NOT NULL CHECK(epoch>0),
  assembly text NOT NULL,
  state jsonb NOT NULL,
  PRIMARY KEY(world,id),
  FOREIGN KEY(world,domain) REFERENCES domains,
  FOREIGN KEY(world,ticket) REFERENCES tickets,
  CHECK(num_nonnulls(domain,ticket)=1)
);
CREATE TABLE ticket_outbox (
  world text NOT NULL,id text NOT NULL,PRIMARY KEY(world,id),
  FOREIGN KEY(world,id) REFERENCES tickets
);
