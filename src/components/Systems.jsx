import { FiArrowUp, FiChevronDown } from 'react-icons/fi';
import { workExperience } from '../data/experience';
import SystemMap from './SystemMap';
import { keepRanges } from './text';
import { pieceId } from './pieces';

// Selected work: the shared pieces under TotalKYC, one row each and kept lean: the name, one
// line in plain words (`line` in experience.js) and, where it has one, the figure it moved. Not resume
// bullets: the how is for the interview. The lead (the shared egress framework) is told in
// the opening, so its row points up to the sketch. The map sits behind its own disclosure,
// which opens itself when a link points into it (src/lib/reveal.js). Ids are stable.
const roles = workExperience.flatMap((employer) => employer.roles);
const cardRole = roles.find((role) => role.systemCards);
const built = cardRole?.built || [];
const piece = (name) => built.find((item) => item.name === name);

const CODE_NAMES = new Set(['shared-utilities']);
const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The order the opening's lede names them: egress, sessions, multi-region; then the package
// underneath them all.
const rows = [
  piece('shared egress framework'),
  piece('session library'),
  piece('deployment pipeline'),
  piece('shared-utilities'),
].filter(Boolean).map((item) => {
  const figure = item.figure ?? item.stat;
  return {
    id: pieceId(item.name),
    lead: item.placement === 'hero',
    title: item.name === 'deployment pipeline'
      ? 'Multi-region deployments'
      : CODE_NAMES.has(item.name) ? <code>{item.name}</code> : sentence(item.name),
    line: item.line,
    value: figure?.value,
    label: figure?.label,
  };
});

function Row({ row }) {
  const body = (
    <>
      <h3 className="work-title">{row.title}</h3>
      <p className="work-line">{row.line}</p>
      {row.value && (
        <p className="work-figure">
          <strong>{keepRanges(row.value)}</strong> {keepRanges(row.label)}
        </p>
      )}
    </>
  );
  if (row.lead) {
    return (
      <li className="work work--lead">
        {body}
        <a className="work-up" href={`#${row.id}`}>
          See it run
          <FiArrowUp aria-hidden="true" />
        </a>
      </li>
    );
  }
  return <li id={row.id} className="work">{body}</li>;
}

export default function Systems() {
  if (!cardRole) return null;

  return (
    <div className="section platform">
      <div className="page-shell grid12">
        <header className="ink sec-head">
          <h2 className="sec-title">Selected work</h2>
          <p className="sec-dek">What I build at Perfios, and what each piece changed.</p>
        </header>

        <ol className="ink works">
          {rows.map((row) => <Row key={row.id} row={row} />)}
        </ol>

        <details id="platform-map" className="map-fold">
          <summary className="ink map-fold-summary">
            <span className="map-fold-head">
              See how the pieces connect
              <FiChevronDown aria-hidden="true" />
            </span>
          </summary>
          <div className="platform-map">
            <SystemMap />
          </div>
        </details>
      </div>
    </div>
  );
}
