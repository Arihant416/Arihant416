import { Fragment } from 'react';

// The hero headline. Only the short phrase "200+ production APIs" is split word → letter
// so its letters turn toward the lamp; the rest of the sentence is plain text. (An audit
// found the whole animated sentence cost 66px of height at 1440 for an effect visitors
// barely notice; one phrase keeps the idea and the layout.)
// - Rendered in the first commit with no reveal, so it still paints with the first
//   frame. LCP stays on this <h1>: Chrome attributes the letters' text to the heading
//   (checked with a PerformanceObserver: the entry's element is the H1).
// - Screen readers get the sentence exactly once, from the visually hidden copy; the
//   letters are aria-hidden. Words are nowrap inline-blocks separated by real spaces,
//   so the line still wraps by word (and text-wrap: balance still applies).
const LEAD = 'I build the platform behind';
const EMPHASIS = '200+ production APIs';
const TAIL = '.';

function Letters({ text }) {
  return text.split(' ').map((word, index) => (
    <Fragment key={index}>
      {index > 0 && ' '}
      <span className="ft-w">
        {Array.from(word, (char, at) => <span className="ft-l" key={at}>{char}</span>)}
      </span>
    </Fragment>
  ));
}

export default function FollowHeadline({ titleRef }) {
  return (
    <h1 ref={titleRef} className="hero-title ft-title">
      <span className="sr-only">{LEAD} <em>{EMPHASIS}</em>{TAIL}</span>
      <span className="ft-vis" aria-hidden="true">
        {LEAD} <em><Letters text={EMPHASIS} /></em>{TAIL}
      </span>
    </h1>
  );
}
