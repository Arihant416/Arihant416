import { FiArrowUp, FiChevronDown } from 'react-icons/fi';
import { workExperience } from '../data/experience';
import SystemMap from './SystemMap';
import { keepRanges } from './text';
import { pieceId } from './pieces';

// Selected work: the shared pieces under TotalKYC, one row each. The lead (the shared egress
// framework) is told in the opening, so its row here is a pointer up to it. The others are
// native disclosures: the closed row already says what the piece is and what it changed, and
// opening it gives the how. The map (how the pieces connect) sits behind its own disclosure.
// Every id is stable, and a link into a closed row opens it (src/lib/reveal.js).
const roles = workExperience.flatMap((employer) => employer.roles);
const cardRole = roles.find((role) => role.systemCards);
const built = cardRole?.built || [];
const lead = built.find((item) => item.placement === 'hero');
const piece = (name) => built.find((item) => item.name === name);

// The failover result lives with the deployment pipeline: one multi-region story.
const failover = (cardRole?.outcomes || []).find((o) => typeof o === 'object' && o.placement === 'map');
const failoverHow = failover?.caption?.split('In failover tests')[0].trim();
const failoverResult = failover?.caption?.includes('In failover tests')
  ? `In failover tests${failover.caption.split('In failover tests')[1]}`.replace(/\.$/, '')
  : null;

// The figure a reader scans for, in bold, as the other rows' results have it.
const boldFirst = (text, part) => {
  const at = text.indexOf(part);
  if (at < 0) return keepRanges(text);
  return <>{text.slice(0, at)}<strong>{part}</strong>{keepRanges(text.slice(at + part.length))}</>;
};

const CODE_NAMES = new Set(['shared-utilities']);
const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const nameOf = (item) => (CODE_NAMES.has(item.name) ? <code>{item.name}</code> : sentence(item.name));

const result = (stat) => stat && (
  <>
    <strong>{keepRanges(stat.value)}</strong> {keepRanges(stat.label)}
    {stat.sub && <>; {keepRanges(stat.sub)}</>}
  </>
);

// The rows, in the order the opening's lede names them: sessions, then multi-region deployments,
// then the shared package underneath both.
const sessions = piece('session library');
const pipeline = piece('deployment pipeline');
const shared = piece('shared-utilities');
const rows = [
  sessions && {
    id: pieceId(sessions.name),
    name: nameOf(sessions),
    verb: sessions.verb,
    result: result(sessions.stat),
    body: [sessions.text],
  },
  pipeline && {
    id: pieceId(pipeline.name),
    name: 'Multi-region deployments',
    verb: pipeline.verb,
    result: failoverResult ? boldFirst(failoverResult, 'under 30 minutes') : null,
    body: [failoverHow, pipeline.text].filter(Boolean),
  },
  shared && {
    id: pieceId(shared.name),
    name: nameOf(shared),
    verb: shared.verb,
    result: result(shared.stat),
    body: [shared.text],
  },
].filter(Boolean);

function Row({ row }) {
  return (
    <li className="work">
      <details id={row.id} className="work-fold">
        <summary className="work-summary">
          <span className="work-head">
            <span className="work-name">
              <span className="work-title">{row.name}</span>
              {row.verb && <span className="work-verb">{sentence(row.verb)}</span>}
            </span>
            {row.result && <span className="work-result">{row.result}.</span>}
            <span className="work-toggle" aria-hidden="true"><FiChevronDown /></span>
          </span>
        </summary>
        <div className="work-body">
          {row.body.map((text) => <p key={text}>{keepRanges(text)}</p>)}
        </div>
      </details>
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
          <p className="sec-dek">The shared systems I built under TotalKYC, and what each one changed.</p>
        </header>

        <ol className="ink works">
          {lead && (
            <li className="work work--lead">
              <a className="work-head work-link" href={`#${pieceId(lead.name)}`}>
                <span className="work-name">
                  <span className="work-title">{nameOf(lead)}</span>
                  {lead.verb && <span className="work-verb">{sentence(lead.verb)}</span>}
                </span>
                {lead.stat && <span className="work-result">{result(lead.stat)}.</span>}
                <span className="work-toggle work-toggle--up"><span>See it run</span><FiArrowUp aria-hidden="true" /></span>
              </a>
            </li>
          )}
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
