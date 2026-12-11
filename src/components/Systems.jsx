import { workExperience } from '../data/experience';
import SystemMap from './SystemMap';
import { keepRanges } from './text';

// The shared systems under TotalKYC as a ledger: the result in the margin (a body-scale
// figure, not a display number), the story in the field, and the failover diagram mounted
// beside them as a plate. The role flagged `systemCards` supplies them (the timeline then
// doesn't repeat them); the item placed in the opening (routing) leads the page instead.
const cardRole = workExperience.flatMap((employer) => employer.roles).find((role) => role.systemCards);
const rows = (cardRole?.built || []).filter((item) => item.placement !== 'hero');

const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export default function Systems() {
  if (!cardRole) return null;

  return (
    <div className="section">
      <div className="page-shell grid12">
        <header className="ink sec-head tide-rule">
          <h2 className="sec-title">What I built</h2>
          <p className="sec-dek">The shared pieces under TotalKYC, and what they changed.</p>
        </header>

        <ol className="ink ledger z-main">
          {rows.map((item) => (
            <li key={item.name} className="ledger-row">
              <div className="ledger-figure">
                {item.stat && (
                  <>
                    <p className="ledger-metric">{keepRanges(item.stat.value)}</p>
                    <p className="ledger-label">{keepRanges(item.stat.label)}</p>
                    {item.stat.sub && <p className="ledger-label">{keepRanges(item.stat.sub)}</p>}
                  </>
                )}
              </div>
              <div className="ledger-story">
                <h3 className="ledger-name">
                  {item.name === 'shared-utilities' ? <code>{item.name}</code> : sentence(item.name)}
                </h3>
                {item.verb && <p className="ledger-verb">{sentence(item.verb)}</p>}
                <p className="ledger-text">{keepRanges(item.text)}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* The failover story: the outcome with placement 'map' renders only here. */}
        <div className="z-aside systems-map">
          <SystemMap />
        </div>
      </div>
    </div>
  );
}
