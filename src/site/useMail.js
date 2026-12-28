import { useEffect, useRef, useState } from 'react';
import { EMAIL_DOMAIN, EMAIL_SUBJECT, EMAIL_USER } from '../data/contact';

// The address is joined only when someone asks for it (data/contact.js): a bot reading the page
// finds no address. The click opens the visitor's mail app as a plain mailto link would, and
// also copies the address, for anyone whose machine has no mail app set up. A failed copy
// stays silent: the mail app still opens.
const COPIED_MS = 2000;

export function useMail() {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; clearTimeout(timer.current); };
  }, []);
  const write = () => {
    const address = `${EMAIL_USER}@${EMAIL_DOMAIN}`;
    const done = () => {
      if (!mounted.current) return;
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    };
    try { navigator.clipboard?.writeText?.(address)?.then(done).catch(() => {}); } catch { /* Clipboard support is optional. */ }
    window.location.href = `mailto:${address}?subject=${encodeURIComponent(EMAIL_SUBJECT)}`;
  };
  return { copied, write };
}

// The time in New Delhi, always five and a half hours ahead of UTC, and how that differs from the
// visitor's own. It changes with the minute, not up to half a minute later.
const read = () => {
  const now = new Date(), gap = 330 + now.getTimezoneOffset(), far = Math.abs(gap), hours = Math.floor(far / 60);
  const long = far < 60 ? `${far} minutes` : `${hours}${['', '¼', '½', '¾'][Math.round((far % 60) / 15) % 4]} ${far === 60 ? 'hour' : 'hours'}`;
  return { time: new Date(now.getTime() + 330 * 60e3).toISOString().slice(11, 16), gap: gap ? `${long} ${gap > 0 ? 'ahead of' : 'behind'} you` : 'the same as yours' };
};
export function useDelhi() {
  const [now, setNow] = useState(read);
  useEffect(() => {
    let id = 0;
    const next = () => { id = window.setTimeout(() => { setNow(read()); next(); }, 60_050 - (Date.now() % 60_000)); };
    next();
    return () => window.clearTimeout(id);
  }, []);
  return now;
}
