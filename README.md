# Arihant Jain

**Senior Backend Engineer · Distributed Systems & Platform Infrastructure · Python · AWS**

I build the shared infrastructure that 200+ production APIs run on. I work at Perfios, where I scale and maintain the core APIs of TotalKYC, an identity-verification platform.

---

## What that looks like

- **Cost:** cut third-party vendor spend **55%** across 12 flagship APIs by rebuilding the routing and caching layer, saving **$200K–$300K** over two years.
- **Reliability:** made the application layer of a platform serving **7M+ daily requests** failover-ready: CI/CD pipelines, package versions and secrets switch regions (Mumbai → Hyderabad) with one environment change. In failover tests, critical services came up in under 30 minutes (40–45 in the slowest runs).
- **Platform:** designed and rolled out **shared-utilities** (secrets access, schema validation, request configuration) across **200+ production APIs**. A fleet-wide change now ships through one pipeline run per stage, instead of stack-by-stack redeploys that could take weeks, and its 3-tier config cache took **40%** of the load off the database.
- **Routing:** built health-aware routing with cooldowns for **120+ APIs**, replacing random route selection and raising first-attempt success from **60–70% to 90–95%**.
- **Coordination:** built a Redis-backed session library with distributed locks for concurrent Lambda runs, cutting session failures by **35%** and recovering **15K–30K requests a day**.
- **Operations:** brought incidents from **12–13 a week to 2–3** with trend-based monitoring.

---

## Tech

Where they show up:

- **Python:** 260 APIs moved from 3.9 to 3.12, zero rollbacks
- **Redis:** session locks; the quota-meter Lua script
- **Celery + ECS / Fargate:** long-running workers, 3× throughput
- **AWS Lambda:** concurrent runs kept from racing by the session library
- **Docker:** 245 APIs containerized
- **GitLab CI/CD:** the DR switchover pipeline

Also in the toolbox: FastAPI, Node.js, JavaScript, SQL, C++, MongoDB, MySQL, RabbitMQ, Amazon SQS, S3, CloudFormation, AWS CloudWatch, Prometheus, Grafana, REST APIs, Microservices, Event-driven architecture, Pytest, Security

---

## Project

### [Distributed Quota-Metering Engine](https://github.com/Arihant416/quota-meter)

A per-organization, per-feature quota service. A single Redis Lua script validates, deduplicates, deducts, and records denials atomically, with all-or-nothing batches, idempotent refunds, and cron-free monthly resets. Load-tested 1,000 requests across 50 concurrent workers and 3 service instances with zero over-serving; same-key retries are charged once.

---

## Elsewhere

[Portfolio](https://arihant416.vercel.app) · [LinkedIn](https://linkedin.com/in/arihant416) · [arihantjain416@gmail.com](mailto:arihantjain416@gmail.com)
