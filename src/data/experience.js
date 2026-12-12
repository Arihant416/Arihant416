// Every number here must trace to the metric register in CLAUDE.md.
// **text** marks a key figure; the Experience component renders it bold.
// Shape: employer { company, date, roles[] } → role { title, date, location,
// promotedFrom?, org?, summary, built?, outcomes?, metrics?, systemCards? }.
// `org` overrides the timeline's "company · location" line.
// Layout rules (Iteration 2 design): each fact appears once on the page.
// - systemCards: this role's `built` items render as the system cards, not in the timeline.
// - an outcome may be { placement: 'map', chip, caption }: SystemMap renders it, the timeline skips it.
// - stat.tone 'ok' marks a healthy figure (teal, always with its text label).
// - a built item with placement 'hero' leads the page (the opening's figure) and is not
//   repeated in the systems ledger.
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
        systemCards: true,
        built: [
          {
            // Public name per Arihant (Dec 12): "shared egress framework". The old anchor
            // (#health-aware-routing) still lands on it (EgressStory renders an alias).
            name: 'shared egress framework',
            verb: 'built',
            placement: 'hero',
            tone: 'coral',
            text: 'One egress layer, adopted by 120+ APIs. Health-checked cooldowns replaced random route selection.',
            // Selected work: one line each, in plain words (Arihant, Dec 12: "not like a resume").
            line: '120+ APIs stopped picking their route at random.',
            stat: { value: '90–95%', label: 'first-attempt success, up from 60–70%', tone: 'ok' },
            // The same two ranges as numbers, for the opening's measured rows.
            // tools/checks/content.mjs asserts they match the text above.
            range: { before: [60, 70], after: [90, 95] },
          },
          {
            name: 'shared-utilities',
            verb: 'designed and rolled out',
            tone: 'cobalt',
            text: 'One package for secrets access, schema validation and request config. Its 3-tier config cache took 40% of the load off the database, and it replaced 300–400 duplicated lines.',
            line: 'Config comes from a 3-tier cache now, so the database stops answering the same question.',
            figure: { value: '40%', label: 'less config load on the database' },
            stat: { value: '1 pipeline run', label: 'per stage for a fleet-wide change, down from stack-by-stack redeploys that could take weeks' },
          },
          {
            name: 'session library',
            verb: 'built',
            tone: 'teal',
            text: 'Redis-backed session state with distributed locks, so concurrent Lambda runs stop racing each other.',
            line: 'Lambda runs that raced for the same session now take turns.',
            stat: { value: '−35%', label: 'session failures', sub: '15K–30K requests a day recovered', tone: 'ok' },
          },
          {
            // Confirmed by Arihant 2026-11-21. No figure (no metric in the register), so
            // the row is story-only.
            name: 'deployment pipeline',
            verb: 'implemented',
            text: 'GitLab CI/CD replaced a dedicated EC2 deployment box: parallel, multi-stage pipelines that ship many functions across both regions, with SAST and vulnerability reports on every run.',
            // Shown in Selected work as "Multi-region deployments", with the failover result.
            // No figure here: the failover timings stay for the interview (Arihant, Dec 12).
            line: "Shipped to more than one region, because outages don't send calendar invites.",  // his pick, Dec 12
          },
        ],
        outcomes: [
          'Cut third-party vendor spend **55%** across 12 flagship APIs by rebuilding the routing and caching layer.',
          'Brought incidents from **12–13 a week to 2–3** with trend-based monitoring.',
          {
            // Rendered by Selected work (the multi-region row) and the map, not the timeline.
            placement: 'map',
            chip: 'critical services under 30 min in failover tests',
            caption: 'I made the application layer failover-ready: CI/CD pipelines, package versions and secrets switch regions with one environment change. In failover tests, critical services came up in under 30 minutes; the slowest runs took 40–45.',
          },
          'Cut triage SLA from **3 days to 3–4 hours** by mentoring junior and support engineers on triage; reviewed 70+ pull requests.',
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
  {
    name: 'GitDev Finder',
    url: 'https://gitdevfinder416.netlify.app/',
    problem: 'Finding developers by language and recent activity takes repetitive manual filtering.',
    solution: 'Built a searchable view that brings profile and repository signals into one place.',
  },
];
