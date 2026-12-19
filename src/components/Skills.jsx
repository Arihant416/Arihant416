import { tools } from '../data/skills';

// One line of tools (brief v3, Dec 19), the same line as README.md and the text page.
export default function Skills() {
  return (
    <div className="ink section">
      <div className="page-shell grid12">
        <header className="sec-head">
          <h2 className="sec-title">What I work with</h2>
          <p className="sec-dek">{tools.map((t) => t.name).join(' · ')}</p>
        </header>
      </div>
    </div>
  );
}
