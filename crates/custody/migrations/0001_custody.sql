-- Use explicit schema names. The host's migration ledger and search path are
-- shared. Only this optional composition needs these independently pinned tables.
CREATE SCHEMA custody;
CREATE TABLE custody.installation (
  version integer PRIMARY KEY,
  digest bytea NOT NULL CHECK(octet_length(digest)=32)
);
CREATE TABLE custody.domains (
  universe text NOT NULL, domain text NOT NULL, rules text NOT NULL,
  frame text NOT NULL, mu double precision NOT NULL CHECK(mu>0),
  epoch_us bigint NOT NULL, hz integer NOT NULL CHECK(hz BETWEEN 1 AND 240),
  genesis bytea NOT NULL CHECK(octet_length(genesis)=32),
  chain bytea NOT NULL CHECK(octet_length(chain)=32), opened boolean NOT NULL,
  PRIMARY KEY(universe,domain)
);
CREATE TABLE custody.changes (
  universe text NOT NULL, domain text NOT NULL, tick bigint NOT NULL CHECK(tick>0),
  ordinal integer NOT NULL CHECK(ordinal>=0), payload bytea NOT NULL,
  chain bytea NOT NULL CHECK(octet_length(chain)=32),
  PRIMARY KEY(universe,domain,tick,ordinal),
  FOREIGN KEY(universe,domain) REFERENCES gravity.frontier
);
CREATE TABLE custody.tickets (
  universe text NOT NULL, id text NOT NULL, source text NOT NULL, destination text NOT NULL,
  root bigint NOT NULL CHECK(root<>0), version integer NOT NULL CHECK(version>0),
  revision bigint NOT NULL CHECK(revision>0), departed_us bigint NOT NULL, maturity_us bigint NOT NULL,
  anchor_us bigint NOT NULL, anchor bytea NOT NULL, digest bytea NOT NULL CHECK(octet_length(digest)=32),
  disposition bytea NOT NULL, terminal boolean NOT NULL,
  PRIMARY KEY(universe,id),
  FOREIGN KEY(universe,source) REFERENCES custody.domains,
  FOREIGN KEY(universe,destination) REFERENCES custody.domains,
  CHECK(source<>destination AND maturity_us>departed_us AND anchor_us>=departed_us)
);
CREATE UNIQUE INDEX one_open_ticket ON custody.tickets(universe,root) WHERE NOT terminal;
CREATE TABLE custody.outbox (
  universe text NOT NULL, ticket text NOT NULL, revision bigint NOT NULL,
  destination text NOT NULL, next_us bigint NOT NULL, notice bytea NOT NULL, consumed boolean NOT NULL,
  PRIMARY KEY(universe,ticket,revision),
  FOREIGN KEY(universe,ticket) REFERENCES custody.tickets,
  FOREIGN KEY(universe,destination) REFERENCES custody.domains
);
CREATE INDEX notices_due ON custody.outbox(universe,destination,next_us,ticket) WHERE NOT consumed;
CREATE TABLE custody.inbox (
  universe text NOT NULL, ticket text NOT NULL, revision bigint NOT NULL,
  domain text NOT NULL, tick bigint NOT NULL, ordinal integer NOT NULL, reply bytea NOT NULL,
  PRIMARY KEY(universe,ticket,revision),
  FOREIGN KEY(universe,ticket,revision) REFERENCES custody.outbox,
  FOREIGN KEY(universe,domain,tick,ordinal) REFERENCES custody.changes
);
-- Member IDs are local to their assembly. A terminal ticket retains every child
-- and balance as a tombstone. No key is reused on loss or at a later crossing.
CREATE TABLE custody.members (
  universe text NOT NULL, root bigint NOT NULL CHECK(root<>0), category smallint NOT NULL CHECK(category BETWEEN 0 AND 2),
  member bigint NOT NULL, epoch bigint NOT NULL CHECK(epoch>0), owner bigint NOT NULL CHECK(owner>0),
  custodian bigint NOT NULL CHECK(custodian>0), version bigint NOT NULL CHECK(version>0), parent bigint,
  domain text, ticket text, retired boolean NOT NULL,
  PRIMARY KEY(universe,root,category,member),
  FOREIGN KEY(universe,domain) REFERENCES custody.domains,
  FOREIGN KEY(universe,ticket) REFERENCES custody.tickets,
  CHECK(num_nonnulls(domain,ticket)=1 AND (NOT retired OR ticket IS NOT NULL)),
  CHECK(category<>0 OR member=0)
);
CREATE INDEX custody_by_domain ON custody.members(universe,domain);
CREATE TABLE custody.stock (
  universe text NOT NULL, root bigint NOT NULL, account bigint NOT NULL,
  unit bigint NOT NULL CHECK(unit>0), capacity bigint NOT NULL CHECK(capacity>=0),
  balance bigint NOT NULL CHECK(balance BETWEEN 0 AND capacity),
  category smallint NOT NULL DEFAULT 2 CHECK(category=2),
  PRIMARY KEY(universe,root,account,unit),
  FOREIGN KEY(universe,root,category,account) REFERENCES custody.members
);
CREATE TABLE custody.operations (
  universe text NOT NULL, site bigint NOT NULL, serial bigint NOT NULL CHECK(serial>0),
  domain text NOT NULL, tick bigint NOT NULL, ordinal integer NOT NULL, at_us bigint NOT NULL,
  actor bigint NOT NULL CHECK(actor>0), command text NOT NULL, lots bigint NOT NULL CHECK(lots>=0),
  PRIMARY KEY(universe,site,serial),
  UNIQUE(universe,domain,tick,ordinal),
  FOREIGN KEY(universe,domain,tick,ordinal) REFERENCES custody.changes
);
-- One row is one matched debit and credit in one unit. Two independent
-- unbalanced posting rows cannot be represented by this schema.
CREATE TABLE custody.postings (
  universe text NOT NULL, site bigint NOT NULL, serial bigint NOT NULL,
  leg integer NOT NULL CHECK(leg>=0), unit bigint NOT NULL, amount bigint NOT NULL CHECK(amount>0),
  debit bigint NOT NULL, receiver bigint NOT NULL, credit bigint NOT NULL,
  PRIMARY KEY(universe,site,serial,leg),
  FOREIGN KEY(universe,site,serial) REFERENCES custody.operations,
  FOREIGN KEY(universe,site,debit,unit) REFERENCES custody.stock,
  FOREIGN KEY(universe,receiver,credit,unit) REFERENCES custody.stock,
  CHECK(site<>receiver OR debit<>credit)
);
