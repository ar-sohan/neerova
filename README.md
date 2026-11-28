# Neerova

**Neerova: A Safety-Verified Agentic AI Architecture for Autonomous Pond Aeration and Feeding with IoT and Edge–Cloud Computing**

CSC 4273 — Software Architecture & Design Patterns (AIUB), Summer 2025-26 running project.

This repository grows one lecture at a time, the same way the course's UniRide reference project does.
Each week is built on its own feature branch, merged into `main`, and tagged.

## How to run
```bash
cd neerova-backend
npm install
npm test
npm start
```

## Weekly build log
Each week is developed on a feature branch, merged into `main` with a merge commit, and tagged.
Check out any tag to see the project exactly as it was at the end of that week (`git checkout v0.1.0-week1`).

| Week | Topic | Branch | Tag | Notes |
|---|---|---|---|---|
| 1 | Architecture foundations: SOLID + quality attributes | `feature/week-01-solid-foundations` | `v0.1.0-week1` | [README](docs/weeks/Week01_README.md) · [Architecture](docs/weeks/Week01_ARCHITECTURE.md) |
| 2 | Foundational styles: layered + MVC, composition root, C4 L1 | `feature/week-02-layered-mvc` | `v0.2.0-week2` | [README](docs/weeks/Week02_README.md) · [Architecture](docs/weeks/Week02_ARCHITECTURE.md) |
| 3 | Creational patterns: Singleton pool, Factory Method channels, Abstract Factory species, Builder plans | `feature/week-03-creational-patterns` | `v0.3.0-week3` | [README](docs/weeks/Week03_README.md) · [Architecture](docs/weeks/Week03_ARCHITECTURE.md) |
| 4 | Structural patterns: probe Adapter, planning Facade, reading Proxy, channel Decorators, cost Composite | `feature/week-04-structural-patterns` | `v0.4.0-week4` | [README](docs/weeks/Week04_README.md) · [Architecture](docs/weeks/Week04_ARCHITECTURE.md) |
| 5 | Behavioural patterns: control Strategy, plan Observer, actuation Command, feeding Template Method, plan State | `feature/week-05-behavioural-patterns` | `v0.5.0-week5` | [README](docs/weeks/Week05_README.md) · [Architecture](docs/weeks/Week05_ARCHITECTURE.md) |
| 6 | Distributed & cloud-native: event broker, circuit breaker + retry, planner fallback, activation saga | `feature/week-06-distributed-cloud-native` | `v0.6.0-week6` | [README](docs/weeks/Week06_README.md) · [Architecture](docs/weeks/Week06_ARCHITECTURE.md) |
| 8 | NFAs & scalability: bulkhead, timeout, consistent-hash sharding, load balancing, mini-ATAM | `feature/week-08-nfa-scalability` | `v0.8.0-week8` | [README](docs/weeks/Week08_README.md) · [Architecture](docs/weeks/Week08_ARCHITECTURE.md) |
| 9 | Performance, security & ADRs: cache-aside weather, OTP + JWT, edge API keys, rate limiting, observability | `feature/week-09-performance-security` | `v0.9.0-week9` | [README](docs/weeks/Week09_README.md) · [Architecture](docs/weeks/Week09_ARCHITECTURE.md) |
| 10 | Decentralised & IoT: MQTT topics, pond-node reflex, edge filtering/buffering, hash-chained decision ledger | `feature/week-10-iot-decentralised` | `v0.10.0-week10` | [README](docs/weeks/Week10_README.md) · [Architecture](docs/weeks/Week10_ARCHITECTURE.md) |
| 11 | Agentic AI: ReAct planning agent with tools, memory, step budget and guardrails; autonomy modes; RAG advisor | `feature/week-11-agentic-ai` | `v0.11.0-week11` | [README](docs/weeks/Week11_README.md) · [Architecture](docs/weeks/Week11_ARCHITECTURE.md) |
