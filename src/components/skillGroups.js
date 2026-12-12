import { pieceId, roleId } from './pieces.js';

// Skills in four rows, by the part of the platform the tools serve. All 26 tools in skills.js
// sit in exactly one row (the production ones, `primary`, set in bold), and each row links up to
// where the page tells that story. tools/checks/content.mjs asserts both.
export const SKILL_GROUPS = [
  {
    label: 'APIs and services',
    tools: ['Python', 'FastAPI', 'Docker', 'Pytest', 'Node.js', 'JavaScript', 'C++', 'REST APIs', 'Microservices'],
    href: `#${roleId('Software Engineer I')}`,
    where: '260 APIs moved to Python 3.12',
  },
  {
    label: 'State and data',
    tools: ['Redis', 'MongoDB', 'MySQL', 'SQL', 'S3'],
    href: `#${pieceId('session library')}`,
    where: 'The session library',
  },
  {
    label: 'Workers and events',
    tools: ['AWS Lambda', 'Celery', 'ECS / Fargate', 'RabbitMQ', 'Amazon SQS', 'Event-driven architecture'],
    href: `#${roleId('Software Engineer I')}`,
    where: '3× throughput on Fargate workers',
  },
  {
    label: 'Delivery and operations',
    tools: ['GitLab CI/CD', 'CloudFormation', 'AWS CloudWatch', 'Prometheus', 'Grafana', 'Security'],
    href: `#${pieceId('deployment pipeline')}`,
    where: 'Multi-region deployments',
  },
];
