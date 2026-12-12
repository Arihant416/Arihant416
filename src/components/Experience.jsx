import { workExperience } from '../data/experience';
import { keepRanges, outcomeText, rich } from './text';
import { roleId } from './pieces';

// Newest role first, one row per role in three zones: when (margin), the role (field), what
// came of it (aside). Each fact appears once on the page:
// - a role flagged `systemCards` shows its `built` items in the systems ledger instead;
// - outcomes with a `placement` (the failover result) are shown in their figure instead;
// - a metric whose figure already appears in the role's outcomes is not repeated.
const figureOf = (value) => value.replace(/^[−+-]/, '');

function Role({ role, company }) {
  const outcomes = (role.outcomes || []).filter((o) => typeof o === 'string' || !o.placement).map(outcomeText);
  const shown = outcomes.join(' ');
  const built = role.systemCards ? [] : (role.built || []);
  const metrics = (role.metrics || []).filter((m) => !shown.includes(figureOf(m.value)));
  const hasMore = built.length > 0 || metrics.length > 0;

  return (
    <li id={roleId(role.title)} className="role">
      <p className="role-when">{keepRanges(role.date)}</p>
      <div className="role-what">
        <h3 className="role-title">{role.title}</h3>
        {role.org ? <p className="role-org">{role.org}</p> : (
          <p className="role-org">{company}<span>{role.location}</span></p>
        )}
        {role.promotedFrom && <p className="role-promo">Promoted from {role.promotedFrom}</p>}
        <p className="role-summary">{rich(role.summary)}</p>
      </div>
      <div className="role-results">
        {outcomes.length > 0 && (
          <ul className="role-points" aria-label={`Outcomes as ${role.title}`}>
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
  const roles = workExperience.flatMap((employer) => employer.roles.map((role) => ({ role, company: employer.company })));

  return (
    <div className="ink section">
      <div className="page-shell grid12">
        <header className="sec-head">
          <h2 className="sec-title">Experience</h2>
          <p className="sec-dek">5+ years in software engineering, including 4+ in backend engineering.</p>
        </header>

        <ol className="roles">
          {roles.map(({ role, company }) => (
            <Role key={`${company}-${role.title}`} role={role} company={company} />
          ))}
        </ol>
      </div>
    </div>
  );
}
