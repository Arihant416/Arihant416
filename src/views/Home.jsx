import AppLink from '../components/AppLink';
import { pieceId } from '../components/pieces';
import { dated, outcomeText, rich } from '../components/text';
import { OFF_THE_CLOCK, RESUME } from '../data/contact';
import { projects, workExperience } from '../data/experience';
import { KEYWORDS } from '../data/figures';
import { headline, lede, status } from '../data/hero';
import { tools } from '../data/skills';
import Meter from '../site/Meter';
import { Out, Section } from '../site/Section';
import Story, { Faster } from '../site/Stories';
import Voices from '../site/Voices';
import Sky from '../sky/Sky';

const [perfios, intimetec] = workExperience;
const senior = perfios.roles[0], engineer = intimetec.roles[0];
const story = Object.fromEntries(senior.built.map((item) => [pieceId(item.name), item]));
const meter = projects.find((project) => project.flagship);

// The page is one night: dusk over the city, rain on the window, sunrise by the sea (src/sky). What has a part in
// it says with data-scene which. In the middle of the page every row has a name or a figure on the left and the
// words for it on the right, and is no taller than its words (Arihant, Jan 1: "it's taking a lot of height").
export default function Home() {
  return (
    <main id="main" className="home" tabIndex={-1}>
      <Sky />

      {/* The first screen: a photograph that moves, his name, and who he is in a few words. */}
      <section id="top" className="land night">
        <h1><span>Arihant</span> <span>Jain</span></h1>
        <ul className="who">{KEYWORDS.map((word) => <li key={word}>{word}</li>)}</ul>
      </section>

      {/* What he does, in one sentence. Its words light up as they come up the page, and one of them flickers first. */}
      <Section id="intro" className="statement night">
        <h2>{headline.split(' ').map((word, i) => <span key={word} className={word === 'unreliable' ? 'shaky' : undefined} data-word={i}>{word}{' '}</span>)}</h2>
        <div className="pair">
          <p className="lead m">{lede}</p>
          <div>
            <p className="m"><a className="open" href="#contact"><i aria-hidden="true" />{status}</a></p>
            <p className="acts m"><a className="go" href="#experience">See the work</a><Out className="go line" href={RESUME}>Resume</Out></p>
          </div>
        </div>
      </Section>

      <Section id="experience" className="job night">
        <div className="pair">
          <h2 className="m">Experience</h2>
          <p className="lead m">5+ years in software engineering, including 4+ in backend engineering.</p>
        </div>
        <div className="pair">
          <h3 className="m">{perfios.company}</h3>
          <div>
            <p className="m">{senior.title}, {dated(senior.date)}. {senior.location}.<br />Promoted from {dated(senior.promotedFrom)}.</p>
            <p className="m">{rich(senior.summary)}</p>
          </div>
        </div>
      </Section>

      <Faster item={story['faster-identity-checks']} />
      <Story id="shared-egress-framework" item={story['shared-egress-framework']} />
      <Story id="migration-in-stages" item={story['migration-in-stages']} />
      <Story id="shared-utilities" item={story['shared-utilities']} />

      <Section id="intimetec" className="story pair night" data-scene="dawn">
        <h3 className="m">{intimetec.company}</h3>
        <div>
          <p className="m">{engineer.title}, {dated(engineer.date)}. {engineer.location}, for client RedBuilt (US).<br />Promoted from {dated(engineer.promotedFrom)}.</p>
          <p className="m">{rich(engineer.summary)}</p>
          <p className="m">{rich(engineer.outcomes.map(outcomeText).join(' '))}</p>
        </div>
      </Section>

      <Meter meter={meter} />

      <Section id="skills" className="tools pair">
        <h2 className="m">What I work with</h2>
        <div>
          <ul className="m">{tools.map(({ name }) => <li key={name}>{name}</li>)}</ul>
          {tools.filter(({ more }) => more).map(({ name, more }) => <p key={name} className="small m">On {name}: {more.join(', ')}</p>)}
        </div>
      </Section>

      <Voices />
    </main>
  );
}

// What stands on the sand, over the end of the page (site/Footer.jsx).
export const OffTheClock = () => (
  <Section id="off-the-clock" className="ashore" aria-label="Off the clock">
    <h2 className="m">Off the clock</h2>
    <p className="lead m">{OFF_THE_CLOCK}</p>
    <p className="acts m"><AppLink id="footer-beyond-work" to="/beyond-work" className="go">Beyond work</AppLink></p>
  </Section>
);
