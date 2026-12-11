import { workExperience } from '../data/experience';
import SystemMap from './SystemMap';
import { keepRanges } from './text';
import { pieceId } from './pieces';

// The platform: the map as the page's index (a plate, full width), then the other shared
// pieces under TotalKYC as a list, each result inline at reading size. The role flagged
// `systemCards` supplies them (the timeline then doesn't repeat them); the item placed in the
// opening (routing) is told there and not repeated here.
const cardRole = workExperience.flatMap((employer) => employer.roles).find((role) => role.systemCards);
const rows = (cardRole?.built || []).filter((item) => item.placement !== 'hero');

// Names that are package names are set as code; the others are plain words.
const CODE_NAMES = new Set(['shared-utilities']);
const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function Piece({ item }) {
  const { stat } = item;
  return (
    <li id={pieceId(item.name)} className="piece">
      <div className="piece-name">
        <h3>{CODE_NAMES.has(item.name) ? <code>{item.name}</code> : sentence(item.name)}</h3>
        {item.verb && <p>{sentence(item.verb)}</p>}
      </div>
      <div className="piece-body">
        {stat && (
          <p className="piece-result">
            <strong>{keepRanges(stat.value)}</strong> {keepRanges(stat.label)}
            {stat.sub && <>; {keepRanges(stat.sub)}</>}.
          </p>
        )}
        <p className="piece-text">{keepRanges(item.text)}</p>
      </div>
    </li>
  );
}

export default function Systems() {
  if (!cardRole) return null;

  return (
    <div className="section platform">
      <div className="page-shell grid12">
        <header className="ink sec-head">
          <h2 className="sec-title">The platform</h2>
          <p className="sec-dek">The shared pieces under TotalKYC, and what each one changed.</p>
        </header>

        <div className="platform-map">
          <SystemMap />
        </div>

        <ol className="ink pieces">
          {rows.map((item) => <Piece key={item.name} item={item} />)}
        </ol>
      </div>
    </div>
  );
}
