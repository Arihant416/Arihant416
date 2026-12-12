import { FiChevronDown } from 'react-icons/fi';
import { workExperience } from '../data/experience';
import EgressStory from './EgressStory';
import SystemMap from './SystemMap';
import { keepRanges } from './text';
import { pieceId } from './pieces';

// Selected work: the shared pieces under TotalKYC, one row each and kept lean: the name, one
// line in plain words (`line` in experience.js) and, where it has one, the figure it moved. Not resume
// bullets: the how is for the interview. The lead (the shared egress framework) is told here and
// only here, as its plate (the sketch and the measured rows), full width above the other three.
// A plate never sits inside an .ink block (pour.css), so it is a sibling of the list. The map
// sits behind its own disclosure,
// which opens itself when a link points into it (src/lib/reveal.js). Ids are stable.
const roles = workExperience.flatMap((employer) => employer.roles);
const cardRole = roles.find((role) => role.systemCards);
const built = cardRole?.built || [];
const piece = (name) => built.find((item) => item.name === name);

const CODE_NAMES = new Set(['shared-utilities']);
const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// After the lead: sessions, multi-region, then the config library underneath them all.
const lead = built.find((item) => item.placement === 'hero');

const rows = [
  piece('session library'),
  piece('deployment pipeline'),
  piece('shared-utilities'),
].filter(Boolean).map((item) => {
  // A row's figure: the number it moved, or (multi-region, which has no number) its proof line.
  const figure = item.figure ?? item.stat ?? item.proof;
  return {
    id: pieceId(item.name),
    title: item.title ?? sentence(item.name),
    pkg: CODE_NAMES.has(item.name) ? item.name : null,
    line: item.line,
    value: figure?.value,
    label: figure?.label,
  };
});

function Row({ row }) {
  return (
    <li id={row.id} className="work">
      <h3 className="work-title">
        {row.title}
        {row.pkg && <code className="work-pkg">{row.pkg}</code>}
      </h3>
      <p className="work-line">{row.line}</p>
      {row.value && (
        <p className="work-figure">
          <strong>{keepRanges(row.value)}</strong> {keepRanges(row.label)}
        </p>
      )}
    </li>
  );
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

        {lead && <EgressStory item={lead} className="work-lead" />}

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
