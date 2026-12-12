import { useEffect, useState } from 'react';
import { FiArrowRight, FiArrowUp, FiArrowUpRight } from 'react-icons/fi';
import {
  CONTACT_DEK, CONTACT_TITLE, EMAIL_DOMAIN, EMAIL_SUBJECT, EMAIL_USER, OFF_THE_CLOCK, PLACE, RESUME, SOCIALS,
} from '../data/contact';
import AppLink from './AppLink';

const delhiTime = () => new Intl.DateTimeFormat('en-IN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Kolkata',
}).format(new Date());

// India's flag, drawn (a flag emoji shows as the letters "IN" on Windows). Decorative: the
// words beside it say where. Its colours come from page.css, encoded for the ink like text.
function IndiaFlag() {
  return (
    <svg className="foot-flag" viewBox="0 0 30 20" width="21" height="14" aria-hidden="true" focusable="false">
      <rect className="flag-w" width="30" height="20" />
      <rect className="flag-s" width="30" height="6.667" />
      <rect className="flag-g" y="13.333" width="30" height="6.667" />
      <circle className="flag-c" cx="15" cy="10" r="2.8" fill="none" strokeWidth="0.6" />
      <circle className="flag-n" cx="15" cy="10" r="0.6" />
    </svg>
  );
}

function useDelhiTime() {
  const [time, setTime] = useState(delhiTime);
  useEffect(() => {
    const id = window.setInterval(() => setTime(delhiTime()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return time;
}

// The address is joined only when someone asks for it (contact.js): a bot reading the page
// finds no address, a visitor's click opens their mail app as a plain mailto link would.
const openMail = () => {
  const subject = encodeURIComponent(EMAIL_SUBJECT);
  window.location.href = `mailto:${EMAIL_USER}@${EMAIL_DOMAIN}?subject=${subject}`;
};

export default function Footer() {
  const time = useDelhiTime();

  return (
    <footer className="site-footer" id="contact">
      <div className="ink foot">
        <div className="page-shell grid12">
          {/* Option A (the Ledger), Arihant's pick, Dec 12: the ask, one line, then the act. */}
          <header className="foot-head">
            <h2 className="foot-title">{CONTACT_TITLE}</h2>
            <p className="foot-dek">{CONTACT_DEK}</p>
            <p className="foot-acts">
              <button type="button" className="foot-cta" onClick={openMail}>
                Drop an email
                <FiArrowUpRight aria-hidden="true" />
              </button>
              <a className="ink-link" href={RESUME} target="_blank" rel="noopener noreferrer">
                Resume
                <FiArrowUpRight aria-hidden="true" />
              </a>
            </p>
          </header>

          <div className="foot-cols">
            <nav className="foot-col foot-elsewhere" aria-labelledby="foot-elsewhere">
              <h3 id="foot-elsewhere" className="foot-label">Elsewhere</h3>
              <ul className="socials">
                {SOCIALS.map(({ label, href }) => (
                  <li key={label}>
                    <a className={`social social--${label.toLowerCase()}`} href={href} target="_blank" rel="noopener noreferrer">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="foot-col foot-off">
              <h3 className="foot-label">Off the clock</h3>
              <p>
                {OFF_THE_CLOCK}{' '}
                <AppLink to="/beyond-work" className="ink-link">
                  Beyond work
                  <FiArrowRight aria-hidden="true" />
                </AppLink>
              </p>
            </div>
          </div>

          {/* The location rides with the name. On one line where it fits, after a quiet "|";
              where it would wrap, it takes its own line under the name and the "|" goes. */}
          <div className="foot-legal">
            <p className="foot-sign">
              <span>&copy; {new Date().getFullYear()} Arihant Jain</span>
              <span className="foot-bar" aria-hidden="true">|</span>
              <span className="foot-where">
                <IndiaFlag />
                {PLACE} · it's {time}
              </span>
            </p>
            <a href="#top">Back to top <FiArrowUp aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </footer>
  );
}
