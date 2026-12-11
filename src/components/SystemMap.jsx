import { FiArrowDown } from 'react-icons/fi';
import { workExperience } from '../data/experience';
import { keepRanges } from './text';
import { pieceId } from './pieces';

const roles = workExperience.flatMap((employer) => employer.roles);

// DR lives in experience.js as the outcome with placement 'map'; this is its only render.
const dr = roles
  .flatMap((role) => role.outcomes || [])
  .find((outcome) => typeof outcome === 'object' && outcome.placement === 'map');

// The failover story sits in the passive region it fails over to. Its tested result (the
// sentence from "In failover tests") is set in the text ink; the badge that repeated it is gone.
const failover = dr?.caption
  ? (() => {
    const at = dr.caption.indexOf('In failover tests');
    return at > 0
      ? { how: dr.caption.slice(0, at).trim(), result: keepRanges(dr.caption.slice(at)) }
      : { how: keepRanges(dr.caption), result: null };
  })()
  : null;

const built = roles.find((role) => role.systemCards)?.built || [];
const piece = (name) => built.find((item) => item.name === name);
const routing = piece('health-aware routing');
const sessions = piece('session library');
const shared = piece('shared-utilities');

// routing.range ([60, 70] -> [90, 95]) -> "60–70% → 90–95% first-attempt success".
// Unbreakable pieces: each range, the arrow with the new range, and "first‑attempt" (U+2011,
// a non-breaking hyphen). A narrow node wraps before the arrow, never after it or mid-word.
const pct = (r) => (Array.isArray(r) && r.length === 2 ? `${r[0]}–${r[1]}%` : null);
const before = pct(routing?.range?.before);
const after = pct(routing?.range?.after);
const routingNote = before && after
  ? (
    <>
      <span className="nowrap">{keepRanges(before)}</span>{' '}
      <span className="nowrap">→ {keepRanges(after)}</span>{' '}
      first{'\u2011'}attempt success
    </>
  )
  : null;
const sessionNote = sessions ? `${sessions.stat.value} ${sessions.stat.label}` : null;

// A node that carries a result links to the story that explains it.
function Node({ name, sub, note, href, core }) {
  const body = (
    <>
      <b>{name}</b>
      {sub && (
        <span className="map-sub">
          {sub}
          {href && !note && <FiArrowDown aria-hidden="true" />}
        </span>
      )}
      {note && (
        <span className="map-note">
          {note}
          <FiArrowDown aria-hidden="true" />
        </span>
      )}
    </>
  );
  const className = `map-node ${core ? 'map-node--core' : ''} ${href ? 'map-node--link' : ''}`;
  return href ? <a className={className} href={href}>{body}</a> : <div className={className}>{body}</div>;
}

// The platform at a glance (a neutral title: it is the index, not only the failover story):
// the request path in the active region, the passive region it fails over to (with the
// failover story), and what changed at each node. Horizontal across
// the page from 880 px, vertical on phones. Static: nothing loops while you read beside it.
export default function SystemMap() {
  return (
    <figure className="map">
      <figcaption className="map-title">TotalKYC: Mumbai active, Hyderabad passive</figcaption>

      <div className="map-body">
        <div className="map-region map-region--active">
          <p className="map-region-tag"><i className="dot dot--ok" aria-hidden="true" />Mumbai, active</p>
          <ol className="map-flow">
            <li><Node name="Clients" /></li>
            <li><Node name="API gateway" /></li>
            <li>
              <Node
                core
                name="Production APIs"
                sub={shared ? 'built on shared-utilities' : null}
                href={shared ? `#${pieceId(shared.name)}` : null}
              />
            </li>
            <li className="map-fork">
              <Node name="Routing layer" sub="health-aware" note={routingNote} href={routing ? `#${pieceId(routing.name)}` : null} />
              <Node name="Redis" sub="session locks" note={sessionNote} href={sessions ? `#${pieceId(sessions.name)}` : null} />
            </li>
          </ol>
        </div>

        <div className="map-region map-region--passive">
          <p className="map-region-tag"><i className="dot dot--idle" aria-hidden="true" />Hyderabad, passive</p>
          {failover && (
            <p className="map-caption">
              {failover.how}
              {failover.result && <> <strong>{failover.result}</strong></>}
            </p>
          )}
        </div>
      </div>
    </figure>
  );
}
