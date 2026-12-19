import { workExperience } from '../data/experience';
import { keepRanges, outcomeText, rich } from './text';
import { pieceId, roleId } from './pieces';

// Grouped by employer, newest first: the employer once (name and dates), then its roles, newest
// first, each in three zones: when (margin), the role (field), what came of it (aside). A
// promotion is marked on the role it led to. Each fact appears once on the page:
// - a built item with a `point` (the shared pieces at Perfios) leads its role's points, with
//   its own anchor (Skills links to two of them); one without is under "More from this role";
// - an outcome marked `more` is under "More from this role" too;
// - a metric whose figure already appears in the role's points is not repeated.
const figureOf = (value) => value.replace(/^[−+-]/, '');

// "Perfios (Karza Technologies)" -> name "Perfios", aside "Karza Technologies".
const splitName = (company) => {
  const m = company.match(/^(.*?)\s*\((.*)\)$/);
  return m ? { name: m[1], aside: m[2] } : { name: company, aside: '' };
};

function Role({ role, company }) {
  const pieces = (role.built || []).filter((item) => item.point);
  const built = (role.built || []).filter((item) => !item.point);
  const outcomes = (role.outcomes || []).filter((o) => !o.more).map(outcomeText);
  const moreOutcomes = (role.outcomes || []).filter((o) => o.more).map(outcomeText);
  const shown = [...pieces.map((item) => item.point), ...outcomes].join(' ');
  const metrics = (role.metrics || []).filter((m) => !shown.includes(figureOf(m.value)));
  const hasMore = built.length > 0 || moreOutcomes.length > 0 || metrics.length > 0;

  return (
    <li id={roleId(role.title)} className="role">
      <p className="role-when">{keepRanges(role.date)}</p>
      <div className="role-what">
        <h4 className="role-title">
          {/* Old anchors (removed items and roles) land on this title. Inside the heading, not
              in .role: that is a grid, where each span would add a row and its gap. */}
          {role.aliases?.map((alias) => <span key={alias} id={alias} aria-hidden="true" />)}
          {role.title}
        </h4>
        {/* The employer is named once above; an `org` line keeps only what it adds (the client). */}
        <p className="role-org">{role.org ? role.org.replace(`${company} · `, '') : role.location}</p>
        {role.promotedFrom && <p className="role-promo"><span aria-hidden="true">↑</span> Promoted from {role.promotedFrom}</p>}
        <p className="role-summary">{rich(role.summary)}</p>
      </div>
      <div className="role-results">
        {pieces.length + outcomes.length > 0 && (
          <ul className="role-points" aria-label={`Outcomes as ${role.title}`}>
            {pieces.map((item) => (
              <li key={item.name} id={pieceId(item.name)}>
                {/* Older links to the egress story (#health-aware-routing) land here. */}
                {item.name === 'shared egress framework' && <span id="health-aware-routing" aria-hidden="true" />}
                {rich(item.point)}
                {item.detail && (
                  <details className="role-more role-detail"><summary>How</summary><p>{rich(item.detail)}</p></details>
                )}
              </li>
            ))}
            {outcomes.map((text) => <li key={text}>{rich(text)}</li>)}
          </ul>
        )}
        {hasMore && (
          <details className="role-more">
            <summary>More from this role</summary>
            <ul className="role-points">
              {built.map((item) => (
                <li key={item.name}>
                  <strong>{item.stat ? keepRanges(item.stat.value) : item.name}</strong>
                  {' '}{item.stat?.label} with {item.name}: {keepRanges(item.text.charAt(0).toLowerCase() + item.text.slice(1))}
                </li>
              ))}
              {moreOutcomes.map((text) => <li key={text}>{rich(text)}</li>)}
              {metrics.map((m) => (
                <li key={m.label}><strong>{m.value}</strong> {keepRanges(m.label)}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </li>
  );
}

export default function Experience() {
  return (
    <div className="ink section">
      {/* Older links to the retired Selected work section (#platform) land on Experience. */}
      <span id="platform" aria-hidden="true" />
      <div className="page-shell grid12">
        <header className="sec-head">
          <h2 className="sec-title">Experience</h2>
          <p className="sec-dek">5+ years in software engineering, including 4+ in backend engineering.</p>
        </header>

        <ol className="employers">
          {workExperience.map((employer) => {
            const { name, aside } = splitName(employer.company);
            return (
              <li key={employer.company} className="employer">
                <div className="employer-head">
                  <p className="role-when">{keepRanges(employer.date)}</p>
                  <h3 className="employer-name">{name}{aside && <span>{aside}</span>}</h3>
                </div>
                <ol className="roles">
                  {employer.roles.map((role) => (
                    <Role key={role.title} role={role} company={employer.company.split(' (')[0]} />
                  ))}
                </ol>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
