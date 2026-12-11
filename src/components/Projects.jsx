import { FiArrowUpRight } from 'react-icons/fi';
import { projects } from '../data/experience';
import QuotaDemo from './QuotaDemo';

// Bold the figures inside the tested sentence (they used to be repeated as a stat bar).
const figures = (text) => text.split(/(\d[\d,]*|zero)/).map((part, index) => (
  index % 2 === 1 ? <strong key={index}>{part}</strong> : part
));

// The quota-meter as a lab: the story on the left, the working demo as the one raised
// console on the right. The h2 is the project's name; no stat bar.
export default function Projects() {
  const flagship = projects.find((project) => project.flagship);
  const others = projects.filter((project) => !project.flagship);
  if (!flagship) return null;

  return (
    <div className="chapter chapter--lab">
      <div className="page-shell">
        <article className="lab">
          <div className="lab-story">
            <h2 className="chapter-title">{flagship.name}</h2>
            <p className="lab-context">Side project, open source</p>
            <p className="lab-lede">{flagship.problem}</p>
            <p className="lab-text">{flagship.solution}</p>
            <p className="lab-text">
              {figures(flagship.tested)} Same-key retries consume quota once.
            </p>
            <a href={flagship.url} target="_blank" rel="noopener noreferrer" className="btn lab-github">
              View on GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </div>

          <div className="lab-console">
            {flagship.flow && <QuotaDemo flow={flagship.flow} />}
          </div>
        </article>

        {others.map((project) => (
          <a key={project.name} className="project-also" href={project.url} target="_blank" rel="noopener noreferrer">
            <span>Also: <span className="project-also-name">{project.name}</span>. {project.solution}</span>
            <FiArrowUpRight aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  );
}
