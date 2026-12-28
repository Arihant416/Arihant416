import { useEffect } from 'react';
import { FiMail } from 'react-icons/fi';
import { FaArrowUp, FaGithub, FaInstagram, FaLinkedinIn, FaXTwitter } from 'react-icons/fa6';
import { CONTACT_DEK, CONTACT_TITLE, PLACE, RESUME, SOCIALS } from '../data/contact';
import { FOOTER } from '../pages';
import Page, { Out } from './Page';
import { useStage } from './Stage';
import { useDelhi, useMail } from './useMail';

// The last page of both routes, and all there is on it (Arihant, Dec 28): the hiring line, the email
// and the resume, where else he is, the time and the place, the copyright, and a way back up.
const ICONS = { LinkedIn: FaLinkedinIn, GitHub: FaGithub, X: FaXTwitter, Instagram: FaInstagram };

// A block that turns over when it is pointed at, as the ones in the clock do: the same icon on two faces.
const Turning = ({ icon: Icon }) => <span className="turning" aria-hidden="true"><i><Icon /></i><i><Icon /></i></span>;

export default function Footer() {
  const { stage, current } = useStage();
  const up = stage?.pages[current]?.id === FOOTER.id;
  const { time, gap } = useDelhi();
  const { copied, write } = useMail();

  // The clock moves on with every block of its bottom row; once a minute where nothing moves.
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

  return (
    <Page
      as="footer" def={FOOTER} lay="last" head={<h2 className="ask">{CONTACT_TITLE}</h2>}
      floor={<p className="ground" data-tag="city" aria-hidden="true">{PLACE.city}</p>}
    >
      <div className="talk" data-beside>
        <p className="say">{CONTACT_DEK}</p>
        <p className="acts">
          <button type="button" className="go" onClick={write}><FiMail aria-hidden="true" />Drop an email</button>
          <Out className="go line" href={RESUME}>Resume</Out>
          <span className="copied" data-on={copied || undefined}>
            <span aria-hidden="true">Address copied</span>
            <span className="sr-only" role="status" aria-live="polite">{copied ? 'Address copied' : ''}</span>
          </span>
        </p>
      </div>
      <div className="strip" data-under>
        <ul className="nets">
          {SOCIALS.map(({ label, href }) => <li key={label}><Out href={href} className="flip" aria-label={label} title={label}><Turning icon={ICONS[label]} /></Out></li>)}
        </ul>
        <div className="place">
          <p className="here"><b>{PLACE.city}, {PLACE.country}.</b> <span>It's {time} here, {gap}.</span></p>
          <p className="cap">&copy; {new Date().getFullYear()} Arihant Jain</p>
        </div>
        <a className="flip up" href="#top" aria-label="Back to the top" title="Back to the top"><Turning icon={FaArrowUp} /></a>
      </div>
    </Page>
  );
}
