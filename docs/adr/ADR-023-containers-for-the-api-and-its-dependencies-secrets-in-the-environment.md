# ADR-023 — Containers for the API and its dependencies; secrets in the environment

- **Status:** Accepted
- **Week:** 15
- **Source:** [Week15_ARCHITECTURE.md](../weeks/Week15_ARCHITECTURE.md)

## Context
With PostgreSQL, Redis and (for the hardware pilot) an MQTT broker, "install Node and run npm start" is no longer enough to run Neerova. Team members use Windows, macOS and Linux. Secrets (JWT key, edge API keys, database password) must never be committed.

## Decision
We will ship a two-stage `Dockerfile` (build with dev tools; run with only runtime packages, as the unprivileged `node` user, with a `/health` health check) and a root `docker-compose.yml` that starts the API with PostgreSQL 16 and Redis 7, plus Mosquitto under the `edge` profile. Configuration and secrets come from environment variables: a local `.env` (git-ignored; `.env.example` documents every key) or the host's secret settings on Render/Koyeb. CI builds the image on every push.

## Alternatives
*Install PostgreSQL and Redis by hand on each laptop*: slow, different versions, "works on my machine". *Kubernetes*: far beyond a pilot's needs. *AWS Secrets Manager now*: right for production on AWS, but we do not run on AWS yet; environment variables are the portable lowest common denominator (twelve-factor).

## Consequences
+ One command (`docker compose up --build`) gives every member the same stack. + The image is small and contains no compiler or tests. + The process receives SIGTERM directly and shuts down gracefully, committing queued writes. − Docker Desktop must be installed (free for students). − Environment variables are visible to anyone who can inspect the container; a managed secret store is the next step in production.
