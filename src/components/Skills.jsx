import { tools } from '../data/skills';

// Skills as a plain three-row list, set at reading size: no logo tiles, no size hierarchy.
// Under the ink every colour on the page inverts, so brand colours would turn into their
// opposites; text reads the same in the water and out of it. Same tools, same data, in the
// data file's order. `primary` marks the tools used in the production work on this page.
const groups = [
  { label: 'In the work above', items: tools.filter((tool) => tool.primary) },
  { label: 'Also', items: tools.filter((tool) => !tool.primary && !tool.concept) },
  { label: 'Practices', items: tools.filter((tool) => tool.concept) },
];

export default function Skills() {
  return (
    <div className="section section--tools">
      <div className="page-shell">
        <header className="section-head">
          <h2 className="section-title">Skills</h2>
        </header>

        <dl className="tool-list">
          {groups.map(({ label, items }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{items.map(({ name }) => name).join(', ')}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
