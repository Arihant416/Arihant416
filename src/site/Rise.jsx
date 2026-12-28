import { Fragment } from 'react';

// Large type whose letters stand up one after another as its page comes in, the way the
// dominoes do (blocks.css, .ch). Readers and search get the plain text.
export default function Rise({ text, from = 0 }) {
  let i = from;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, w) => (
          <Fragment key={w}>
            {w > 0 && ' '}
            <span className="word">
              {[...word].map((ch, k) => <span key={k} className="ch" style={{ '--i': i++ }}>{ch}</span>)}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}
