import { tools } from '../data/skills';
import SectionHead from '../site/SectionHead';

// One line of tools (brief v3, Dec 19), the same line as README.md and the text page, set in a
// recessed strip.
export default function Skills() {
  return (
    <div className="shell">
      <div className="sec">
        <SectionHead title="What I work with" />
        {/* Each name stays on one line; the line breaks only between names. */}
        <p className="tools reveal">
          {tools.map((t, i) => <span key={t.name}>{i > 0 && ' · '}<span className="nowrap">{t.name}</span></span>)}
        </p>
      </div>
    </div>
  );
}
