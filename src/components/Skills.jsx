import { FiArrowUp } from 'react-icons/fi';
import { tools } from '../data/skills';
import { SKILL_GROUPS } from './skillGroups';

// Four rows, by the part of the platform the tools serve (skillGroups.js). The tools used in the
// production work on this page (skills.js `primary`) are set in bold and lead their row; each
// row links up to the story where they did their job.
const byName = new Map(tools.map((tool) => [tool.name, tool]));

export default function Skills() {
  return (
    <div className="ink section">
      <div className="page-shell grid12">
        <header className="sec-head">
          <h2 className="sec-title">Skills</h2>
          <p className="sec-dek">What I build with, by the part of the platform it serves. Bold ones run the work above.</p>
        </header>

        <div className="kit">
          {SKILL_GROUPS.map(({ label, tools: names, href, where }) => {
            const rows = names.map((name) => byName.get(name)).filter(Boolean);
            const ordered = [...rows.filter((t) => t.primary), ...rows.filter((t) => !t.primary)];
            return (
              <div key={label} className="kit-row">
                <h3 className="kit-label">{label}</h3>
                <ul className="kit-tools">
                  {ordered.map(({ name, primary, use }) => (
                    <li key={name} className={primary ? 'is-primary' : undefined} title={use}>{name}</li>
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
