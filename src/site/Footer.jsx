import { FiMail } from 'react-icons/fi';
import { FaArrowUp, FaGithub, FaInstagram, FaLinkedinIn, FaXTwitter } from 'react-icons/fa6';
import { CONTACT_DEK, CONTACT_TITLE, PLACE, RESUME, SOCIALS } from '../data/contact';
import Beach from '../photo/Beach';
import { Out } from './Section';
import { useDelhi, useMail } from './useMail';

// The end of both routes: the page runs out into the sand, and the sand into the sea. On the sand is what a
// page puts there (`children`); on the water is all there is to the end (Arihant, Dec 28): the hiring line,
// the email and the resume, where else he is, the time and the place, the copyright, and a way back up.
const ICONS = { LinkedIn: FaLinkedinIn, GitHub: FaGithub, X: FaXTwitter, Instagram: FaInstagram };

// No credits in words on the page (Arihant, Dec 31). The Manhattan photograph may only be used if its author is
// named, so the copyright sign leads to the file that names everyone.
const CREDITS = `${import.meta.env.BASE_URL}photo/CREDITS.txt`;

const Icon = ({ of: Shape }) => <Shape aria-hidden="true" />;

export default function Footer({ children }) {
  const { time, gap } = useDelhi();
  const { copied, write } = useMail();
  return (
    <div className="shoreline" data-scene="end">
      <Beach end />
      {children}
      <footer id="contact" className="end night">
        <h2 className="m">{CONTACT_TITLE}</h2>
        <div className="talk">
          <p className="lead m">{CONTACT_DEK}</p>
          <p className="acts m">
            <button type="button" className="go" onClick={write}><FiMail aria-hidden="true" />Drop an email</button>
            <Out className="go line" href={RESUME}>Resume</Out>
            <span className="copied" data-on={copied || undefined}>
              <span aria-hidden="true">Address copied</span>
              <span className="sr-only" role="status">{copied ? 'Address copied' : ''}</span>
            </span>
          </p>
        </div>
        <div className="strip">
          <ul className="nets">
            {SOCIALS.map(({ label, href }) => <li key={label}><Out href={href} className="net" aria-label={label} title={label}><Icon of={ICONS[label]} /></Out></li>)}
          </ul>
          <div className="place">
            <p><b>{PLACE.city}, {PLACE.country}.</b> It's {time} here, {gap}.</p>
            <p className="small"><Out className="quiet" href={CREDITS} title="Photo credits" aria-label="Photo credits">&copy;</Out> {new Date().getFullYear()} Arihant Jain</p>
          </div>
          <a className="net" href="#top" aria-label="Back to the top" title="Back to the top"><Icon of={FaArrowUp} /></a>
        </div>
      </footer>
    </div>
  );
}
