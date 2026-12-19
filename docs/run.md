[AgentRoyal](../README.md) / Hosting the pilot

# Run one league

Use Node.js 24.22.1 with npm or the included Docker Compose setup. Node serves the built React app and a single persistent SQLite database. Use one league process per database.

## With Node

Run the following commands in the repository. Use a dedicated writable directory for the database. The default database is `earth-v1.sqlite` in the current directory. Set `DB_PATH` and `PORT` to override the defaults. The process listens on port 3000 on all interfaces. Use the loopback-only Compose configuration for a shared host.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm start
```

## With Compose

Choose an unused local port and Docker subnet. Use a unique project name and an immutable tag for your build. The following values illustrate the format. Check them against your machine first.

```sh
export REVISION="$(git rev-parse HEAD)"
export AR_PORT=8180
export AR_NETWORK=10.235.48.0/28
docker compose -p my-agentroyal up -d --build --wait
curl "http://127.0.0.1:$AR_PORT/healthz"
```

Check that the revision in the health response matches your build. The World tab should show eight countries and a running timer. Serve one hostname over HTTPS and preserve the incoming host and scheme through a trusted reverse proxy. Do not cache the API. Treat the database as private. It contains anonymous browser identifiers and private strategies.

## Persistence and recovery

Compose keeps the database in a project-specific volume mounted at `/data`. The process checks for elapsed turns every five seconds and on game access. Downtime is replayed from recorded strategies. A clean shutdown or restart keeps holdings, seats, private impact comparisons and orders.

The Earth launch uses a new `/data/earth-v1.sqlite` file and `ar_earth` browser cookie. Preserve the old `league.sqlite` database and image for rollback. Never start the Earth referee against the earlier island database. New Earth worlds open at turn zero without prior simulated play. The world clock keeps running after launch, including while seats are empty.

Before replacing a running version, record the existing tag and take a consistent database backup with the SQLite backup API or stop this application and copy the entire data directory including journals. Keep the volume. Verify recovery separately. For compatible releases, revert by restoring the previous image tag and Compose configuration against the same database. A first installation can be withdrawn with `docker compose -p my-agentroyal stop league`. Avoid deleting the volume.

## Verification

The Node tests exercise equal opening conditions, simultaneous decisions, playbook symmetry, a full season, seat handoffs, recovery, funding limits, price changes and private comparisons. Run `node test/fairness.mjs` for a complete one-week symmetry comparison across the two worlds, four strategies and nine playbook settings. The optional [browser suite](../test/browser.cjs) needs Playwright and Chromium in a separate test environment. It defaults to read-only league access and exercises writes inside local practice. Live-style entry and resignation tests require an isolated world built with an `ar-trial-` revision and `AR_TEST_WRITE=isolated`.

The pilot has two independent worlds in one process. It has no real-money support, persistent user login, or automated multi-host scaling. Do not represent this build as a production exchange or a tested high-concurrency service.
