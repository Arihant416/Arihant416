import { useState } from 'react';
import { BATCH, HISTORY, LIMIT, decide, describe, initial, retry } from './quotaSim';

// An in-browser illustration of the quota-meter decision path (logic in quotaSim.js).
// The console keeps one height whatever you press: the status line reserves two lines, and the
// history sits behind a closed disclosure, so a press never pushes the page down.
export default function QuotaDemo({ flow }) {
  const [state, setState] = useState(initial);
  const { usage, path } = state;

  const send = () => setState((s) => decide(s, 1));
  const batch = () => setState((s) => decide(s, BATCH));
  const reset = () => setState(initial);
  const replay = () => setState(retry);

  const { tone, text } = describe(state);
  // The highlighted path is the response to a control, so it uses the control colour.
  const ran = path === 'allow' || path === 'deny';
  const on = (cond) => (cond ? 'is-on' : '');
  const count = state.log.length;

  return (
    <div className="demo">
      <div className="demo-top">
        <p className="demo-ask">
          Can you charge the same request twice?
          <span>Retry a request, or send two batches to see the limit.</span>
        </p>
        <p className="meter">
          <span className="meter-label">Limit {LIMIT}</span>
          <span className="meter-cells" aria-hidden="true">
            {Array.from({ length: LIMIT }, (_, i) => <i key={i} className={i < usage ? 'is-used' : ''} />)}
          </span>
          <span className="meter-count">{usage} / {LIMIT} used</span>
        </p>
      </div>

      <div className="demo-controls">
        <button type="button" className="ctl ctl--primary" onClick={send}>Send request</button>
        <button type="button" className="ctl" onClick={replay}>Retry same key</button>
        <button type="button" className="ctl" onClick={batch}>Send batch of {BATCH}</button>
      </div>

      <div className="demo-status">
        {/* The visible line is keyed so each result replays its tick; the status line beside it
            stays mounted, so screen readers hear every result (Astra P3-03). */}
        <p key={state.seq} className={`demo-result tone-${tone}`} aria-hidden="true">{text}</p>
        <p className="sr-only" role="status" aria-live="polite">{text}</p>
        <button type="button" className="ctl ctl--quiet" onClick={reset}>Reset</button>
      </div>

      <figure className="lua-flow" aria-labelledby="lua-flow-title">
        <figcaption id="lua-flow-title" className="lua-title">{flow.title}</figcaption>
        <ol className="lua-flow-steps">
          <li className="lua-start" aria-hidden="true" />
          <li className="lua-exit-row">
            <span className={`lua-node lua-node--exit ${on(path === 'replay')}`}>{flow.replay}</span>
          </li>
          <li className="lua-label">no, new key ↓</li>
          <li className={`lua-node ${on(ran)}`}>{flow.load}</li>
          <li className="lua-branches">
            <ul>
              <li className={`lua-node ${on(path === 'allow')}`}>{flow.branches[0]}</li>
              <li className={`lua-node ${on(path === 'deny')}`}>{flow.branches[1]}</li>
            </ul>
          </li>
          <li className={`lua-node lua-node--save ${on(ran)}`}>{flow.save}</li>
        </ol>
      </figure>

      <details className="demo-history">
        <summary>
          Last {HISTORY} decisions <span>{count ? `(${count})` : '(none yet)'}</span>
        </summary>
        {count > 0 && (
          <ol className="demo-log" aria-label={`Last ${HISTORY} decisions`}>
            {state.log.map((entry) => (
              <li key={entry.id} className={`tone-${entry.tone}`}>
                <span>{entry.key}</span>
                <span>{entry.kind}</span>
                <b>{entry.result}</b>
                <span className="demo-log-note">{entry.note}</span>
              </li>
            ))}
          </ol>
        )}
      </details>

      <p className="demo-note">Runs in your browser. The engine does this inside one atomic Redis Lua script.</p>
    </div>
  );
}
