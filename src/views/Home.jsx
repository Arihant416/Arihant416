import { Fragment } from 'react';
import { FiArrowUpRight, FiMail } from 'react-icons/fi';
import AppLink from '../components/AppLink';
import { dated, outcomeText, rich } from '../components/text';
import { pieceId } from '../components/pieces';
import { CONTACT_DEK, CONTACT_TITLE, OFF_THE_CLOCK, PLACE, RESUME, SOCIALS } from '../data/contact';
import { projects, workExperience } from '../data/experience';
import { byline, headline, lede, status } from '../data/hero';
import { tools } from '../data/skills';
import { HOME } from '../pages';
import Page, { Key, Out } from '../site/Page';
import QuotaConsole from '../site/QuotaConsole';
import Rise from '../site/Rise';
import Voices from '../site/Voices';
import { usePages, useStage } from '../site/Stage';
import { useDelhiTime, useMail } from '../site/useMail';

const def = Object.fromEntries(HOME.map((page) => [page.id, page]));
const [perfios, intimetec] = workExperience;
const senior = perfios.roles[0], engineer = intimetec.roles[0];
const story = Object.fromEntries(senior.built.map((item) => [pieceId(item.name), item]));
const meter = projects.find((project) => project.flagship);
const title = (name) => { const t = name.replace('-', ' '); return t.charAt(0).toUpperCase() + t.slice(1); };

// "2.2s to 1.45s": a word between figures, { text }, is set small.
function Figure({ parts, w, n }) {
  let from = 0;
  return (
    <p className="fig" style={{ '--w': w, '--n': n }}>
      {parts.map((part, i) => {
        const text = typeof part === 'string' ? part : part.text, letters = <Rise text={text} from={from} />;
        from += text.length;
        return <Fragment key={text + i}>{i > 0 && ' '}{part.text ? <small>{letters}</small> : letters}</Fragment>;
      })}
    </p>
  );
}

const At = ({ firm, role }) => <p className="cat"><b>{firm}</b> {role.title}, {dated(role.date)}</p>;

// One Perfios story: the figure on the paper, the sentence that proves it, and how it was done.
function Story({ id, parts, w, n, lay, children, floor, pins }) {
  const item = story[id];
  return (
    <Page def={def[id]} lay={lay} label={title(item.name)} floor={floor} pins={pins} head={<><At firm="Perfios" role={senior} /><Figure parts={parts} w={w} n={n} /></>}>
      <h2 className="name">{title(item.name)}</h2>
      <p className="say">{rich(item.point)}</p>
      <details>
        <summary>{item.how}</summary>
        <p>{rich(item.detail)}</p>
      </details>
      <p className="cap play">{children}</p>
    </Page>
  );
}

function Replay({ scene, children }) {
  const { stage, mode } = useStage();
  if (!stage || mode !== 'on' || document.documentElement.classList.contains('calm')) return null;
  return <button type="button" className="plain" onClick={() => stage.replay(scene)}>{children}</button>;
}

// The word that falls over and gets back up, like the run above it.
const Falls = ({ word }) => (
  <>
    <span className="sr-only">{word}</span>
    <span className="falls" aria-hidden="true">{[...word].map((ch, i) => <span key={i} style={{ '--i': i, '--r': word.length - i }}>{ch}</span>)}</span>
  </>
);

function Contact() {
  const { copied, write } = useMail();
  const time = useDelhiTime();
  return (
    <Page def={def.contact} lay="contact" label="Contact" head={<><p className="cat"><b>Contact</b></p><h2 className="ask">{CONTACT_TITLE}</h2></>}>
      <p className="say">{CONTACT_DEK}</p>
      <p className="acts">
        <button type="button" className="go" onClick={write}><FiMail aria-hidden="true" />Drop an email</button>
        <Out className="go line" href={RESUME}>Resume</Out>
        <span className="copied" data-on={copied || undefined}>
          <span aria-hidden="true">Address copied</span>
          <span className="sr-only" role="status" aria-live="polite">{copied ? 'Address copied' : ''}</span>
        </span>
      </p>
      <ul className="nets" aria-label="Elsewhere">
        {SOCIALS.map(({ label, href }) => <li key={label}><Out href={href} className={`net net--${label.toLowerCase()}`}>{label}</Out></li>)}
      </ul>
      <p className="cap">{PLACE}, it's {time}. &copy; {new Date().getFullYear()} Arihant Jain. <a href="#top">Back to the start</a></p>
    </Page>
  );
}

// What each page is called in the overview and on the rail.
export const HOME_LIST = [
  { id: 'intro', big: 'Hello', small: headline },
  { id: 'experience', big: 'Experience', small: 'Perfios and InTimeTec' },
  { id: 'faster-identity-checks', big: '2.2s to 1.45s', small: 'Faster identity checks' },
  { id: 'shared-egress-framework', big: '90–95%', small: 'First attempts that work' },
  { id: 'migration-in-stages', big: '240+ APIs', small: 'Moved to Python 3.12' },
  { id: 'shared-utilities', big: '200+ APIs', small: 'On the shared libraries' },
  { id: 'intimetec', big: '9 modules', small: 'InTimeTec, before Perfios' },
  { id: 'projects', big: '500 / 500', small: 'Quota Meter, a side project' },
  { id: 'quota', big: 'Try the limit', small: 'Send it a request yourself' },
  { id: 'skills', big: 'Tools', small: 'What I work with' },
  { id: 'recommendations', big: 'Recommendations', small: "From people I've built with" },
  { id: 'off-the-clock', big: 'Off the clock', small: 'Haikyu!!, Bleach, alt-rock' },
  { id: 'contact', big: 'Contact', small: 'Email, resume and links' },
];
export const HOME_NAMES = { top: 'Start', ...Object.fromEntries(HOME_LIST.map(({ id, big }) => [id, big])) };

export default function Home({ start }) {
  usePages(HOME, { start });
  return (
    <main id="main" tabIndex={-1}>
      <Page
        def={def.top} lay="cover" label="Start"
        head={<h1 className="print"><span data-print>Arihant <span>Jain</span></span></h1>}
        floor={<p className="ground note-line" data-tag="note">Backend and Platform Engineer</p>}
      >
        <a className="status" href="#contact"><i aria-hidden="true" />{status}</a>
        <a className="cue" href="#intro">Scroll<span className="tumble" aria-hidden="true"><i /><i /><i /></span></a>
      </Page>

      <Page def={def.intro} lay="intro" label="Introduction">
        <h2 className="claim">{headline.split(' ').map((word, i) => <span key={word}>{i > 0 && ' '}{word === 'unreliable' ? <Falls word={word} /> : word}</span>)}</h2>
        <div className="lead">
          <p className="say">{lede}</p>
          <p className="by">{byline}</p>
          <p className="acts"><a className="go" href="#experience">See the work</a><Out className="go line" href={RESUME}>Resume</Out></p>
          <p className="cap play">Push a domino. They get back up. <Key of="#FFB0C4">The 40 pink ones stand for the APIs I own.</Key></p>
        </div>
      </Page>

      <Page
        def={def.experience} label="Experience"
        head={<><p className="cat">5+ years in software engineering, including 4+ in backend engineering.</p><Figure parts={['Experience']} w={13} n={18.5} /></>}
        floor={Array.from({ length: 9 }, (_, i) => <span key={i} className="ground" data-tag={`y${2021 + i}`} aria-hidden="true">{2021 + i}</span>)}
      >
        <h2 className="sr-only">Experience</h2>
        <ol className="jobs">
          {[[perfios, senior], [intimetec, engineer]].map(([job, role]) => (
            <li key={job.company}>
              <h3 className="name">{job.company}</h3>
              <p>{role.title}, {dated(role.date)}. {role.org ? 'Onsite' : role.location}.</p>
              <p>Promoted from {dated(role.promotedFrom)}.</p>
            </li>
          ))}
        </ol>
        <p className="say">{rich(senior.summary)}</p>
        <p className="cap play">One column is one month, and every step up is a promotion. <Key of="#FFFDF5">InTimeTec</Key> <Key of="#7F98F5">Perfios</Key> <Key of="#2443C6">Perfios, as a senior</Key></p>
      </Page>

      <Story
        id="faster-identity-checks" parts={['2.2s', { text: 'to' }, '1.45s']} w={16.4} n={16.4}
        floor={<><span className="ground two" data-tag="after"><b>1.45s</b> after</span><span className="ground two" data-tag="before"><b>2.2s</b> before</span></>}
      >
        One column is 0.05 seconds, and the wave runs in real time. <Replay scene="faster">Race again</Replay>
      </Story>

      <Story
        id="shared-egress-framework" parts={['90–95%']} w={19} n={26.5}
        floor={<><span className="ground" data-tag="before"><b>60–70%</b> before</span><span className="ground" data-tag="after"><b>90–95%</b> after</span></>}
      >
        Two trays of 100 first attempts. Standing means it worked; <Key of="#8E74EA">the lighter ones are the measured range.</Key>
      </Story>

      <Story
        id="migration-in-stages" parts={['240+', 'APIs']} w={16.6} n={19.4}
        pins={<><span className="ground stamp" data-tag="py0" aria-hidden="true">Python 3.12</span><span className="ground stamp" data-tag="py1" aria-hidden="true">Python 3.12</span></>}
      >
        One block is one API. They went over stack by stack. <Replay scene="moved">Pack them again</Replay>
      </Story>

      <Story
        id="shared-utilities" parts={['200+', 'APIs']} w={16.6} n={19.4}
        pins={<div className="tiers" aria-hidden="true"><span className="pin" data-pin data-tag="db">Database</span><span className="pin" data-pin data-tag="redis">Redis</span><span className="pin" data-pin data-tag="local">Local copy</span></div>}
      >
        200 APIs round the three-tier cache. One that lights up is asking for its configuration, and the nearest tier that has it answers.
      </Story>

      <Page def={def.intimetec} label="InTimeTec" head={<><At firm="InTimeTec" role={engineer} /><Figure parts={['9', 'modules']} w={12} n={19.6} /></>}>
        <h2 className="name">InTimeTec</h2>
        <p className="cap at">Client RedBuilt (US). Onsite. Promoted from {dated(engineer.promotedFrom)}.</p>
        <p className="say">{rich(engineer.summary)}</p>
        <ul className="points">{engineer.outcomes.map((o) => <li key={outcomeText(o)}>{rich(outcomeText(o))}</li>)}</ul>
        <p className="cap play"><Key of="#2443C6">The first three modules,</Key> <Key of="#FFFFFF">then six more.</Key></p>
      </Page>

      <Page
        def={def.projects} label="Projects" head={<><p className="cat"><b>Projects</b> A side project, built in the open</p><Figure parts={['500', '/', '500']} w={17} n={21} /></>}
        floor={<><span className="ground" data-tag="granted"><b>500</b> granted</span><span className="ground" data-tag="denied"><b>500</b> denied</span></>}
      >
        <h2 className="name">{meter.name}</h2>
        <p className="say">{meter.problem}</p>
        <p className="say">{meter.tested}</p>
        <details>
          <summary>How it works</summary>
          <p>{meter.solution} Retry with the same key. The decision stays the same, and no extra quota is consumed.</p>
        </details>
        <p className="acts"><Out className="go" href={meter.url}>View quota-meter on GitHub<FiArrowUpRight aria-hidden="true" /></Out></p>
        <p className="cap play">One block is five requests, and the wall is the limit. <Replay scene="exact">Send them again</Replay></p>
      </Page>

      <Page
        def={def.quota} lay="quota" label="Try the limit" head={<><p className="cat"><b>Quota Meter</b> The same decision, one request at a time</p><h2 className="ask">Can you charge the same request twice?</h2></>}
        floor={<><span className="ground" data-tag="limit" aria-hidden="true">Limit 3</span><span className="ground" data-tag="no" aria-hidden="true">Denied</span></>}
      >
        <p className="say">Retry a request, or send two batches to see the limit.</p>
        <QuotaConsole flow={meter.flow} />
      </Page>

      <Page
        def={def.skills} lay="skills" label="What I work with" head={<h2 className="ask">What I work with</h2>}
        pins={<ul className="caps">{tools.map(({ name }, i) => <li key={name} className="ground" data-tag={`k${i}`} data-key={i}>{name}</li>)}</ul>}
      >
        <p className="say tools-line" aria-hidden="true">{tools.map(({ name }) => name).join(', ')}</p>
        <p className="cap play">Press a key.</p>
      </Page>

      <Page def={def.recommendations} lay="voices" label="Recommendations" head={<h2 className="cat"><b>Recommendations</b> From people I've built with, in their own words. <Out href="https://www.linkedin.com/in/arihant416/details/recommendations/">All on LinkedIn</Out></h2>}>
        <Voices />
      </Page>

      <Page def={def['off-the-clock']} label="Off the clock" head={<Figure parts={['Off', 'the', 'clock']} w={11.4} n={16.6} />}>
        <h2 className="sr-only">Off the clock</h2>
        <p className="say">{OFF_THE_CLOCK}</p>
        <p className="acts"><AppLink id="footer-beyond-work" to="/beyond-work" className="go">Beyond work</AppLink></p>
        <p className="cap play">Hit the ball. It was in.</p>
      </Page>

      <Contact />
    </main>
  );
}
