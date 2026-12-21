import { FiArrowUpRight } from 'react-icons/fi';
import { projects } from '../data/experience';
import QuotaDemo from './QuotaDemo';
import SectionHead from '../site/SectionHead';

// The quota-meter: its story in one card, the live console in the next. The words are the same,
// in the same order, as before the redesign.
const retryLine = 'Retry with the same key. The decision stays the same, and no extra quota is consumed.';

export default function Projects() {
  const flagship = projects.find((project) => project.flagship);
  const others = projects.filter((project) => !project.flagship);
  if (!flagship) return null;

  return (
    <div className="shell">
      <div className="sec">
        <SectionHead title="Projects">A side project, built in the open.</SectionHead>

        <div className="lab">
          <div className="card lab-story depth reveal">
            <p className="lab-meta"><code className="tag">quota-meter</code> <span className="meta">Open source</span></p>
            <h3 className="lab-title">{flagship.name}</h3>
            <p className="prose">{flagship.problem} {flagship.solution}</p>
            <p className="prose">{flagship.tested} {retryLine}</p>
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

          <div className="card plate lab-console depth reveal">
            {flagship.flow && <QuotaDemo flow={flagship.flow} />}
          </div>
        </div>
      </div>
    </div>
  );
}
