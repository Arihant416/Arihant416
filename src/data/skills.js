// Skills (brief v3, Dec 19): the eight tools the work on this page uses, in the same words as
// README.md (tools/checks/content.mjs compares them). `more`: what he uses inside a tool, in small
// print (the AWS list is Arihant's, Dec 28; ECS and Fargate are from his resume). Check the facts
// register before adding anything.
export const tools = [
  { name: 'Python' },
  { name: 'AWS', more: ['S3', 'EC2', 'Lambda', 'SSM', 'ECR', 'ECS', 'Fargate', 'CloudWatch', 'CloudFormation', 'Step Functions'] },
  { name: 'Redis' }, { name: 'MongoDB' }, { name: 'Docker' }, { name: 'Celery' }, { name: 'FastAPI' }, { name: 'GitLab CI/CD' },
];

// All of it on one line, for the text page and the README.
export const toolsLine = tools.map(({ name, more }) => (more ? `${name} (${more.join(', ')})` : name)).join(' · ');
