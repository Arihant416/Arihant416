import { workExperience } from '../data/experience';
import { keepRanges, outcomeText, rich } from './text';
import { pieceId, roleId } from './pieces';
import SectionHead from '../site/SectionHead';

// Grouped by employer, newest first. From 1000 px the employer (dates and name) holds the left
// column while its roles scroll past on the right. Each role: a mono line (dates, where), the
// title, the promotion it came from, the summary, then its points, numbered, two to a row on
// wide screens, each with its "How" under a disclosure.

// "Perfios (Karza Technologies)" -> name "Perfios", aside "Karza Technologies".
const splitName = (company) => {
  const m = company.match(/^(.*?)\s*\((.*)\)$/);
  return m ? { name: m[1], aside: m[2] } : { name: company, aside: '' };
};

const two = (n) => String(n).padStart(2, '0');

function Role({ role, company }) {
  const pieces = (role.built || []).filter((item) => item.point);
  const outcomes = (role.outcomes || []).map(outcomeText);
  const where = role.org ? role.org.replace(`${company} · `, '') : role.location;

  return (
    <li id={roleId(role.title)} className="role">
      <p className="meta">{keepRanges(role.date)} · {where}</p>
      <h4 className="role-title">
        {/* Old anchors (removed items and roles) land on this title. */}
        {role.aliases?.map((alias) => <span key={alias} id={alias} aria-hidden="true" />)}
        {role.title}
      </h4>
      {role.promotedFrom && <p className="role-promo"><span aria-hidden="true">↑ </span>Promoted from {role.promotedFrom}</p>}
      <p className="prose role-summary">{rich(role.summary)}</p>

      {pieces.length + outcomes.length > 0 && (
        <ol className="points" aria-label={`Outcomes as ${role.title}`}>
          {pieces.map((item, i) => (
            <li key={item.name} id={pieceId(item.name)} className="point">
              <span className="point-n" aria-hidden="true">{two(i + 1)}</span>
              <p className="point-text">{rich(item.point)}</p>
              {item.detail && (
                <details className="role-more role-detail">
                  <summary>{item.how}</summary>
                  <p>{rich(item.detail)}</p>
                </details>
              )}
            </li>
          ))}
          {outcomes.map((text, i) => (
            <li key={text} className="point">
              <span className="point-n" aria-hidden="true">{two(pieces.length + i + 1)}</span>
              <p className="point-text">{rich(text)}</p>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}

export default function Experience() {
  return (
    <div className="shell">
      <SectionHead n="01" label="Experience" title="5+ years in software engineering, including 4+ in backend engineering." />

      <ol className="employers">
        {workExperience.map((employer) => {
          const { name, aside } = splitName(employer.company);
          return (
            <li key={employer.company} className="employer reveal">
              <div className="employer-head">
                <p className="meta">{keepRanges(employer.date)}</p>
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
  );
}
