import { useStage } from './Stage';

// Where you are: one small domino a page. The ones behind you are standing.
export default function Rail({ pages, names }) {
  const { mode, current } = useStage();
  if (mode === 'flat') return null;
  return (
    <nav className="rail" aria-label="Pages">
      {pages.map(({ id }, i) => (
        <a key={id} href={`#${id}`} aria-label={names[id]} aria-current={i === current ? 'step' : undefined} data-up={i <= current || undefined}>
          <span aria-hidden="true">{names[id]}</span>
        </a>
      ))}
    </nav>
  );
}
