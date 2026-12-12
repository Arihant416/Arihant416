import { pieceId, roleId } from './pieces.js';

// Skills as evidence: the production tools (skills.js `primary`) grouped under the part of the
// platform they served, each group linking up to where the page tells that story. Group
// names restate the page: map nodes ("Production APIs", "session locks"), the workers in the
// Software Engineer I outcomes, the deployment pipeline row. tools/checks/content.mjs asserts
// that every primary tool sits in exactly one group and every group's target exists.
export const SKILL_GROUPS = [
  { label: 'Production APIs', tools: ['Python', 'Docker'], href: `#${roleId('Software Engineer I')}`, where: 'In the Software Engineer I role' },
  { label: 'Session locks', tools: ['Redis', 'AWS Lambda'], href: `#${pieceId('session library')}`, where: 'In the session library' },
  { label: 'Long-running workers', tools: ['Celery', 'ECS / Fargate'], href: `#${roleId('Software Engineer I')}`, where: 'In the Software Engineer I role' },
  { label: 'Deployment', tools: ['GitLab CI/CD'], href: `#${pieceId('deployment pipeline')}`, where: 'In the deployment pipeline' },
];
