import { tools } from '../data/skills';

// Skills as text, not a cloud of logo tiles: the tools behind the production work, each with
// what it did there, then the rest, then practices. Same data, in the data file's order.
const primary = tools.filter((tool) => tool.primary);
const others = tools.filter((tool) => !tool.primary && !tool.concept);
const practices = tools.filter((tool) => tool.concept);

export default function Skills() {
  return (
    <div className="section section--tools">
      <div className="page-shell">
        <header className="section-head">
          <h2 className="section-title">Skills</h2>
        </header>

        <dl className="tool-list">
          <div>
            <dt>In the work above</dt>
            <dd>
              <ul className="tool-uses">
                {primary.map(({ name, use }) => (
                  <li key={name}><b>{name}</b>{use && <span>{use}</span>}</li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt>Also</dt>
            <dd>{others.map(({ name }) => name).join(', ')}</dd>
          </div>
          <div>
            <dt>Practices</dt>
            <dd>{practices.map(({ name }) => name).join(', ')}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
