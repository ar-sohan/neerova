# ADR-026 — Google (OpenID Connect) sign-in for extension officers

- **Status:** Accepted
- **Week:** 16
- **Source:** [Week16_ARCHITECTURE.md](../weeks/Week16_ARCHITECTURE.md)
- **Extends:** ADR-011 (Zero Trust: OTP + short-lived JWT)

## Context
Extension officers work across many farms from an office computer and already have work Google accounts. Phone OTP for them costs an SMS per login and ties their access to a personal number.

## Decision
We will accept Google ID tokens at `POST /auth/google` (enabled when `NEEROVA_GOOGLE_CLIENT_ID` is set). `GoogleIdTokenVerifier` checks the RS256 signature against Google's published keys (cached, refreshed on an unknown key id), the issuer, the audience (our client id), expiry and `email_verified`, and optionally the organisation (`hd`). `GoogleSignInService` links the Google account id to an officer account pre-registered by email (`NEEROVA_OFFICER_GOOGLE_EMAILS`), then issues Neerova's normal 15-minute JWT. Farmers keep phone OTP.

## Alternatives
*A full OAuth library or an identity provider (Auth0, Keycloak)*: sensible at scale; for one provider and one role, about 100 lines we can read and test are enough. *Google sign-in for everyone*: many farmers have no Google account and use basic phones.

## Consequences
+ No passwords stored; officers' access ends when their organisation disables the Google account. + Authentication (who you are) stays separate from authorisation (registered officer? which farms?). − Depends on reaching Google's key endpoint (keys are cached for 6 hours). − Officers must be registered by email before their first sign-in.
