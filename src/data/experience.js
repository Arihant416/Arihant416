// Every number here must trace to the facts register (Portfolio and résumé rework plan, 19 Dec 2026).
// **text** marks a key figure; the Experience component renders it bold.
// Shape: employer { company, date, roles[] } → role { title, date, location,
// promotedFrom?, aliases?, org?, summary, built?, outcomes?, metrics? }; a built item with a
// `point` also carries a `detail` (shown under its "How" disclosure).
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
        location: 'Remote',
        promotedFrom: 'Software Engineer I (Oct 2022 – Apr 2024)',
        // Old anchors from removed items still land on this role (#platform was the retired
        // Selected work section, #health-aware-routing the old egress story).
        aliases: ['deployment-pipeline', 'session-library', 'role-software-engineer-i', 'platform', 'health-aware-routing'],
        summary: 'I build and operate identity and utility APIs for financial institutions, balancing reliability, latency and the cost of each verification.',
        built: [
          {
            name: 'faster identity checks',
            how: 'How I reduced latency',
            point: 'Introduced a dedicated worker and queue limits for a flagship API, reducing average latency from **2.2s to 1.45s**.',
            detail: "A rate limit wasn't enough. When a login stalled, the worker still looked healthy while its queue kept growing. I started checking queue depth before sending work, rejected stale tasks, and checked when the worker last finished a request before restarting it.",
          },
          {
            name: 'shared egress framework',
            how: 'How we handled failing routes',
            point: 'Co-designed an egress framework adopted by **120+ APIs**. Over a month, first-attempt success on 30+ measured APIs rose from 60–70% to **90–95%**.',
            detail: 'When a route kept failing, we took it out of rotation and sent limited checks to bring it back once it recovered. I owned the source manager, which tracks success, latency and timeouts per source. On a high-revenue identity API, I moved 60% of traffic in-house for six months, then switched to a cost-based order when source economics changed.',
          },
          {
            name: 'migration in stages',
            how: 'How we rolled out the migration',
            point: 'Led the migration of **240+ APIs** to Python 3.12 container images in one quarter, stack by stack, with no production rollback.',
            detail: 'We tested each stack in development, beta and UAT, compared responses, and released during announced windows. I owned delivery and coordinated with Platform and DevOps. We accepted slower builds and some longer cold starts in exchange for consistent packaging.',
          },
          {
            name: 'shared-utilities',
            how: 'How I cached configuration',
            point: 'Helped build shared Python libraries used across **200+ APIs**, bringing configuration, request handling and alerts into one place.',
            detail: 'We moved routing configuration into the database so changes could go live without redeploying each API. After a long database outage, I added a three-tier cache in front of it: a local copy in each function, a timestamped Redis entry, then the database.',
          },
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
        location: 'Onsite',
        promotedFrom: 'Intern (Mar – Aug 2021)',
        org: 'InTimeTec · client RedBuilt (US) · Onsite',
        summary: "Led frontend delivery for a manufacturing application, coordinating API contracts with the .NET team and demonstrating releases to the client.",
        outcomes: ['Delivered three Angular modules in under two months, then led six more as the team grew to four.', 'Adoption expanded from a handful of on-site users to **about 70 users**.'],
      },
    ],
  },
];

export const projects = [
  {
    name: 'Distributed Quota-Metering Engine',
    url: 'https://github.com/Arihant416/quota-meter',
    flagship: true,
    problem: "What happens when two servers try to spend the last unit of a customer's quota?",
    solution: 'A per-organization, per-feature quota service where one Redis Lua script validates, deduplicates, deducts, and records denials atomically, with all-or-nothing batches, idempotent refunds, and cron-free monthly resets.',
    tested: 'In a recorded test across 3 instances, 50 workers sent 1,000 one-unit requests against a 500-unit limit: exactly 500 granted and 500 denied.',
    // The decision path one Redis Lua script runs atomically. Wording decided by Arihant (2026-11-20).
    flow: {
      title: 'One atomic Redis Lua script',
      replay: 'Replay → return saved decision ✓',
      load: 'New request: load limit and usage',
      branches: ['Allow: deduct', 'Deny: usage unchanged'],
      save: 'Save the decision',
    },
    metrics: [{ value: '1,000', label: 'requests' }, { value: '500 / 500', label: 'granted / denied' }, { value: '0', label: 'over-served' }, { value: '1×', label: 'charge on same-key retries' }],
  },
];
