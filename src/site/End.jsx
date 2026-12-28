import { useEffect } from 'react';
import AppLink from '../components/AppLink';
import { RESUME, SOCIALS, SOURCE } from '../data/contact';
import { status } from '../data/hero';
import { END } from '../pages';
import { BARK, CHALK, COCOA, LAVENDER, LIME, STONE } from '../tints';
import Page, { Out } from './Page';
import { useStage } from './Stage';
import { useDelhi, useMail } from './useMail';

// The footer of both routes. The blocks have stood for months, seconds, APIs and requests; here they
// say what time it is where he is.
const NOTES = [[500, STONE, BARK], [100, LAVENDER, BARK], [20, LIME, BARK], [10, COCOA, CHALK]];

export default function End({ home }) {
  const { stage, mode, current } = useStage();
  const up = stage?.pages[current]?.id === END.id;
  const { time, gap } = useDelhi();
  const { copied, write } = useMail();

  // One tick a block of the bottom row; one a minute where nothing moves.
  useEffect(() => {
    if (!stage || !up) return undefined;
    let id = 0;
    const tick = () => {
      const every = document.documentElement.classList.contains('calm') ? 60_000 : 2_500;
      stage.tell('clock', {});
      id = window.setTimeout(tick, every + 20 - (Date.now() % every));
    };
    tick();
    return () => window.clearTimeout(id);
  }, [stage, up]);

  const To = home ? 'a' : AppLink, to = (id) => (home ? { href: `#${id}` } : { to: `/#${id}` });
  return (
    <Page as="footer" def={END} lay="end" floor={<p className="ground" data-tag="city" aria-hidden="true">New Delhi</p>}>
      <div className="last">
        {mode === 'flat' ? <h2 className="ask">It's {time} in New Delhi.</h2> : <h2 className="ask">The same 240 blocks, every page.</h2>}
        <p className="say">{mode === 'flat' ? `That's ${gap}.` : <>Now they keep the time in New Delhi<span className="sr-only">, {time}</span>, {gap}.</>}</p>
        <p className="cap play">A block in the bottom row is 2.5 seconds. Tap one.</p>
      </div>
      <nav className="index" aria-label="Footer">
        <section>
          <h3>Contact</h3>
          <ul>
            <li className="wide">{status}</li>
            <li className="mail"><button type="button" onClick={write}>Drop an email</button><span className="copied" role="status" data-on={copied || undefined}>{copied ? 'Address copied' : ''}</span></li>
            <li><Out className="" href={RESUME}>Resume</Out></li>
          </ul>
        </section>
        <section>
          <h3>Pages</h3>
          <ul>
            <li><To {...to('experience')}>Experience</To></li>
            <li><To {...to('projects')}>Projects</To></li>
            <li>{home ? <AppLink to="/beyond-work">Beyond work</AppLink> : <AppLink to="/">The portfolio</AppLink>}</li>
          </ul>
        </section>
        <section>
          <h3>Elsewhere</h3>
          <ul>{SOCIALS.map(({ label, href }) => <li key={label}><Out className="" href={href}>{label}</Out></li>)}</ul>
        </section>
        <section>
          <h3>This site</h3>
          <p className="wallet">Coloured after four rupee notes: <span>{NOTES.map(([n, paper, ink]) => <i key={n} style={{ background: paper, color: ink }}>{n}</i>)}</span></p>
          <p>{mode === 'flat' ? '' : 'Plain WebGL 2. '}<Out href={SOURCE}>The code is on GitHub</Out>.</p>
          <p>&copy; {new Date().getFullYear()} Arihant Jain. <a className="out" href="#top">Back to the start</a></p>
        </section>
      </nav>
    </Page>
  );
}
