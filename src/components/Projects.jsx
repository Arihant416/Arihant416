import { FiArrowUpRight } from 'react-icons/fi';
import { projects } from '../data/experience';
import QuotaDemo from './QuotaDemo';

// The quota-meter: the repo in the margin, the story in the field, the live console
// mounted beside it as a plate (it keeps its real colours while the ink passes behind).
// Each figure lives in the sentence it proves, so there is no strip of numbers.
const retryLine = 'Same-key retries consume quota once.';

export default function Projects() {
  const flagship = projects.find((project) => project.flagship);
  const others = projects.filter((project) => !project.flagship);
  if (!flagship) return null;

  return (
    <div className="section">
      <div className="page-shell grid12 lab">
        <header className="ink sec-head tide-rule">
          <h2 className="sec-title">Projects</h2>
          <p className="sec-dek">Side projects, built in the open.</p>
        </header>

        <div className="ink lab-meta z-margin">
          <p><code>quota-meter</code></p>
          <p className="lab-meta-note">Open source</p>
        </div>

        <div className="ink lab-story z-field-n">
          <h3 className="lab-title">{flagship.name}</h3>
          <p className="lab-text">{flagship.problem} {flagship.solution}</p>
          <p className="lab-text">{flagship.tested} {retryLine}</p>
          <p className="lab-link">
            <a href={flagship.url} target="_blank" rel="noopener noreferrer" className="ink-link">
              View quota-meter on GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </p>
        </div>

        <div className="plate lab-console z-aside-w">
          {flagship.flow && <QuotaDemo flow={flagship.flow} />}
        </div>

        {others.map((project) => (
          <p key={project.name} className="ink project-also z-field-n">
            Also:{' '}
            <a href={project.url} target="_blank" rel="noopener noreferrer" className="ink-link">
              {project.name}
              <FiArrowUpRight aria-hidden="true" />
            </a>
            <span>{project.solution}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
