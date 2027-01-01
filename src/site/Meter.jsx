import { useEffect, useRef, useState } from 'react';
import { FiArrowUpRight } from 'react-icons/fi';
import { BATCH, HISTORY, LIMIT, decide, describe, initial, retry } from '../components/quotaSim';
import { Out, Section } from './Section';
import { useNight } from './Stories';

// The test, replayed: a sun of 1,000 dots over the sea (src/sky). Only the counts are here.
function Sunrise() {
  const block = useRef(null), granted = useRef(null), denied = useRef(null);
  useNight(({ test, read }) => {
    if (block.current) block.current.style.opacity = read.said.toFixed(3); // they come and go with the sun
    for (const [el, count] of [[granted.current, test.granted], [denied.current, test.denied]]) if (el && el.textContent !== String(count)) el.textContent = count;
  });
  return (
    <div ref={block} className="sunrise night" data-scene="sun">
      <p className="granted"><b ref={granted}>500</b> granted</p>
      <p className="denied"><b ref={denied}>500</b> denied</p>
    </div>
  );
}

// The same decision, one request at a time (components/quotaSim.js), for anyone who wants to try it.
function Console({ flow }) {
  const [state, setState] = useState(initial);
  const { path } = state, { tone, text } = describe(state), count = state.log.length, ran = path === 'allow' || path === 'deny';
  return (
    <div className="console">
      <div>
        <p>Retry with the same key. The decision stays the same, and no extra quota is consumed.</p>
        <p className="acts">
          <button type="button" className="go" onClick={() => setState(decide(state, 1))}>Send request</button>
          <button type="button" className="go line" onClick={() => setState(retry(state))}>Retry same key</button>
          <button type="button" className="go line" onClick={() => setState(decide(state, BATCH))}>Send batch of {BATCH}</button>
          <button type="button" className="plain" onClick={() => setState(initial)}>Reset</button>
        </p>
        {/* The visible line replays its tick; the status line beside it stays mounted, so screen
            readers hear every result. */}
        <p key={state.seq} className="said" data-tone={tone} aria-hidden="true">{text}</p>
        <p className="sr-only" role="status">{text}</p>
        <p className="note">Runs in your browser, with a limit of {LIMIT}. The engine does this inside one atomic Redis Lua script.</p>
      </div>
      <div>
        <h4>{flow.title}</h4>
        <ol className="log">
          {[[flow.replay, path === 'replay'], [flow.load, ran], [flow.branches[0], path === 'allow'], [flow.branches[1], path === 'deny'], [flow.save, ran]].map(([step, on]) => <li key={step} data-on={on || undefined}>{step}</li>)}
        </ol>
        <h4>Last {HISTORY} decisions{count ? '' : ' (none yet)'}</h4>
        <ol className="log" aria-label={`Last ${HISTORY} decisions`}>
          {state.log.map((entry) => <li key={entry.id} data-on><b>{entry.result}</b> {entry.key}, {entry.kind}: {entry.note}</li>)}
        </ol>
      </div>
    </div>
  );
}

export default function Meter({ meter }) {
  const fold = useRef(null);
  // An old link to #quota opens what it points at.
  useEffect(() => {
    const look = () => { if (window.location.hash === '#quota') fold.current.open = true; };
    look();
    window.addEventListener('hashchange', look);
    return () => window.removeEventListener('hashchange', look);
  }, []);
  return (
    <Section id="projects" className="meter">
      <div className="pair night" data-scene="dawn">
        <div>
          <p className="small m">A side project, built in the open</p>
          <h2 className="m">{meter.name.split(/(?=Quota)|(?<=Metering)/).map((part, i) => (i === 1 ? <span key={part} className="dates">{part}</span> : part))}</h2>
        </div>
        <div>
          <p className="lead m">{meter.problem}</p>
          <p className="m">{meter.solution}</p>
          <p className="m">{meter.tested}</p>
          <p className="m"><Out href={meter.url}>View quota-meter on GitHub<FiArrowUpRight aria-hidden="true" /></Out></p>
        </div>
      </div>
      <Sunrise />
      <details id="quota" ref={fold} className="fold">
        <summary><div className="pair m"><h3>Can you charge the same request twice?</h3> <span className="plain">Try it yourself</span></div></summary>
        <Console flow={meter.flow} />
      </details>
    </Section>
  );
}
