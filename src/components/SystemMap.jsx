import { FiArrowDown, FiArrowUp } from 'react-icons/fi';
import { workExperience } from '../data/experience';
import { keepRanges } from './text';
import { pieceId } from './pieces';

const roles = workExperience.flatMap((employer) => employer.roles);

// DR lives in experience.js as the outcome with placement 'map'; this is its only render.
const dr = roles
  .flatMap((role) => role.outcomes || [])
  .find((outcome) => typeof outcome === 'object' && outcome.placement === 'map');

// The failover story sits in the passive region it fails over to. Its tested result (the
// sentence from "In failover tests") is set in the text colour, the rest in the body tone.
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

// routing.range ([60, 70] -> [90, 95]) -> "60–70% → 90–95% first-attempt success". Unbreakable
// pieces: each range, the arrow with the new range, and "first‑attempt" (U+2011).
const pct = (r) => (Array.isArray(r) && r.length === 2 ? `${r[0]}–${r[1]}%` : null);
const before = pct(routing?.range?.before);
const after = pct(routing?.range?.after);
const routingNote = before && after
  ? (
    <>
      <span className="nowrap">{keepRanges(before)}</span>{' '}
      <span className="nowrap">→ {keepRanges(after)}</span>{' '}
      first‑attempt <span className="nowrap">success<FiArrowUp aria-hidden="true" /></span>
    </>
  )
  : null;
const sessionNote = sessions?.stat ? `${sessions.stat.value} ${sessions.stat.label}` : null;

// A node that carries a result links to the story that explains it. The routing story is
// above the map (in the opening), the others below it: the arrow says which way.
function Node({ name, sub, note, href, up, core }) {
  const Arrow = up ? FiArrowUp : FiArrowDown;
  const body = (
    <>
      <b>{name}</b>
      {sub && (
        <span className="map-sub">
          {sub}
          {href && !note && <Arrow aria-hidden="true" />}
        </span>
      )}
      {note && (
        <span className="map-note">
          {/* A note that carries its own arrow (the routing one keeps it on its last word). */}
          {note}
          {typeof note === 'string' && <Arrow aria-hidden="true" />}
        </span>
      )}
    </>
  );
  const className = `map-node ${core ? 'map-node--core' : ''} ${href ? 'map-node--link' : ''}`;
  return href ? <a className={className} href={href}>{body}</a> : <div className={className}>{body}</div>;
}

// The platform at a glance, and the page's index: the request path in the active region, the
// region it fails over to (with the failover story), and what changed at each part.
// Horizontal from 880 px, vertical on phones. A plate: still, solid, never inverted.
export default function SystemMap() {
  return (
    <figure className="plate map" aria-labelledby="map-title">
      <figcaption id="map-title" className="map-title">TotalKYC: Mumbai active, Hyderabad passive</figcaption>

      <div className="map-body">
        <div className="map-region map-region--active">
          <p className="map-region-tag"><i className="dot dot--on" aria-hidden="true" />Mumbai, active</p>
          <ol className="map-flow">
            <li><Node name="Clients" /></li>
            <li><Node name="API gateway" /></li>
            <li>
              <Node
                core
                name="Production APIs"
                sub={shared ? <>built on <code>shared-utilities</code></> : null}
                href={shared ? `#${pieceId(shared.name)}` : null}
              />
            </li>
            <li className="map-fork">
              <Node name="Routing layer" sub="health-aware" note={routingNote} href={routing ? `#${pieceId(routing.name)}` : null} up />
              <Node name="Redis" sub="session locks" note={sessionNote} href={sessions ? `#${pieceId(sessions.name)}` : null} />
            </li>
          </ol>
        </div>

        <div className="map-region map-region--passive">
          <p className="map-region-tag"><i className="dot dot--off" aria-hidden="true" />Hyderabad, passive</p>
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
