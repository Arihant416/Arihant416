import { FiArrowUp } from 'react-icons/fi';
import { tools } from '../data/skills';
import { SKILL_GROUPS } from './skillGroups';

// Four rows, by the part of the platform the tools serve (skillGroups.js), all at one weight
// (Arihant, Dec 12: no bold). Each row links up to the story where the tools did their job.
const byName = new Map(tools.map((tool) => [tool.name, tool]));

export default function Skills() {
  return (
    <div className="ink section">
      <div className="page-shell grid12">
        <header className="sec-head">
          <h2 className="sec-title">Skills</h2>
          <p className="sec-dek">What I build with, by the part of the platform it serves.</p>
        </header>

        <div className="kit">
          {SKILL_GROUPS.map(({ label, tools: names, href, where }) => {
            const rows = names.map((name) => byName.get(name)).filter(Boolean);
            return (
              <div key={label} className="kit-row">
                <h3 className="kit-label">{label}</h3>
                <ul className="kit-tools">
                  {rows.map(({ name }) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
                <a className="kit-where ink-link" href={href}>
                  {where}
                  <FiArrowUp aria-hidden="true" />
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
