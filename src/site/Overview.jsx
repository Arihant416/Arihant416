import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import AppLink from '../components/AppLink';
import { dated } from '../components/text';
import { RESUME, SOCIALS } from '../data/contact';
import { workExperience } from '../data/experience';
import { shade } from '../pages';
import { Lamp } from './Bar';
import { Out } from './Page';
import { useStage } from './Stage';

// Everything on one screen, for anyone in a hurry. Pointing at a page (or moving to it with the
// keyboard) builds its blocks beside the list. It is a dialog: the rest of the site waits (App.jsx and
// Bar.jsx make it inert), and the Tab key goes round inside it.

export default function Overview({ open, onClose, pages, list, home, buttonRef }) {
  const { stage, mode, plain, less, current, read, quieten } = useStage();
  const panel = useRef(null);
  const timer = useRef(0);
  const [shown, setShown] = useState(0);
  const leaving = useRef(false);
  const live = stage && mode === 'on';

  const show = (i) => {
    if (i < 0 || !live) return;
    setShown(i);
    // the blocks stand to the right of the list, over the facts (on a phone the list has the screen)
    const facts = panel.current.querySelector('.over-facts').getBoundingClientRect();
    stage.show(i, stage.tall ? [0.42, 0.62, 0.97, 0.9] : [0.52, 0.13, 0.97, Math.max(0.5, facts.top / window.innerHeight - 0.02)]);
  };

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('reading', open);
    if (!open) return undefined;
    leaving.current = false;
    setShown(current);
    show(current);
    (panel.current.querySelector(`a[href="#${pages[current]?.id}"]`) ?? panel.current.querySelector('.menu')).focus({ preventScroll: true });
    return () => {
      document.documentElement.classList.remove('reading');
      clearTimeout(timer.current);
      if (!leaving.current) { stage?.back(); buttonRef.current?.focus({ preventScroll: true }); }
    };
    // Opening is the moment that matters; the page under it can't change meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // On the window: a press on an empty place in here takes the focus off every link.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;
      const all = [...panel.current.querySelectorAll('a[href], button')], at = all.indexOf(document.activeElement);
      event.preventDefault();
      all[at < 0 ? 0 : (at + (event.shiftKey ? -1 : 1) + all.length) % all.length].focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const index = (id) => pages.findIndex((page) => page.id === id);
  const point = (event) => {
    const row = event.target.closest?.('[data-page]');
    clearTimeout(timer.current);
    if (row) timer.current = setTimeout(() => show(index(row.dataset.page)), event.type === 'focus' ? 0 : 90);
  };
  const leave = () => { leaving.current = true; onClose(); };
  const turn = (on) => { read(on); onClose(); };

  return (
    <div className="over" style={shade(pages[shown] ?? pages[0])}>
      <div className="over-paper" aria-hidden="true" />
      <div id="overview" ref={panel} role="dialog" aria-modal="true" aria-label="Overview">
        <div className="over-list" onPointerOver={(event) => event.pointerType === 'mouse' && point(event)} onFocus={point}>
          <ul className="over-pages">
            {list.map(({ id, big, small }) => (
              <li key={id}>
                <a href={`#${id}`} data-page={id} data-on={pages[shown]?.id === id || undefined} onClick={leave}>
                  <b>{big}</b> <span>{small}</span>
                </a>
              </li>
            ))}
            <li>
              {home
                ? <AppLink to="/beyond-work" onClick={leave}><b>Beyond work</b> <span>Stories, music, everyday life</span></AppLink>
                : <AppLink to="/" onClick={leave}><b>The portfolio</b> <span>Back to the work</span></AppLink>}
            </li>
          </ul>
          <div className="over-facts">
            {workExperience.map((job) => (
              <p key={job.company}>
                <b>{job.company}</b>, {dated(job.date)}
                {job.roles.map((role) => <span key={role.title}>{role.title}, {dated(role.date)}. Promoted from {dated(role.promotedFrom)}</span>)}
              </p>
            ))}
            <p className="over-links">
              <Out href={RESUME}>Resume</Out>
              {SOCIALS.map(({ label, href }) => <Out key={label} href={href}>{label}</Out>)}
            </p>
            <p className="over-views">
              {plain
                ? <button type="button" className="go line" onClick={() => turn(false)}>Show the blocks</button>
                : mode !== 'flat' && <button type="button" className="go line" onClick={() => turn(true)}>Read it all on one page</button>}
              {mode === 'on' && !stage?.stuck && <button type="button" className="go line" aria-pressed={less} onClick={() => quieten(!less)}>Less motion</button>}
            </p>
          </div>
        </div>
        <div className="bar over-bar"><div className="bar-end"><Lamp /><button type="button" className="menu" onClick={onClose}>Close</button></div></div>
      </div>
    </div>
  );
}
