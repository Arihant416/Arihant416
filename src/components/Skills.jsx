import { FiArrowUp } from 'react-icons/fi';
import { tools } from '../data/skills';
import { SKILL_GROUPS } from './skillGroups';

// The tools behind the production work, grouped by the part of the platform they served
// (skillGroups.js), each with what it did there (the approved `use` phrases in skills.js) and a
// link up to its story. Then the rest, then practices.
const byName = new Map(tools.map((tool) => [tool.name, tool]));
const others = tools.filter((tool) => !tool.primary && !tool.concept);
const practices = tools.filter((tool) => tool.concept);

export default function Skills() {
  return (
    <div className="ink section">
      <div className="page-shell grid12">
        <header className="sec-head">
          <h2 className="sec-title">Skills</h2>
          <p className="sec-dek">The tools behind the work above, by the part of the platform they served.</p>
        </header>

        <div className="kit">
          {SKILL_GROUPS.map(({ label, tools: names, href, where }) => {
            const rows = names.map((name) => byName.get(name)).filter(Boolean);
            if (!rows.length) return null;
            return (
              <div key={label} className="kit-row">
                <h3 className="kit-label">{label}</h3>
                <ul className="kit-tools">
                  {rows.map(({ name, use }) => (
                    <li key={name}><b>{name}</b>{use && <span>{use}</span>}</li>
                  ))}
                </ul>
                <a className="kit-where ink-link" href={href}>
                  {where}
                  <FiArrowUp aria-hidden="true" />
                </a>
              </div>
            );
          })}

          <div className="kit-row kit-row--plain">
            <h3 className="kit-label">Also</h3>
            <p className="kit-list">{others.map(({ name }) => name).join(', ')}</p>
          </div>
          <div className="kit-row kit-row--plain">
            <h3 className="kit-label">Practices</h3>
            <p className="kit-list">{practices.map(({ name }) => name).join(', ')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
