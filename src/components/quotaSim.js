// The quota-meter decision path, as plain state (no React), so tools/checks/quota.mjs can run
// the same code the console runs. The real engine does this inside one atomic Redis Lua script.
export const LIMIT = 3;
export const BATCH = 4;
export const HISTORY = 4;

// State keeps only the last key, its decision and its cost (requests it asked for).
// `seq` numbers log rows so React keys stay unique and updaters stay pure.
export const initial = { usage: 0, n: 0, seq: 0, last: null, path: '', log: [], msg: '' };
const keyFor = (n) => `req-${String(n).padStart(2, '0')}`;

export function decide(state, cost) {
  const n = state.n + 1;
  const key = keyFor(n);
  // All-or-nothing: the whole request (or batch) fits, or nothing is deducted.
  const allow = state.usage + cost <= LIMIT;
  const usage = allow ? state.usage + cost : state.usage;
  const decision = allow ? 'ALLOW' : 'DENY';
  const kind = cost > 1 ? `batch ×${cost}` : 'new';
  const note = allow
    ? `deducted ${cost} · usage ${usage}/${LIMIT}`
    : `${cost > 1 ? 'all-or-nothing · ' : ''}usage unchanged at ${usage}/${LIMIT}`;
  return {
    ...state,
    n,
    seq: state.seq + 1,
    usage,
    last: { key, decision, cost },
    path: allow ? 'allow' : 'deny',
    msg: '',
    log: [{ id: state.seq + 1, key, kind, result: decision, note, tone: allow ? 'ok' : 'bad' }, ...state.log].slice(0, HISTORY),
  };
}

export function retry(state) {
  if (!state.last) return { ...state, path: '', msg: 'Nothing to retry yet. Send a request first.' };
  return {
    ...state,
    path: 'replay',
    msg: '',
    seq: state.seq + 1,
    log: [{
      id: state.seq + 1,
      key: state.last.key,
      kind: 'retry',
      result: `REPLAY ${state.last.decision}`,
      note: `saved decision returned · usage unchanged at ${state.usage}/${LIMIT}`,
      tone: 'neutral',
    }, ...state.log].slice(0, HISTORY),
  };
}

// The one status line under the controls: short enough for two lines in a phone's console.
export function describe(state) {
  const { usage, path, last } = state;
  const batchTag = last && last.cost > 1 ? ` · batch ×${last.cost}` : '';
  if (path === 'allow') return { tone: 'ok', text: `ALLOW · ${last.key}${batchTag} · deducted ${last.cost} · ${usage}/${LIMIT} used` };
  if (path === 'deny') return { tone: 'bad', text: `DENY · ${last.key}${batchTag} · ${last.cost > 1 ? 'all-or-nothing · ' : ''}still ${usage}/${LIMIT}` };
  if (path === 'replay') return { tone: 'neutral', text: `REPLAY · ${last.key} → saved ${last.decision} · nothing deducted` };
  return { tone: 'idle', text: state.msg || `Ready · ${usage}/${LIMIT} used · press Send request` };
}
