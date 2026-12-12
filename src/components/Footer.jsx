import { useEffect, useRef, useState } from 'react';
import { FaGithub, FaInstagram, FaLinkedinIn, FaXTwitter } from 'react-icons/fa6';
import { FiArrowRight, FiArrowUp, FiArrowUpRight, FiCheck, FiCopy } from 'react-icons/fi';
import AppLink from './AppLink';

const EMAIL = 'arihantjain416@gmail.com';

const RESUME = 'https://arihant416.github.io/resume/index.pdf';

const SOCIALS = [
  { label: 'LinkedIn', href: 'https://linkedin.com/in/arihant416', Icon: FaLinkedinIn },
  { label: 'GitHub', href: 'https://github.com/Arihant416', Icon: FaGithub },
  { label: 'X', href: 'https://x.com/Arihant2302', Icon: FaXTwitter },
  {
    label: 'Instagram',
    href: 'https://instagram.com/arihantsings',
    Icon: FaInstagram,
  },
];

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

export default function Footer() {
  const time = useDelhiTime();
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef();

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
    }
  };

  return (
    <footer className="site-footer" id="contact">
      <div className="ink foot">
        <div className="page-shell grid12">
          <header className="sec-head foot-head">
            <h2 className="sec-title">Say hello</h2>
            <p className="sec-dek">I'd love to hear what you've been cooking, or an idea you want to bounce around.</p>
          </header>

          <div className="foot-mail">
            <a className="foot-email" href={`mailto:${EMAIL}?subject=Hello%20Arihant`}>{EMAIL}</a>
            <div className="foot-row">
              <button
                type="button"
                onClick={copyEmail}
                className={`ctl ${copied ? 'is-copied' : ''}`}
                aria-label={copied ? 'Email address copied' : 'Copy email address'}
              >
                {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy email'}
              </button>
              <span className="sr-only" aria-live="polite">{copied ? 'Email address copied' : ''}</span>
              <span className="foot-where">
                <IndiaFlag />
                New Delhi · IST · it's {time}
              </span>
            </div>
          </div>

          <nav className="foot-links" aria-label="Elsewhere">
            <ul className="socials">
              {SOCIALS.map(({ label, href, Icon }) => (
                <li key={label}>
                  <a
                    className="social"
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    title={label}
                  >
                    <Icon aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <a className="ink-link" href={RESUME} target="_blank" rel="noopener noreferrer">
              Resume
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </nav>

          <p className="foot-off">
            Off the clock: Haikyu!!, Bleach, and a lot of alt-rock (Creed, Linkin Park, Radiohead, Nirvana).{' '}
            <AppLink to="/beyond-work" className="ink-link">
              Beyond work
              <FiArrowRight aria-hidden="true" />
            </AppLink>
          </p>

          <div className="foot-legal">
            <p>&copy; {new Date().getFullYear()} Arihant Jain</p>
            <a href="#top">Back to top <FiArrowUp aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </footer>
  );
}
