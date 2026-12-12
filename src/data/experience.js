// Every number here must trace to the metric register in CLAUDE.md.
// **text** marks a key figure; the Experience component renders it bold.
// Shape: employer { company, date, roles[] } → role { title, date, location,
// promotedFrom?, org?, summary, built?, outcomes?, metrics? }.
// `org` overrides the timeline's "company · location" line.
// Layout rules (Iteration 2 design): each fact appears once on the page.
// - a built item with a `point` is shown as one of its role's points (with an anchor id);
//   one without is shown under "More from this role".
// - an outcome may be { more: true, text }: shown under "More from this role".
export const workExperience = [
  {
    company: 'Perfios (Karza Technologies)',
    date: 'Oct 2022 – Present',
    roles: [
      {
        title: 'Senior Software Engineer',
        date: 'Apr 2024 – Present',
        location: 'New Delhi, IN (Remote)',
        promotedFrom: 'Software Engineer I',
        summary: 'Scale and maintain the core APIs of TotalKYC, Perfios\' identity-verification platform, and build the shared infrastructure underneath them.',
        // Arihant (Dec 12): no separate Selected work section; the shared pieces live here, as
        // this role's first points (a `point` makes a built item a visible line, with its id).
        built: [
          {
            // Public name per Arihant (Dec 12): "shared egress framework". The old anchor
            // (#health-aware-routing) still lands on it (Experience renders an alias).
            name: 'shared egress framework',
            point: 'Built a shared egress framework adopted by **120+ APIs**: health-checked cooldowns took first-attempt success from 60–70% to **90–95%**.',
          },
          {
            // No failover timings in public copy (Arihant, Dec 12). The line is his pick.
            name: 'deployment pipeline',
            point: "Made deployments multi-region on GitLab CI/CD, because outages don't send calendar invites: switching regions is **one environment change**.",
          },
          {
            name: 'session library',
            point: 'Built a Redis session library with distributed locks, so concurrent Lambda runs take turns: **35% fewer** session failures.',
          },
          {
            name: 'shared-utilities',
            point: 'Designed shared-utilities, a config library whose 3-tier cache took **40%** of the config load off the database.',
          },
        ],
        outcomes: [
          'Cut third-party vendor spend **55%** across 12 flagship APIs by rebuilding the routing and caching layer.',
          'Brought incidents from **12–13 a week to 2–3** with trend-based monitoring.',
          { more: true, text: 'Cut triage SLA from **3 days to 3–4 hours** by mentoring junior and support engineers on triage; reviewed 70+ pull requests.' },
        ],
      },
      {
        title: 'Software Engineer I',
        date: 'Oct 2022 – Apr 2024',
        location: 'Mumbai, IN (Remote)',
        summary: 'Built and maintained TotalKYC\'s core verification APIs, with a focus on latency, throughput and safe migrations.',
        built: [
          {
            name: 'vendor-biller',
            tone: 'cobalt',
            text: 'A usage-tracking library that automated vendor billing, adopted by multiple products.',
            stat: { value: '+25%', label: 'billing accuracy' },
          },
        ],
        outcomes: [
          'Moved a Lambda-based integration to long-running Celery workers on AWS Fargate, with RabbitMQ as the broker and Redis keeping state between jobs: **3× throughput**. Retries with backoff and rate limits let us drop an external vendor.',
          'Led the Python 3.9 → 3.12 migration across **260 APIs**: 245 containerized for cloud and on-prem, **zero production rollbacks**.',
          'Cut P99 from **8s to 3s** on legacy client-facing KYC APIs by removing redundant ingestion steps and reworking each API\'s fetch strategy.',
        ],
        metrics: [
          { value: '30+', label: 'APIs shipped in six months' },
          { value: '100+', label: 'APIs maintained across 300+ data integrations' },
        ],
      },
    ],
  },
  {
    company: 'InTimeTec',
    date: 'Mar 2021 – Sep 2022',
    roles: [
      {
        title: 'Software Engineer',
        date: 'Aug 2021 – Sep 2022',
        location: 'Jaipur, IN (Onsite)',
        promotedFrom: 'Intern (Mar – Aug 2021)',
        org: 'InTimeTec · client RedBuilt (US) · Jaipur, IN (Onsite)',
        summary: "Led front-end, then the whole project, taking the client's desktop-only .NET tool to the web.",
        outcomes: [
          'Rebuilt the desktop tool as a responsive Angular web app: from a handful of on-site users to **~70**, plus 6 new modules.',
          'Led the project as the team grew from one engineer to four. Cut deployment cycles **44%** with CI/CD and raised test coverage **54%** with Karma/Jasmine.',
        ],
        metrics: [
          { value: '~70', label: 'users, up from a handful' },
          { value: '−44%', label: 'deployment cycle time' },
        ],
      },
    ],
  },
];

export const projects = [
  {
    name: 'Distributed Quota-Metering Engine',
    url: 'https://github.com/Arihant416/quota-meter',
    flagship: true,
    problem: 'Usage limits drift when concurrent requests retry, batch, or fail midway.',
    solution: 'A per-organization, per-feature quota service where one Redis Lua script validates, deduplicates, deducts, and records denials atomically, with all-or-nothing batches, idempotent refunds, and cron-free monthly resets.',
    tested: 'Load-tested 1,000 requests across 50 concurrent workers and 3 service instances with zero over-serving.',
    // The decision path one Redis Lua script runs atomically. Wording decided by Arihant (2026-11-20).
    flow: {
      title: 'One atomic Redis Lua script',
      replay: 'Replay → return saved decision ✓',
      load: 'New request: load limit and usage',
      branches: ['Allow: deduct', 'Deny: usage unchanged'],
      save: 'Save the decision',
    },
    metrics: [
      { value: '1,000', label: 'requests' },
      { value: '50', label: 'concurrent workers' },
      { value: '0', label: 'over-served' },
      { value: '1×', label: 'charge on same-key retries' },
    ],
  },
];
