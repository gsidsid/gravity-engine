# syntax=docker/dockerfile:1
# Build from the repository root: docker build -f deploy/Dockerfile -t gravity-universe .
# Pin both base images by digest for a release you want to rebuild later.
FROM rust:1.90.0-bookworm AS build
RUN apt-get update \
 && apt-get install --yes --no-install-recommends protobuf-compiler python3 \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /src
COPY . .
RUN cargo fetch --locked
ENV CARGO_NET_OFFLINE=true CARGO_INCREMENTAL=0
RUN cargo build --locked --release -p gravity-universe --features workshop --bin gravity-universe \
 && cargo build --locked --release -p gravity-store --bin gravity-migrate
# Writes the licence notices of every crate in the server, and stops the build if one
# is missing. The second run checks that the same list covers gravity-migrate.
RUN set -eu; \
    target="$(rustc -vV | sed -n 's/^host: //p')"; \
    for program in gravity-universe gravity-migrate; do \
      python3 -m tools.notices --package gravity-universe --features workshop \
        --target "$target" --output rust-notices.txt --binary "target/release/$program"; \
    done; \
    test -s rust-notices.txt; test -s LICENSE; test -s NOTICE

FROM debian:bookworm-slim
RUN useradd --system --uid 10001 --user-group --no-create-home --shell /usr/sbin/nologin gravity
COPY --from=build /src/target/release/gravity-universe /src/target/release/gravity-migrate /opt/gravity/bin/
COPY --chmod=755 deploy/start /opt/gravity/bin/start
COPY --from=build /src/LICENSE /src/NOTICE /src/rust-notices.txt /opt/gravity/licenses/
ENV PATH=/opt/gravity/bin:/usr/bin:/bin
USER 10001:10001
STOPSIGNAL SIGTERM
ENTRYPOINT ["/opt/gravity/bin/start"]
CMD ["gravity-universe", "--help"]
