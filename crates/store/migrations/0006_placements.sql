-- Which machine runs a domain. The holder renews `until`. Once that time has passed, or
-- when it is NULL because the holder let go, any machine may take the domain over. That
-- raises the fence of the frontier and writes the new one here in one transaction, so a
-- row belongs to a writer only while both fences are equal.
CREATE TABLE placements (
    universe text NOT NULL, domain text NOT NULL,
    machine text NOT NULL CHECK(octet_length(machine) BETWEEN 1 AND 255),
    fence bigint NOT NULL CHECK(fence>0),
    -- The clock of the database decides, so the clocks of machines need not agree.
    until timestamptz,
    PRIMARY KEY (universe,domain),
    FOREIGN KEY (universe,domain) REFERENCES frontier
);
