-- Entities on their way between two domains of one universe. The step in which they
-- leave writes the row, and the step in which they enter marks it. So they are always
-- in exactly one place: in one domain, or in one row without `entered`.
CREATE TABLE passages (
    universe text NOT NULL, id text NOT NULL,
    source text NOT NULL, departed bigint NOT NULL CHECK(departed>0),
    target text NOT NULL CHECK(target<>source), entered bigint CHECK(entered>0),
    cargo bytea NOT NULL,
    PRIMARY KEY (universe,id),
    FOREIGN KEY (universe,source) REFERENCES frontier(universe,domain)
    -- No reference to the target: its writer changes that row in every step, and
    -- checking it here would make the two domains wait for each other.
);
CREATE INDEX passages_open ON passages (universe,target) WHERE entered IS NULL;
CREATE INDEX passages_departed ON passages (universe,source,departed);
CREATE INDEX passages_entered ON passages (universe,target,entered) WHERE entered IS NOT NULL;
-- The domains besides the first that a server opens again. A closed one keeps its history.
CREATE TABLE regions (
    universe text NOT NULL, domain text NOT NULL, closed boolean NOT NULL DEFAULT false,
    PRIMARY KEY (universe,domain),
    FOREIGN KEY (universe,domain) REFERENCES frontier
);
CREATE INDEX regions_open ON regions (universe) WHERE NOT closed;
