import { Fragment } from 'react';

// Keep number ranges like "2–3" or "60–70%" on one line (invisible word joiner after the dash).
export const keepRanges = (text) => text.replace(/(\d)–(\d)/g, '$1–\u2060$2');

// Dates stay on one line too: "Apr 2024 – Present", "Mar – Aug 2021".
const DATES = /([A-Z][a-z]{2}(?: \d{4})? – (?:Present|[A-Z][a-z]{2} \d{4}))/;
export const dated = (text) => text.split(DATES).map((part, i) => (i % 2 ? <span key={part} className="dates">{part}</span> : part));

// Renders **key figures** in bold. The data uses ** as the only markup.
export const rich = (text) => keepRanges(text).split('**').map((part, index) => (
  index % 2 === 1 ? <strong key={index}>{part}</strong> : <Fragment key={index}>{part}</Fragment>
));

// Outcomes are strings, or { text, more } when they sit under "More from this role".
export const outcomeText = (outcome) => (typeof outcome === 'string' ? outcome : outcome.text);
