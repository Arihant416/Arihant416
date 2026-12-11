// The element id a URL fragment points at, or '' when there is none or it can't be decoded.
// decodeURIComponent throws on a malformed escape ("#%", "#%E0%A4%A"); thrown inside the first
// render's effect, that unmounted the whole app and left the page blank. A fragment that
// can't be decoded is treated as no fragment: the homepage simply stays at the top.
export function hashTarget(hash) {
  const raw = (hash ?? '').replace(/^#/, '');
  if (!raw) return '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return '';
  }
}
