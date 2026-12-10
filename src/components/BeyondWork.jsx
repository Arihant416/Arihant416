import SilkBanner from '../silk/SilkBanner';
import { useEffect, useLayoutEffect, useState } from 'react';
import { FiArrowDown, FiArrowLeft, FiArrowUpRight, FiMoon, FiSearch, FiSun } from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import { favorites, filmNotes, nowNotes, watchArchive } from '../data/beyondWork';
import AppLink from './AppLink';
import './BeyondWork.css';

const rewatchTints = ['#ad754f', '#986344', '#b96b46'];
const featuredRewatches = favorites.slice(0, rewatchTints.length);
const otherRewatches = favorites.slice(rewatchTints.length);
const archivePreviewCount = 6;

function BeyondHeader() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <header className="bw-header">
      <nav className="bw-nav bw-width" aria-label="Beyond Work navigation">
        <AppLink to="/" className="bw-back-link">
          <FiArrowLeft aria-hidden="true" />
          Portfolio
        </AppLink>
        <div className="bw-nav-jumps">
          <a href="#top">Rewatches</a>
          <a href="#watchlist">Watchlist</a>
          <a href="#off-screen">Off screen</a>
        </div>
        <span className="bw-nav-title">Beyond Work</span>
        <button type="button" className="spatial-icon-button" onClick={toggleTheme} aria-label="Toggle theme">
          {isDark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
        </button>
      </nav>
    </header>
  );
}

function RewatchSpotlight() {
  const [selected, setSelected] = useState(0);
  const feature = featuredRewatches[selected];

  return (
    <section className="bw-hero bw-width" id="top" aria-labelledby="beyond-title">
      <div className="bw-hero-copy">
        <p className="bw-kicker">Beyond Work</p>
        <h1 id="beyond-title">Stories I keep <em>coming back&nbsp;to.</em></h1>
        <p className="bw-intro">
          Give me a slow-burn mystery, a good sports anime, or an action K-drama.
          I’m usually halfway through a rewatch before I pick something new.
        </p>
        <div className="bw-rewatch-picker" role="group" aria-label="Choose a favourite rewatch">
          {featuredRewatches.map(({ title }, index) => (
            <button
              type="button"
              key={title}
              aria-pressed={selected === index}
              aria-controls="rewatch-note"
              onClick={() => setSelected(index)}
            >
              {title}
            </button>
          ))}
        </div>
        <a className="bw-jump" href="#watchlist">Browse my watchlist <FiArrowDown aria-hidden="true" /></a>
      </div>

      <figure className="bw-spotlight" style={{ '--bw-poster-tint': rewatchTints[selected] }}>
        <div className="bw-spotlight-stage" aria-hidden="true">
          {featuredRewatches.map(({ title, image }, index) => (
            <img
              key={title}
              src={image}
              alt=""
              width="360"
              height="506"
              decoding="async"
              fetchPriority={index === 0 ? 'high' : 'auto'}
              data-position={(index - selected + featuredRewatches.length) % featuredRewatches.length}
            />
          ))}
        </div>
        <figcaption id="rewatch-note" className="bw-spotlight-note" aria-live="polite" aria-atomic="true">
          <p className="bw-kicker">{feature.signal}</p>
          <h2>{feature.title}</h2>
          <p>{feature.note}</p>
        </figcaption>
      </figure>
    </section>
  );
}

function Watchlist() {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const filter = query.trim().toLowerCase();
  const matches = watchArchive.filter(({ title }) => title.toLowerCase().includes(filter));
  const displayed = filter || expanded ? matches : matches.slice(0, archivePreviewCount);

  return (
    <section className="bw-section bw-width" id="watchlist" aria-labelledby="watchlist-title">
      <header className="bw-section-heading bw-watchlist-heading">
        <h2 id="watchlist-title">The wider shelf.</h2>
        <label className="bw-search">
          <FiSearch aria-hidden="true" />
          <span className="sr-only">Search the watchlist</span>
          <input
            type="search"
            placeholder="Find a title"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </header>

      <p className="sr-only" role="status">
        {filter ? `${matches.length} matching titles` : `Showing ${displayed.length} of ${watchArchive.length} titles`}
      </p>
      <ul className="bw-archive" id="watchlist-posters">
        {displayed.map(({ title, image }) => (
          <li className="bw-archive-item" key={title}>
            <img src={image} alt="" width="360" height="506" loading="lazy" decoding="async" />
            <span>{title}</span>
          </li>
        ))}
      </ul>
      {displayed.length === 0 && <p className="bw-watchlist-empty">No titles match your search.</p>}

      <div className="bw-watchlist-actions">
        {!filter && (
          <button
            type="button"
            className="bw-watchlist-toggle"
            aria-expanded={expanded}
            aria-controls="watchlist-posters"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Show fewer titles' : `Show all ${watchArchive.length} titles`}
            <FiArrowDown aria-hidden="true" />
          </button>
        )}
        <p className="bw-art-credit">
          Poster artwork via <a href="https://www.tvmaze.com/api" target="_blank" rel="noopener noreferrer">TVMaze</a>.
        </p>
      </div>
    </section>
  );
}

export default function BeyondWork() {
  useLayoutEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    target?.scrollIntoView({ behavior: 'instant' });
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    const description = document.querySelector('meta[name="description"]');
    const canonical = document.querySelector('link[rel="canonical"]');
    const previousDescription = description?.getAttribute('content');
    const previousCanonical = canonical?.getAttribute('href');

    document.title = 'Beyond Work | Arihant Jain';
    description?.setAttribute('content', 'The stories, anime, music, and everyday life Arihant Jain returns to away from backend engineering.');
    canonical?.setAttribute('href', 'https://arihant416.vercel.app/beyond-work');

    return () => {
      document.title = previousTitle;
      if (previousDescription) description?.setAttribute('content', previousDescription);
      if (previousCanonical) canonical?.setAttribute('href', previousCanonical);
    };
  }, []);

  return (
    <div className="bw-page">
      <BeyondHeader />
      <main>
        <RewatchSpotlight />

        {/* The full silk banner: on the homepage it is a shallow nameplate; here, where
            visitors have come to explore, it hangs at full length and can be pulled. */}
        <section className="bw-silk bw-width" aria-label="Name banner">
          <SilkBanner variant="full" withIntro={false} />
          <p className="bw-silk-note">Pull the silk. It settles back on its rail.</p>
        </section>

        <section className="bw-section bw-width" aria-labelledby="more-rewatches-title">
          <header className="bw-section-heading">
            <h2 id="more-rewatches-title">Still in rotation.</h2>
          </header>
          <div className="bw-favourites-grid">
            {otherRewatches.map(({ title, image, signal, note }) => (
              <article className="bw-favourite" key={title}>
                <img src={image} alt="" width="360" height="506" loading="lazy" decoding="async" />
                <div>
                  <p className="bw-kicker">{signal}</p>
                  <h3>{title}</h3>
                  <p>{note}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <Watchlist />

        <section className="bw-section bw-width" aria-labelledby="films-title">
          <header className="bw-section-heading">
            <h2 id="films-title">Films I go back to.</h2>
          </header>
          <div className="bw-film-index">
            {filmNotes.map(({ title, films, note }) => (
              <article className="bw-film-row" key={title}>
                <div>
                  <p className="bw-kicker">{title}</p>
                  <h3>{films}</h3>
                </div>
                <p>{note}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bw-section bw-width" id="off-screen" aria-labelledby="off-screen-title">
          <header className="bw-section-heading">
            <h2 id="off-screen-title">Away from the screen.</h2>
          </header>
          <div className="bw-life-grid">
            <article className="bw-life-note">
              <p className="bw-kicker">Fatherhood</p>
              <h3>Most of life outside work is being a dad.</h3>
              <p>Working remotely lets me stay close to the everyday moments. I value that more than any hobby.</p>
            </article>
            <article className="bw-life-note">
              <p className="bw-kicker">Music</p>
              <h3>I used to front a college band.</h3>
              <p>Rock still feels like home: Radiohead, Creed, Green Day, Linkin Park, and The Beatles. Indian indie is just as personal, especially Mohan Kannan’s voice, Agnee, and Euphoria. Maaeri and Mehfuz are permanent favourites.</p>
              <a href="https://instagram.com/arihantsings" target="_blank" rel="noopener noreferrer">
                @arihantsings <FiArrowUpRight aria-hidden="true" />
              </a>
            </article>
          </div>
          <section className="bw-now" aria-labelledby="now-title">
            <h3 id="now-title">Right now</h3>
            <div className="bw-now-grid">
              {nowNotes.map(({ label, title, note }) => (
                <article key={label}>
                  <p className="bw-kicker">{label}</p>
                  <h4>{title}</h4>
                  <p>{note}</p>
                </article>
              ))}
            </div>
          </section>
        </section>
      </main>

      <footer className="bw-footer bw-width">
        <p>&copy; {new Date().getFullYear()} Arihant Jain</p>
        <AppLink to="/">Return to the portfolio <FiArrowUpRight aria-hidden="true" /></AppLink>
      </footer>
    </div>
  );
}
