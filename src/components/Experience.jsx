import { workExperience } from '../data/experience';
import { keepRanges, outcomeText, rich } from './text';
import { pieceId, roleId } from './pieces';
import SectionHead from '../site/SectionHead';

// Grouped by employer, newest first, one card each: the employer's dates and name, then its
// roles. Each role: title and dates, where, the promotion it came from, the summary, then its
// points as small cards (two to a row on wide screens), each with its "How" under a disclosure.
// The words are the same, in the same order, as before the redesign.

// "Perfios (Karza Technologies)" -> name "Perfios", aside "Karza Technologies".
const splitName = (company) => {
  const m = company.match(/^(.*?)\s*\((.*)\)$/);
  return m ? { name: m[1], aside: m[2] } : { name: company, aside: '' };
};

function Role({ role, company }) {
  const pieces = (role.built || []).filter((item) => item.point);
  const outcomes = (role.outcomes || []).map(outcomeText);

  return (
    <li id={roleId(role.title)} className="role">
      <div className="role-top">
        <p className="meta">{keepRanges(role.date)}</p>
      </div>
      <h4 className="role-title">
        {/* Old anchors (removed items and roles) land on this title. */}
        {role.aliases?.map((alias) => <span key={alias} id={alias} aria-hidden="true" />)}
        {role.title}
      </h4>
      {/* The employer is named once above; an `org` line keeps only what it adds (the client). */}
      <p className="role-org">{role.org ? role.org.replace(`${company} · `, '') : role.location}</p>
      {role.promotedFrom && <p className="role-promo"><span aria-hidden="true">↑</span> Promoted from {role.promotedFrom}</p>}
      <p className="prose role-summary">{rich(role.summary)}</p>

      {pieces.length + outcomes.length > 0 && (
        <ul className="points" aria-label={`Outcomes as ${role.title}`}>
          {pieces.map((item) => (
            <li key={item.name} id={pieceId(item.name)} className="point">
              <p className="point-text">{rich(item.point)}</p>
              {item.detail && (
                <details className="role-more role-detail">
                  <summary>{item.how}</summary>
                  <p>{rich(item.detail)}</p>
                </details>
              )}
            </li>
          ))}
          {outcomes.map((text) => (
            <li key={text} className="point"><p className="point-text">{rich(text)}</p></li>
          ))}
        </ul>
      )}
    </li>
  );
}

export default function Experience() {
  return (
    <div className="shell">
      <div className="sec">
        <SectionHead title="Experience">5+ years in software engineering, including 4+ in backend engineering.</SectionHead>

        <ol className="employers">
          {workExperience.map((employer) => {
            const { name, aside } = splitName(employer.company);
            return (
              <li key={employer.company} className="card employer depth reveal">
                <div className="employer-head">
                  <p className="meta employer-when">{keepRanges(employer.date)}</p>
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
