import { FiArrowUpRight } from 'react-icons/fi';
import { projects } from '../data/experience';
import QuotaDemo from './QuotaDemo';
import SectionHead from '../site/SectionHead';
import Figures from '../site/Figures';

// The quota-meter: the story and its recorded test as a strip of figures on the left, the live
// console on the right from 1100 px (under the story below that).
const retryLine = 'Retry with the same key. The decision stays the same, and no extra quota is consumed.';

export default function Projects() {
  const flagship = projects.find((project) => project.flagship);
  const others = projects.filter((project) => !project.flagship);
  if (!flagship) return null;

  return (
    <div className="shell">
      <SectionHead n="02" label="Projects" title="A side project, built in the open." />

      <div className="lab reveal">
        <div className="lab-story">
          <p className="meta"><code>quota-meter</code> · Open source</p>
          <h3 className="lab-title">{flagship.name}</h3>
          <p className="prose">{flagship.problem} {flagship.solution}</p>
          <p className="prose">{flagship.tested} {retryLine}</p>
          {flagship.metrics && <Figures items={flagship.metrics} label="Recorded test" />}
          <p className="lab-link">
            <a href={flagship.url} target="_blank" rel="noopener noreferrer" className="mono-link">
              View quota-meter on GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </p>
          {others.map((project) => (
            <p key={project.name} className="prose project-also">
              Also:{' '}
              <a href={project.url} target="_blank" rel="noopener noreferrer" className="mono-link">
                {project.name}
                <FiArrowUpRight aria-hidden="true" />
              </a>{' '}
              <span>{project.solution}</span>
            </p>
          ))}
        </div>

        <div className="plate lab-console">
          {flagship.flow && <QuotaDemo flow={flagship.flow} />}
        </div>
      </div>
    </div>
  );
}
