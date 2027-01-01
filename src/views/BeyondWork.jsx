import { Fragment, useState } from 'react';
import { FiArrowUpRight, FiSearch } from 'react-icons/fi';
import { favorites, filmNotes, nowNotes, watchArchive } from '../data/beyondWork';
import Beach from '../photo/Beach';
import { Out, Section } from '../site/Section';

const Poster = ({ image, eager }) => <img src={image} alt="" width="360" height="506" loading={eager ? undefined : 'lazy'} decoding="async" />;

// A rewatch: its poster, and what he says about it, in full.
const Rewatch = ({ item: { title, image, signal, note }, level: Title, eager }) => (
  <article className="rewatch">
    <Poster image={image} eager={eager} />
    <div className="m">
      <Title>{title}</Title>
      <p className="small">{signal}</p>
      <p>{note}</p>
    </div>
  </article>
);

function Watchlist() {
  const [query, setQuery] = useState('');
  const filter = query.trim().toLowerCase();
  const hits = watchArchive.filter(({ title }) => title.toLowerCase().includes(filter)), count = hits.length;
  return (
    <Section id="watchlist" className="shelf">
      <div className="shelf-head">
        <h2 className="m">The wider shelf.</h2>
        <p className="small" role="status">{filter ? (count ? `${count} matching ${count === 1 ? 'title' : 'titles'}` : 'No titles match your search.') : `All ${count} titles`}</p>
        <label className="search">
          <FiSearch aria-hidden="true" />
          <span className="sr-only">Search the watchlist</span>
          <input id="find" type="search" placeholder="Find a title" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      </div>
      <ul className="posters">{hits.map(({ title, image }) => <li key={title}><Poster image={image} /><span>{title}</span></li>)}</ul>
      <p className="small">Poster artwork via <Out href="https://www.tvmaze.com/api">TVMaze</Out>.</p>
    </Section>
  );
}

const Three = ({ children }) => <div className="three">{children}</div>;

export default function BeyondWork() {
  return (
    <main id="main" tabIndex={-1} className="beyond">
      <Section id="top" className="shore">
        <Beach eager />
        <div className="sand">
          <div><p className="over">Beyond Work</p><h1>Stories I keep coming back&nbsp;to.</h1></div>
          <div>
            <p className="lead">Give me a slow-burn mystery, a good sports anime, or an action K-drama. I’m usually halfway through a rewatch before I pick something new.</p>
            <p><a href="#watchlist">Browse my watchlist</a></p>
          </div>
        </div>
      </Section>

      <section className="leaf" aria-label="Favourites">
        <div className="firsts">{favorites.slice(0, 3).map((item) => <Rewatch key={item.title} item={item} level="h2" />)}</div>
      </section>

      <Section id="rotation" className="leaf">
        <h2 className="m">Still in rotation.</h2>
        <div className="rest">{favorites.slice(3).map((item) => <Rewatch key={item.title} item={item} level="h3" />)}</div>
      </Section>

      <Watchlist />

      <Section id="films" className="leaf">
        <h2 className="m">Films I go back to.</h2>
        <Three>{filmNotes.map(({ title, films, note }) => <article key={title} className="m"><p className="small">{title}</p><h3>{films.split(' · ').map((name, i) => <Fragment key={name}>{i > 0 && ' · '}<span className="dates">{name}</span></Fragment>)}</h3><p>{note}</p></article>)}</Three>
      </Section>

      <Section id="off-screen" className="leaf pair">
        <h2 className="m">Away from the screen.</h2>
        <div className="m"><p className="over">Fatherhood</p><h3>Most of life outside work is being a dad.</h3><p className="lead">Working remotely lets me stay close to the everyday moments. I value that more than any hobby.</p></div>
      </Section>

      <Section id="music" className="leaf pair">
        <div className="m"><p className="over">Music</p><h2>I used to front a college band.</h2></div>
        <div className="m">
          <p className="lead">Rock still feels like home: Radiohead, Creed, Green Day, Linkin Park, and The Beatles. Indian indie is just as personal, especially Mohan Kannan’s voice, Agnee, and Euphoria. Maaeri and Mehfuz are permanent favourites.</p>
          <p className="acts"><Out className="go line" href="https://instagram.com/arihantsings">@arihantsings<FiArrowUpRight aria-hidden="true" /></Out></p>
        </div>
      </Section>

      <Section id="now" className="leaf">
        <h2 className="m">Right now</h2>
        <Three>{nowNotes.map(({ label, title, note }) => <article key={label} className="m"><p className="small">{label}</p><h3>{title}</h3><p>{note}</p></article>)}</Three>
      </Section>
    </main>
  );
}
