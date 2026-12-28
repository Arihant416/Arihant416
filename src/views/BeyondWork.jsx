import { Fragment, useEffect, useRef, useState } from 'react';
import { FiArrowUpRight, FiSearch } from 'react-icons/fi';
import AppLink from '../components/AppLink';
import { favorites, filmNotes, nowNotes, watchArchive } from '../data/beyondWork';
import { BEYOND } from '../pagesBeyond';
import Page, { Out } from '../site/Page';
import { usePages, useStage } from '../site/Stage';
import { scenes } from '../stage/beyond.js';

const def = Object.fromEntries(BEYOND.map((page) => [page.id, page]));
const featured = favorites.slice(0, 3);
const others = favorites.slice(3);
const FACES = [2, 3, 28]; // the screen is wide and the posters are tall: how far down each one is cut

// Chips that choose a story, and what he says about it. The set on the stage follows.
function Picker({ items, label, selected, onSelect }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {items.map(({ title }, i) => (
        <button key={title} type="button" aria-pressed={selected === i} onClick={() => onSelect(i)}>{title}</button>
      ))}
    </div>
  );
}

function Notes({ items, selected, level: Title = 'h2' }) {
  return (
    <div className="stories" aria-live="polite" aria-atomic="true">
      {items.map(({ title, signal, note }, i) => (
        <div key={title} data-on={i === selected || undefined} aria-hidden={i === selected ? undefined : true}>
          <p className="cap">{signal}</p>
          <Title className="name">{title}</Title>
          <p className="say">{note}</p>
        </div>
      ))}
    </div>
  );
}

// Three columns. On a phone they are cards you swipe along, and there the row takes the keyboard's
// focus too, so that the arrow keys can move it.
function Trio({ children }) {
  const row = useRef(null);
  const [slides, setSlides] = useState(false);
  useEffect(() => {
    const look = () => setSlides(row.current.scrollWidth > row.current.clientWidth + 2);
    const watch = new ResizeObserver(look);
    look();
    watch.observe(row.current);
    return () => watch.disconnect();
  }, []);
  return <div ref={row} className="trio" tabIndex={slides ? 0 : undefined} role={slides ? 'group' : undefined} aria-label={slides ? 'Three notes, side by side' : undefined}>{children}</div>;
}

function Cinema() {
  const [selected, setSelected] = useState(0);
  return (
    <Page
      def={def.top} lay="cinema" label="Rewatches"
      head={<><p className="cat"><b>Beyond Work</b></p><h1 className="ask">Stories I keep coming back&nbsp;to.</h1></>}
      floor={(
        <div className="screen" data-tag="screen" aria-hidden="true">
          {featured.map(({ title, image }, i) => (
            <div key={title} data-on={i === selected || undefined}>
              <img src={image} alt="" width="360" height="506" decoding="async" fetchPriority={i ? 'low' : 'high'} style={{ objectPosition: `50% ${FACES[i]}%` }} />
            </div>
          ))}
        </div>
      )}
    >
      <p className="say">Give me a slow-burn mystery, a good sports anime, or an action K-drama. I’m usually halfway through a rewatch before I pick something new.</p>
      <Picker items={featured} label="Choose a favourite rewatch" selected={selected} onSelect={setSelected} />
      <Notes items={featured} selected={selected} />
      <p><a className="plain" href="#watchlist">Browse my watchlist</a></p>
    </Page>
  );
}

function Rotation() {
  const { stage } = useStage();
  const [selected, setSelected] = useState(0);
  const show = (i) => { setSelected(i); stage?.tell('table', { show: i }); };
  return (
    <Page
      def={def.rotation} lay="rotation" label="Still in rotation" head={<h2 className="ask">Still in rotation.</h2>}
      pins={<div className="cards3" aria-hidden="true">{others.map(({ title, image }, i) => <img key={title} data-tag={`p${i}`} className="standing" src={image} alt="" width="360" height="506" loading="lazy" decoding="async" fetchPriority="low" onClick={() => show(i)} />)}</div>}
    >
      <Picker items={others} label="Bring one to the front" selected={selected} onSelect={show} />
      <Notes items={others} selected={selected} level="h3" />
    </Page>
  );
}

function Watchlist() {
  const { stage, mode, current } = useStage();
  const [query, setQuery] = useState('');
  const [close, setClose] = useState(false); // the posters load when the shelf is the next page
  if (!close && (current > 0 || mode === 'flat')) setClose(true);
  const [near, setNear] = useState(-1);
  const track = useRef(null);
  const filter = query.trim().toLowerCase();
  const hits = watchArchive.map(({ title }) => title.toLowerCase().includes(filter));
  const count = hits.filter(Boolean).length;

  useEffect(() => {
    stage?.tell('shelf', { found: hits.map((hit, i) => (filter ? (hit ? 1 : -1) : i === near ? 0.6 : 0)) });
    const first = hits.indexOf(true), el = track.current;
    if (filter && first >= 0 && el && el.scrollWidth > el.clientWidth) el.scrollTo({ left: ((first % 11) / 10) * (el.scrollWidth - el.clientWidth), behavior: 'smooth' });
    // The hits follow from the filter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, filter, near]);

  const onScroll = (event) => { const el = event.currentTarget; stage?.tell('shelf', { pan: el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth) }); };

  return (
    <Page
      def={def.watchlist} lay="shelf" label="Watchlist" head={<h2 className="ask">The wider shelf.</h2>}
      pins={(
        <>
          <ul className="wall" id="watchlist-posters">
            {watchArchive.map(({ title, image }, i) => (
              <li key={title} data-tag={`t${i}`} data-miss={(filter && !hits[i]) || undefined} onPointerEnter={(event) => event.pointerType === 'mouse' && setNear(i)} onPointerLeave={() => setNear(-1)}>
                <img src={close ? image : undefined} alt="" width="360" height="506" loading="lazy" decoding="async" />
                <span className="sr-only">{title}</span>
              </li>
            ))}
          </ul>
          {mode === 'on' && <div className="along" ref={track} onScroll={onScroll} aria-hidden="true"><i /></div>}
        </>
      )}
    >
      <label className="search">
        <FiSearch aria-hidden="true" />
        <span className="sr-only">Search the watchlist</span>
        <input type="search" placeholder="Find a title" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <p className="cap" role="status">{filter ? (count ? `${count} matching ${count === 1 ? 'title' : 'titles'}` : 'No titles match your search.') : near >= 0 ? watchArchive[near].title : `All ${watchArchive.length} titles`}</p>
      <p className="cap credit">Poster artwork via <Out href="https://www.tvmaze.com/api">TVMaze</Out>.</p>
    </Page>
  );
}

export const pages = BEYOND;
export { scenes };
export const list = [
  { id: 'top', big: 'Rewatches', small: 'Stories I keep coming back to' },
  { id: 'rotation', big: 'Still in rotation', small: others.map(({ title }) => title).join(', ') },
  { id: 'watchlist', big: 'The wider shelf', small: `${watchArchive.length} titles` },
  { id: 'films', big: 'Films', small: 'The ones I go back to' },
  { id: 'off-screen', big: 'Away from the screen', small: 'Fatherhood' },
  { id: 'music', big: 'Music', small: 'I used to front a college band' },
  { id: 'now', big: 'Right now', small: 'Reading, exploring, thinking about' },
];
export const names = Object.fromEntries(list.map(({ id, big }) => [id, big]));

export default function BeyondWork({ start }) {
  usePages(BEYOND, { start, scenes });
  return (
    <main id="main" tabIndex={-1}>
      <Cinema />
      <Rotation />
      <Watchlist />

      <Page def={def.films} lay="three" label="Films I go back to" head={<h2 className="ask">Films I go back to.</h2>}>
        <Trio>
          {filmNotes.map(({ title, films, note }) => (
            <article key={title}>
              <p className="cap">{title}</p>
              <h3 className="name">{films.split(' · ').map((name, i) => <Fragment key={name}>{i > 0 && ' · '}<span className="film">{name}</span></Fragment>)}</h3>
              <p className="say">{note}</p>
            </article>
          ))}
        </Trio>
      </Page>

      <Page def={def['off-screen']} label="Away from the screen" head={<h2 className="ask">Away from the screen.</h2>}>
        <p className="cap">Fatherhood</p>
        <h3 className="name">Most of life outside work is being a dad.</h3>
        <p className="say">Working remotely lets me stay close to the everyday moments. I value that more than any hobby.</p>
        <p className="cap play">Tap the train.</p>
      </Page>

      <Page def={def.music} label="Music" head={<><p className="cat"><b>Music</b></p><h2 className="ask">I used to front a college band.</h2></>}>
        <p className="say">Rock still feels like home: Radiohead, Creed, Green Day, Linkin Park, and The Beatles. Indian indie is just as personal, especially Mohan Kannan’s voice, Agnee, and Euphoria. Maaeri and Mehfuz are permanent favourites.</p>
        <p className="acts"><Out className="go" href="https://instagram.com/arihantsings">@arihantsings<FiArrowUpRight aria-hidden="true" /></Out></p>
      </Page>

      <Page def={def.now} lay="three" label="Right now" head={<h2 className="ask">Right now</h2>}>
        <Trio>
          {nowNotes.map(({ label, title, note }) => (
            <article key={label}>
              <p className="cap">{label}</p>
              <h3 className="name">{title}</h3>
              <p className="say">{note}</p>
            </article>
          ))}
        </Trio>
        <p className="cap ends"><span>&copy; {new Date().getFullYear()} Arihant Jain</span> <AppLink to="/" className="plain">Return to the portfolio</AppLink></p>
      </Page>
    </main>
  );
}
