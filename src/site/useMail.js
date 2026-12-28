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

const delhi = () => new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date());
export function useDelhiTime() {
  const [time, setTime] = useState(delhi);
  useEffect(() => {
    const id = window.setInterval(() => setTime(delhi()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return time;
}
