-- Each universe can contain multiple domains. Receipts outlive journal packing
-- and remain addressable after custody moves away from the admitting domain.
CREATE TABLE frontier (
  universe text NOT NULL, domain text NOT NULL, rules text NOT NULL, genesis bytea NOT NULL,
  fence bigint NOT NULL CHECK(fence > 0), tick bigint NOT NULL CHECK(tick>=0),
  at_us bigint NOT NULL, checkpoint bigint NOT NULL CHECK(checkpoint BETWEEN 0 AND tick),
  digest bytea NOT NULL CHECK(octet_length(digest)=32),
  PRIMARY KEY(universe,domain)
);
CREATE TABLE cuts (
  universe text NOT NULL, domain text NOT NULL, tick bigint NOT NULL,
  rules text NOT NULL, at_us bigint NOT NULL, state bytea NOT NULL, digest bytea NOT NULL,
  PRIMARY KEY(universe,domain,tick),
  FOREIGN KEY (universe,domain) REFERENCES frontier
);
CREATE TABLE history (
  universe text NOT NULL, domain text NOT NULL, tick bigint NOT NULL CHECK(tick>0),
  fence bigint NOT NULL, from_us bigint NOT NULL, at_us bigint NOT NULL CHECK(at_us>from_us),
  inputs bytea NOT NULL, effects bytea NOT NULL, digest bytea NOT NULL,
  PRIMARY KEY(universe,domain,tick),
  FOREIGN KEY (universe,domain) REFERENCES frontier
);
CREATE TABLE outcomes (
  universe text NOT NULL, actor bigint NOT NULL, command text NOT NULL,
  domain text NOT NULL, tick bigint NOT NULL, payload bytea NOT NULL, reply bytea NOT NULL,
  PRIMARY KEY(universe,actor,command),
  FOREIGN KEY (universe,domain) REFERENCES frontier
);
CREATE TABLE mail (
  universe text NOT NULL, domain text NOT NULL, actor bigint NOT NULL, seq bigint NOT NULL,
  tick bigint NOT NULL, event bytea NOT NULL,
  PRIMARY KEY(universe,domain,actor,seq),
  FOREIGN KEY (universe,domain) REFERENCES frontier
);
CREATE INDEX mail_order ON mail(universe,domain,tick,actor,seq);
CREATE TABLE deliveries (
  universe text NOT NULL, domain text NOT NULL, actor bigint NOT NULL, seq bigint NOT NULL,
  consumer text NOT NULL, event bytea NOT NULL,
  PRIMARY KEY(universe,domain,actor,seq,consumer),
  FOREIGN KEY (universe,domain,actor,seq) REFERENCES mail
);
CREATE TABLE packed (
  universe text NOT NULL, domain text NOT NULL, first_tick bigint NOT NULL, last_tick bigint NOT NULL,
  records bytea NOT NULL, digest bytea NOT NULL,
  PRIMARY KEY(universe,domain,first_tick),
  FOREIGN KEY (universe,domain,last_tick) REFERENCES cuts,
  CHECK(first_tick>0 AND first_tick<=last_tick)
);
