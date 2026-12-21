import { tools } from '../data/skills';
import SectionHead from '../site/SectionHead';

// One line of tools (brief v3, Dec 19), the same names as README.md and the text page, each in
// its own mono tag.
export default function Skills() {
  return (
    <div className="shell">
      <SectionHead n="03" label="Stack" title="What I work with" />
      <ul className="stack reveal" aria-label="Tools">
        {tools.map((t) => <li key={t.name}>{t.name}</li>)}
      </ul>
    </div>
  );
}
