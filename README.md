# Arihant Jain

**Senior Backend Engineer · Distributed Systems & Platform Infrastructure · Python · AWS**

I make unreliable systems reliable. At Perfios, I own 40+ identity and utility APIs and help build shared Python libraries used across 200+ APIs.

---

## What that looks like

- Introduced a dedicated worker and queue limits for a flagship API, reducing average latency from **2.2s to 1.45s**.
- Co-designed an egress framework adopted by **120+ APIs**. Over a month, first-attempt success on 30+ measured APIs rose from 60–70% to **90–95%**.
- Led the migration of **240+ APIs** to Python 3.12 container images in one quarter, stack by stack, with no production rollback.
- Helped build shared Python libraries used across **200+ APIs**, bringing configuration, request handling and alerts into one place.

---

## Tech

Python · AWS (S3, EC2, Lambda, SSM, ECR, ECS, Fargate, CloudWatch, CloudFormation, Step Functions) · Redis · MongoDB · Docker · Celery · FastAPI · GitLab CI/CD

---

## Project

### [Distributed Quota-Metering Engine](https://github.com/Arihant416/quota-meter)

A per-organization, per-feature quota service. A single Redis Lua script validates, deduplicates, deducts, and records denials atomically, with all-or-nothing batches, idempotent refunds, and cron-free monthly resets. Load-tested 1,000 requests across 50 concurrent workers and 3 service instances with zero over-serving; same-key retries are charged once.

---

## Elsewhere

[Portfolio](https://arihant416.vercel.app) · [LinkedIn](https://linkedin.com/in/arihant416)
