import { workExperience } from '../data/experience';
import { keepRanges } from './text';
import { pieceId } from './pieces';
import RoutingStory from './RoutingStory';

// The shared systems under TotalKYC come from the role flagged `systemCards` in
// experience.js (the timeline then does not repeat them). Routing leads as a full case
// study; the others follow as a list, results inline at reading size.
const cardRole = workExperience.flatMap((employer) => employer.roles).find((role) => role.systemCards);

// Names that are package names are set as code; the others are plain words.
const CODE_NAMES = new Set(['shared-utilities']);

function Piece({ item }) {
  const { stat } = item;
  return (
    <li id={pieceId(item.name)} className="piece">
      <div className="piece-name">
        <h3 className={CODE_NAMES.has(item.name) ? 'is-code' : undefined}>{item.name}</h3>
        {item.verb && <p>{item.verb.charAt(0).toUpperCase() + item.verb.slice(1)}</p>}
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
  const [lead, ...rest] = cardRole.built;

  return (
    <div className="chapter chapter--platform">
      <div className="page-shell">
        <RoutingStory item={lead} />

        <section className="pieces" aria-labelledby="pieces-title">
          <h2 id="pieces-title" className="chapter-title">The other shared pieces under TotalKYC.</h2>
          <ol className="piece-list">
            {rest.map((item) => <Piece key={item.name} item={item} />)}
          </ol>
        </section>
      </div>
    </div>
  );
}
