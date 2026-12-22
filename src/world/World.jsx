import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { FiArrowDownRight, FiArrowRight, FiArrowUp, FiArrowUpRight, FiMail } from 'react-icons/fi';
import { byline, headline, lede, status } from '../data/hero';
import { projects, workExperience } from '../data/experience';
import { tools } from '../data/skills';
import { testimonials } from '../data/testimonials';
import { CONTACT_DEK, CONTACT_TITLE, OFF_THE_CLOCK, PLACE, RESUME, SOCIALS } from '../data/contact';
import { keepRanges, outcomeText, rich } from '../components/text';
import { pieceId, roleId } from '../components/pieces';
import { IndiaFlag, useDelhiTime, useMailAction } from '../components/Footer';
import AppLink from '../components/AppLink';
import QuotaDemo from '../components/QuotaDemo';
import { motionAllowed, sceneAllowed, track } from './track';
import { OFFSET, pageTop, useDeck } from './deck';
import { hashTarget } from '../lib/hashTarget';
import { reveal } from '../lib/reveal';
import RoutePulse from './RoutePulse';

// The 3D site. It shares only its words with the normal site (src/data): its own page, type,
// colours and motion. Each section is a page in a deck: as you scroll on, the page you were
// reading tilts back into the distance and the next one rises out of depth (deck.js). Behind
// the pages, a WebGL world on wide screens (Scene.jsx) and travelling data pulses on phones and
// tablets (RoutePulse.jsx).
const Scene = lazy(() => import('./Scene'));

const LINKEDIN_RECOMMENDATIONS = 'https://www.linkedin.com/in/arihant416/details/recommendations/';
const retryLine = 'Retry with the same key. The decision stays the same, and no extra quota is consumed.';

const splitName = (company) => {
  const m = company.match(/^(.*?)\s*\((.*)\)$/);
  return m ? { name: m[1], aside: m[2] } : { name: company, aside: '' };
};

const cut = ({ quote, excerpt }) => {
  if (!excerpt) return quote;
  const at = quote.indexOf(excerpt);
  return `${at > 0 ? '…' : ''}${excerpt}${at + excerpt.length < quote.trimEnd().length ? '…' : ''}`;
};

const figureOf = (value) => value.replace(/^[−+-]/, '');

function Role({ role, company }) {
  const pieces = (role.built || []).filter((item) => item.point);
  const built = (role.built || []).filter((item) => !item.point);
  const outcomes = (role.outcomes || []).filter((o) => !o.more).map(outcomeText);
  const moreOutcomes = (role.outcomes || []).filter((o) => o.more).map(outcomeText);
  const shown = [...pieces.map((item) => item.point), ...outcomes].join(' ');
  const metrics = (role.metrics || []).filter((m) => !shown.includes(figureOf(m.value)));
  const hasMore = built.length > 0 || moreOutcomes.length > 0 || metrics.length > 0;

  return (
    <li id={roleId(role.title)} className="w-role">
      <p className="w-when">{keepRanges(role.date)}</p>
      <h4 className="w-role-title">
        {role.aliases?.map((alias) => <span key={alias} id={alias} aria-hidden="true" />)}
        {role.title}
      </h4>
      <p className="w-org">{role.org ? role.org.replace(`${company} · `, '') : role.location}</p>
      {role.promotedFrom && <p className="w-promo"><span aria-hidden="true">↑</span> Promoted from {role.promotedFrom}</p>}
      <p className="w-summary">{rich(role.summary)}</p>
      {pieces.length + outcomes.length > 0 && (
        <ul className="w-points" aria-label={`Outcomes as ${role.title}`}>
          {pieces.map((item, index) => (
            <li key={item.name} id={pieceId(item.name)} className="w-point">
              <span className="w-point-n" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <div>
                <p>{rich(item.point)}</p>
                {item.detail && (
                  <details className="w-how">
                    <summary>{item.how}</summary>
                    <p>{rich(item.detail)}</p>
                  </details>
                )}
              </div>
            </li>
          ))}
          {outcomes.map((text, index) => (
            <li key={text} className="w-point">
              <span className="w-point-n" aria-hidden="true">{String(pieces.length + index + 1).padStart(2, '0')}</span>
              <div><p>{rich(text)}</p></div>
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <details className="w-how">
          <summary>More from this role</summary>
          <ul className="w-points">
            {built.map((item) => (
              <li key={item.name}>
                <strong>{item.stat ? keepRanges(item.stat.value) : item.name}</strong>
                {' '}{item.stat?.label} with {item.name}: {keepRanges(item.text.charAt(0).toLowerCase() + item.text.slice(1))}
              </li>
            ))}
            {moreOutcomes.map((text) => <li key={text}>{rich(text)}</li>)}
            {metrics.map((m) => <li key={m.label}><strong>{m.value}</strong> {keepRanges(m.label)}</li>)}
          </ul>
        </details>
      )}
    </li>
  );
}

// One page of the deck. `n` is its place in the deck, shown as a quiet index.
function Page({ id, n, label, children, className = '' }) {
  return (
    <section id={id} className={`w-page ${className}`} data-page={n}>
      <div className="w-sheet">
        {label && (
          <p className="w-index" aria-hidden="true">
            <span>{String(n).padStart(2, '0')}</span>
            <i />
            {label}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}

export default function World() {
  const rootRef = useRef(null);
  const time = useDelhiTime();
  const { copied, openMail } = useMailAction();
  const [scene] = useState(sceneAllowed);
  const flagship = projects.find((project) => project.flagship);
  const others = projects.filter((project) => !project.flagship);

  useDeck(rootRef);

  // A deep link (/#projects, /#platform) lands once this page exists: the app's own check ran
  // before the 3D site had loaded.
  useEffect(() => {
    const id = hashTarget(window.location.hash);
    const el = id && document.getElementById(id);
    if (!el) return undefined;
    reveal(el);
    const frame = requestAnimationFrame(() => window.scrollTo(0, Math.max(0, pageTop(el) - OFFSET)));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Where the reader is in the deck (track.s: page index plus how far through it), read by the
  // scene and the pulses on their own frames, never through React.
  useEffect(() => {
    const ids = ['top', 'experience', 'projects', 'skills', 'recommendations', 'contact'];
    let tops = [];
    const measure = () => {
      const y = window.scrollY;
      tops = ids.map((id) => {
        const el = document.getElementById(id);
        return el ? el.getBoundingClientRect().top + y : 0;
      });
      tops.push(document.documentElement.scrollHeight);
      update();
    };
    const update = () => {
      const line = window.scrollY + window.innerHeight * 0.5;
      let s = 0;
      for (let i = 0; i < ids.length; i += 1) {
        if (line >= tops[i]) s = i + Math.min(1, (line - tops[i]) / Math.max(1, tops[i + 1] - tops[i]));
      }
      // The last page ends at the bottom of the document.
      if (window.scrollY + window.innerHeight >= tops[ids.length] - 2) s = ids.length - 1 + 0.5;
      track.s = Math.max(0, Math.min(ids.length - 0.5, s));
    };
    const observer = window.ResizeObserver ? new ResizeObserver(measure) : null;
    observer?.observe(document.body);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <div ref={rootRef} className="world" data-scene={scene ? 'webgl' : 'pulses'} data-motion={motionAllowed() ? 'on' : 'off'}>
      <div className="w-backdrop" aria-hidden="true">
        {scene ? (
          <Suspense fallback={null}><Scene /></Suspense>
        ) : (
          <RoutePulse />
        )}
      </div>

      <main id="main" tabIndex={-1} className="w-deck">
        <Page id="top" n={0} className="w-page--hero">
          <a className="w-status" href="#contact">
            <span className="w-status-dot" aria-hidden="true" />
            {status}
          </a>
          <h1 className="w-hero-title">{headline}</h1>
          <p className="w-lede">{lede}</p>
          <p className="w-byline">{byline}</p>
          <p className="w-actions">
            <a href="#experience" className="w-act">
              See experience
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="w-link">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </p>
          <p className="w-scrollcue" aria-hidden="true"><i /></p>
        </Page>

        <Page id="experience" n={1} label="Experience">
          <h2 className="w-title">Experience</h2>
          <p className="w-dek">5+ years in software engineering, including 4+ in backend engineering.</p>
          <ol className="w-employers">
            {workExperience.map((employer) => {
              const { name, aside } = splitName(employer.company);
              return (
                <li key={employer.company} className="w-employer">
                  <div className="w-employer-head">
                    <p className="w-when">{keepRanges(employer.date)}</p>
                    <h3 className="w-employer-name">{name}{aside && <span>{aside}</span>}</h3>
                  </div>
                  <ol className="w-roles">
                    {employer.roles.map((role) => (
                      <Role key={role.title} role={role} company={employer.company.split(' (')[0]} />
                    ))}
                  </ol>
                </li>
              );
            })}
          </ol>
        </Page>

        {flagship && (
          <Page id="projects" n={2} label="Projects">
            <h2 className="w-title">Projects</h2>
            <p className="w-dek">A side project, built in the open.</p>
            <div className="w-lab">
              <div className="w-lab-story">
                <p className="w-lab-meta"><code>quota-meter</code> <span>Open source</span></p>
                <h3 className="w-lab-title">{flagship.name}</h3>
                <p>{flagship.problem} {flagship.solution}</p>
                <p>{flagship.tested} {retryLine}</p>
                <p>
                  <a href={flagship.url} target="_blank" rel="noopener noreferrer" className="w-link">
                    View quota-meter on GitHub
                    <FiArrowUpRight aria-hidden="true" />
                  </a>
                </p>
                {others.map((project) => (
                  <p key={project.name} className="w-also">
                    Also:{' '}
                    <a href={project.url} target="_blank" rel="noopener noreferrer" className="w-link">
                      {project.name}
                      <FiArrowUpRight aria-hidden="true" />
                    </a>
                    <span>{project.solution}</span>
                  </p>
                ))}
              </div>
              {flagship.flow && <div className="plate w-console"><QuotaDemo flow={flagship.flow} /></div>}
            </div>
          </Page>
        )}

        <Page id="skills" n={3} label="Skills" className="w-page--short">
          <h2 className="w-title">What I work with</h2>
          <p className="w-tools">
            {tools.map((t, index) => (
              <span key={t.name}>
                {t.name}
                {index < tools.length - 1 && <span className="w-sep"> · </span>}
              </span>
            ))}
          </p>
        </Page>

        <Page id="recommendations" n={4} label="Recommendations">
          <h2 className="w-title">Recommendations</h2>
          <p className="w-dek">
            From people I&apos;ve built with, in their own words.{' '}
            <a className="w-link" href={LINKEDIN_RECOMMENDATIONS} target="_blank" rel="noopener noreferrer">
              All on LinkedIn
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </p>
          <ul className="w-quotes" aria-label="Recommendations from colleagues">
            {testimonials.map((item) => (
              <li key={item.name} className="w-quote">
                <blockquote cite={item.linkedin}>
                  <p>“{cut(item)}”</p>
                </blockquote>
                {item.excerpt && (
                  <details className="w-how">
                    <summary>Read all of it</summary>
                    <p>“{item.quote}”</p>
                  </details>
                )}
                <p className="w-who">
                  <a href={item.linkedin} target="_blank" rel="noopener noreferrer" className="w-link">
                    {item.name}
                    <FiArrowUpRight aria-hidden="true" />
                  </a>
                  <span>{item.relation}</span>
                  {item.current && <span>{item.current}</span>}
                </p>
              </li>
            ))}
          </ul>
        </Page>

        <footer id="contact" className="w-page w-page--contact" data-page={5}>
          <div className="w-sheet">
            <p className="w-index" aria-hidden="true"><span>05</span><i />Contact</p>
            <h2 className="w-title w-title--big">{CONTACT_TITLE}</h2>
            <p className="w-dek">{CONTACT_DEK}</p>
            <p className="w-actions">
              <button type="button" className="w-act" onClick={openMail}>
                <FiMail aria-hidden="true" />
                Drop an email
              </button>
              <a className="w-link" href={RESUME} target="_blank" rel="noopener noreferrer">
                Resume
                <FiArrowUpRight aria-hidden="true" />
              </a>
              <span className="w-copied" data-on={copied || undefined}>
                <span aria-hidden="true">Address copied</span>
                <span className="sr-only" role="status" aria-live="polite">{copied ? 'Address copied' : ''}</span>
              </span>
            </p>

            <div className="w-foot-cols">
              <nav aria-labelledby="w-elsewhere">
                <h3 id="w-elsewhere" className="w-label">Elsewhere</h3>
                <ul className="w-socials">
                  {SOCIALS.map(({ label, href }) => (
                    <li key={label}>
                      <a className={`w-social w-social--${label.toLowerCase()}`} href={href} target="_blank" rel="noopener noreferrer">
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
              <div>
                <h3 className="w-label">Off the clock</h3>
                <p>
                  {OFF_THE_CLOCK}{' '}
                  <AppLink id="footer-beyond-work" to="/beyond-work" className="w-link">
                    Beyond work
                    <FiArrowRight aria-hidden="true" />
                  </AppLink>
                </p>
              </div>
            </div>

            <div className="w-legal">
              <p>
                <span>&copy; {new Date().getFullYear()} Arihant Jain</span>
                <span className="w-bar" aria-hidden="true">|</span>
                <span className="w-where">
                  <IndiaFlag />
                  {PLACE} · it&apos;s {time}
                </span>
              </p>
              <a href="#top">Back to top <FiArrowUp aria-hidden="true" /></a>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
