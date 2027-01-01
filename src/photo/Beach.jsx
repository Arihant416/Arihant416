import { SHADER } from './beach';
import Live, { at } from './Live';

const narrow = '(max-aspect-ratio: 3/5)';

// The surf from straight above. At the end of a page (`end`) it lies the other way round: the page runs out
// into the sand, and the sand into the sea.
export default function Beach({ end, eager }) {
  const phone = window.matchMedia(narrow).matches;
  return (
    <Live className={end ? 'beach last' : 'beach'} shader={SHADER} maps={{ shore: at(phone ? 'beach-tall-shore.webp' : 'beach-shore.webp') }} values={() => ({ end: end ? 1 : 0 })}>
      <picture>
        <source media={narrow} type="image/avif" srcSet={`${at('beach-tall-780.avif')} 780w, ${at('beach-tall-1560.avif')} 1560w`} sizes="60svh" />
        <source media={narrow} srcSet={at('beach-tall-780.webp')} />
        <source type="image/avif" srcSet={`${at('beach-1920.avif')} 1920w, ${at('beach-3840.avif')} 3840w`} sizes="100vw" />
        <img src={at('beach-1920.webp')} alt="" width="1920" height="1439" decoding="async" loading={eager ? undefined : 'lazy'} fetchPriority={eager ? 'high' : undefined} />
      </picture>
    </Live>
  );
}
