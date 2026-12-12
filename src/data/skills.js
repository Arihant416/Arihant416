// Skills, decided 2026-11-21 (Playwright and Selenium removed 2026-11-28; C++, Security and SQL removed
// 2026-12-12, SQL folds into MySQL): 23 tools, the same 23 as README.md. Check the Skills
// rules in CLAUDE.md before adding anything.
// - primary: used in the production work on this page; `use` says for what (each phrase
//   restates a fact shown elsewhere on the page).
// - concept: no logo (a practice, not a product); listed as text under the cloud.
// - low: a logo tile on larger screens only; on phones it moves to the chips under the
//   cloud, so all 23 stay visible at every width.
export const tools = [
  { name: 'Python', primary: true, use: '3.9 → 3.12 across 200+ APIs, zero production rollbacks' },
  { name: 'Redis', primary: true, use: 'the session-renewal lock, and state that Celery workers keep between jobs' },
  { name: 'Celery', primary: true, use: 'long-running workers that replaced a Lambda integration (3× throughput)' },
  { name: 'ECS / Fargate', primary: true, use: 'where those workers run' },
  { name: 'AWS Lambda', primary: true, use: 'concurrent runs that share one session, renewed by one worker at a time' },
  { name: 'Docker', primary: true, use: 'workloads containerized during the 3.12 migration' },
  { name: 'GitLab CI/CD', primary: true, use: 'multi-stage pipelines to both regions, with SAST on every run' },
  { name: 'FastAPI' },
  { name: 'Node.js' },
  { name: 'JavaScript', low: true },
  { name: 'MongoDB' },
  { name: 'MySQL' },
  { name: 'RabbitMQ' },
  { name: 'Amazon SQS' },
  { name: 'S3' },
  { name: 'CloudFormation', low: true },
  { name: 'AWS CloudWatch' },
  { name: 'Prometheus', low: true },
  { name: 'Grafana', low: true },
  { name: 'Pytest' },
  { name: 'REST APIs', concept: true },
  { name: 'Microservices', concept: true },
  { name: 'Event-driven architecture', concept: true },
];

// All 23 names, for anything that needs the flat list.
export const allTools = tools.map((tool) => tool.name);
