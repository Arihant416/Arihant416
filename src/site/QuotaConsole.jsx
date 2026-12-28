import { useState } from 'react';
import { BATCH, HISTORY, LIMIT, decide, describe, initial, retry } from '../components/quotaSim';
import { useStage } from './Stage';

// The quota-meter decision path, played by the blocks. quotaSim.js decides; the gate on the
// stage only acts out what it decided.
export default function QuotaConsole({ flow }) {
  const [state, setState] = useState(initial);
  const { stage } = useStage();
  const { usage, path } = state;
  const send = (cost) => {
    const next = decide(state, cost);
    setState(next);
    stage?.tell('gate', { kind: 'send', cost, allow: next.path === 'allow' });
  };
  const again = () => { const next = retry(state); setState(next); if (state.last) stage?.tell('gate', { kind: 'retry' }); };
  const reset = () => { setState(initial); stage?.tell('gate', { kind: 'reset' }); };

  const { tone, text } = describe(state);
  const ran = path === 'allow' || path === 'deny';
  const on = (cond) => cond || undefined;
  const count = state.log.length;

  return (
    <div className="quota" data-own-keys>
      <div className="quota-acts">
        <button type="button" className="go" onClick={() => send(1)}>Send request</button>
        <button type="button" className="go line" onClick={again}>Retry same key</button>
        <button type="button" className="go line" onClick={() => send(BATCH)}>Send batch of {BATCH}</button>
      </div>
      <p className="quota-meter">
        <span>Limit {LIMIT}</span>
        <span className="cells" aria-hidden="true">{Array.from({ length: LIMIT }, (_, i) => <i key={i} data-on={on(i < usage)} />)}</span>
        <span>{usage} / {LIMIT} used</span>
        <button type="button" className="plain" onClick={reset}>Reset</button>
      </p>
      {/* The visible line replays its tick; the status line beside it stays mounted, so screen
          readers hear every result. */}
      <p key={state.seq} className="quota-said" data-tone={tone} aria-hidden="true">{text}</p>
      <p className="sr-only" role="status" aria-live="polite">{text}</p>
      <div className="folds">
        <details>
          <summary>How it decides</summary>
          <p className="fold-title">{flow.title}</p>
          <ol className="flow">
            <li data-on={on(path === 'replay')}>{flow.replay}</li>
            <li data-on={on(ran)}>{flow.load}</li>
            <li data-on={on(path === 'allow')}>{flow.branches[0]}</li>
            <li data-on={on(path === 'deny')}>{flow.branches[1]}</li>
            <li data-on={on(ran)}>{flow.save}</li>
          </ol>
        </details>
        <details>
          <summary>Last {HISTORY} decisions {count ? `(${count})` : '(none yet)'}</summary>
          {count > 0 && (
            <ol className="log" aria-label={`Last ${HISTORY} decisions`}>
              {state.log.map((entry) => <li key={entry.id} data-tone={entry.tone}><b>{entry.result}</b> {entry.key}, {entry.kind}: {entry.note}</li>)}
            </ol>
          )}
        </details>
      </div>
      <p className="cap">Runs in your browser. The engine does this inside one atomic Redis Lua script.</p>
    </div>
  );
}
