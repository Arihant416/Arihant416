# Arihant Jain

**Senior Backend Engineer · Distributed Systems & Platform Infrastructure · Python · AWS**

I build and run the infrastructure behind 200+ KYC APIs. I work at Perfios, where I scale and maintain the core APIs of TotalKYC, an identity-verification platform.

---

## What that looks like

- **Cost:** cut third-party vendor spend **55%** across 12 flagship APIs by rebuilding the routing and caching layer.
- **Reliability:** built a multi-region deployment pipeline in GitLab CI/CD for a platform serving **7M+ daily requests**. Switching regions takes a single configuration change.
- **Platform:** designed and rolled out **shared-utilities** (secrets access, schema validation, request configuration) across **200+ production APIs**. A fleet-wide change now ships through one pipeline run per stage, instead of stack-by-stack redeploys that could take weeks, and its 3-tier config cache took **40%** of the load off the database.
- **Egress:** built a shared egress framework for **120+ APIs**. Health checks and automatic cooldowns raised first-attempt success from **60–70% to 90–95%**.
- **Coordination:** built a Redis-backed session library that lets one worker renew a shared session at a time. Session failures fell **35%**.
- **Operations:** brought incidents from **12–13 a week to 2–3** with trend-based monitoring.

---

## Tech

Where they show up:

- **Python:** 200+ APIs migrated from 3.9 to 3.12, zero production rollbacks
- **Redis:** the session-renewal lock; the quota-meter Lua script
- **Celery + ECS / Fargate:** long-running workers, 3× throughput
- **AWS Lambda:** concurrent runs that share one session, renewed by one worker at a time
- **Docker:** workloads containerized for cloud and on-premises
- **GitLab CI/CD:** the DR switchover pipeline

Also in the toolbox: FastAPI, Node.js, JavaScript, MongoDB, MySQL, RabbitMQ, Amazon SQS, S3, CloudFormation, AWS CloudWatch, Prometheus, Grafana, REST APIs, Microservices, Event-driven architecture, Pytest

---

## Project

### [Distributed Quota-Metering Engine](https://github.com/Arihant416/quota-meter)

A per-organization, per-feature quota service. A single Redis Lua script validates, deduplicates, deducts, and records denials atomically, with all-or-nothing batches, idempotent refunds, and cron-free monthly resets. Load-tested 1,000 requests across 50 concurrent workers and 3 service instances with zero over-serving; same-key retries are charged once.

---

## Elsewhere

[Portfolio](https://arihant416.vercel.app) · [LinkedIn](https://linkedin.com/in/arihant416) · [arihantjain416@gmail.com](mailto:arihantjain416@gmail.com)
