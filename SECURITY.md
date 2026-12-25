# Security

Report a suspected vulnerability privately through the repository's **Security** tab on GitHub. Do not open a public issue with exploit details, credentials or world data. Include the commit, the command or message that triggers the problem, and what you observed.

## What the engine trusts

- The host owns time, physics and custody. A client sends typed intents and samples. It never supplies an outcome.
- Wire messages, blueprints, content manifests and scenario files are untrusted. They are size-limited and validated before they change state.
- Saved records are private and tied to the build that wrote them. Do not load a database or archive from a source you do not trust.
- Authored content is data. It cannot run scripts.
- Plugins are compiled Rust code with full access to the process. Review them like any other dependency.

## Running a world

Keep the server on loopback unless you have configured pilot keys, allowed origins and a TLS proxy. The proxy must limit how many connections and requests each address may have. The server gives a connection without an accepted grant 5 seconds, keeps at most 128 of them and drops the oldest first, so they cannot take a pilot's place. A faster flood can still keep new pilots out, because it pushes them out before they have joined. For pilots 200 ms away that takes between 600 and 1,000 connections a second. Pilots who have joined keep their places, but a flood that overloads the machine can still stop the world. One pilot with a valid key can also keep others from joining by reconnecting nonstop, from about 60 times a second. The limits for each address in the proxy example prevent that from a single address. Otherwise remove that pilot's key and restart the server. [Deployment](docs/deploy.md) has an example with limits. A world without `--keys` accepts any local pilot and is for development only. The optional operator port for health checks and metrics has no credentials, so keep it on loopback or a private network. Store keys, dumps and world folders outside Git. `.local/` is ignored for this purpose.

The task desk identifies people by name only and has no authentication. Do not expose its port.
