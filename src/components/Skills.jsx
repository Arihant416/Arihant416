import { tools } from '../data/skills';

// Skills as text, not a cloud of logo tiles: the tools behind the production work, each with
// what it did there, then the rest, then practices. Same data, in the data file's order.
const primary = tools.filter((tool) => tool.primary);
const others = tools.filter((tool) => !tool.primary && !tool.concept);
const practices = tools.filter((tool) => tool.concept);

export default function Skills() {
  return (
    <div className="ink section">
      <div className="page-shell grid12">
        <header className="sec-head tide-rule">
          <h2 className="sec-title">Skills</h2>
          <p className="sec-dek">The tools behind the work above, then the rest.</p>
        </header>

        <dl className="kit z-all">
          <div className="kit-row">
            <dt className="z-margin">In the work above</dt>
            <dd className="z-body">
              <ul className="kit-uses">
                {primary.map(({ name, use }) => (
                  <li key={name}><b>{name}</b>{use && <span>{use}</span>}</li>
                ))}
              </ul>
            </dd>
          </div>
          <div className="kit-row">
            <dt className="z-margin">Also</dt>
            <dd className="z-body">{others.map(({ name }) => name).join(', ')}</dd>
          </div>
          <div className="kit-row">
            <dt className="z-margin">Practices</dt>
            <dd className="z-body">{practices.map(({ name }) => name).join(', ')}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
