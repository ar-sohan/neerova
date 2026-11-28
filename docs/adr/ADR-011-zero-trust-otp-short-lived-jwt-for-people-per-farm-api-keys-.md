# ADR-011 — Zero-Trust: OTP + short-lived JWT for people, per-farm API keys for edge boxes

- **Status:** Accepted
- **Week:** 9
- **Source:** [Week09_ARCHITECTURE.md](../weeks/Week09_ARCHITECTURE.md)

## Context
farmers use cheap Android phones and SMS; edge boxes post readings unattended; a leaked credential must not expose other farms.

## Decision
We will authenticate every request: phone OTP → 15-minute HS256 JWT for farmers/officers; hashed, farm-scoped API keys for edge boxes (readings only); token-bucket rate limiting per principal; farm-scoped authorisation on every `:farmId`, `:pondId`, `:planId`.

## Alternatives
*Passwords* — poor fit for farmers, password reuse. *Sessions in Redis* — server state on every request; JWT keeps the API stateless (ADR-009). *Network trust (VPN for edge boxes)* — castle-and-moat; one compromised box sees everything.

## Consequences
+ a stolen edge key can only add readings to one farm; + stateless scale-out. − JWTs cannot be revoked before expiry (hence 15 min + refresh later); − SMS OTP depends on Twilio availability and costs money per login; − the secret must move to Secrets Manager before production.
