# Neerova — Final Presentation Outline (≤ 10 minutes, every member speaks)

| # | Slide | Speaker | Time |
|---|---|---|---|
| 1 | **The problem**: dawn oxygen crashes kill fish; timers waste electricity; poor connectivity | Anurag | 1:00 |
| 2 | **What Neerova does**: agent proposes → plain code verifies → edge acts | Arif | 1:00 |
| 3 | **C4 Level 2** (cloud · edge box · pond node; ALB, EC2 ASG, RDS, Redis, Lambda) | Adnan | 1:30 |
| 4 | **Key ADR — ADR-015 Propose–verify–act** (context, alternatives, consequences ±) | Arif | 1:30 |
| 5 | **Availability**: three fallback tiers, saga, circuit breaker (ADR-007/008) | Tanzimul | 1:00 |
| 6 | **Security & alerts**: OTP + JWT, farm-scoped edge keys, push + SMS + voice | Tanzimul | 0:45 |
| 7 | **Numbers**: 22 simulated nights — unsafe proposals, repairs, cost per night; p99 latency | Adnan | 1:15 |
| 8 | **Honest trade-off**: agent safe but not yet cheaper; twin uncalibrated → shadow-mode trial + canary | Anurag | 0:45 |
| 9 | **Next steps & questions** | all | 0:15 |

Rules from the lecture: lead with the problem, quantify claims, no code on slides, stay under 10 minutes.
Numbers come from `npm test` and `npm run compare` at tag `v0.13.0-week13`.
