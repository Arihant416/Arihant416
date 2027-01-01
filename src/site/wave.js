// From one page to the other: a wave comes up over the page that goes, and slides back from the one that is
// there now. It is the surf of the beach at the end of both of them, cut out (public/photo/CREDITS.txt).
const SRC = `${import.meta.env.BASE_URL}photo/wave.webp`;
const UNDER = 'translateY(calc(100lvh + 1rem))', OVER = 'translateY(calc(var(--surf) * -1))';
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
let image = null, over = false;

export const fetchWave = () => { if (!image) { image = new Image(); image.src = SRC; } return image.decode(); };

// The new page is worth showing once its photograph moves, or is known not to; but nobody waits long for it.
const there = async () => {
  for (const end = performance.now() + 1200; performance.now() < end; await wait(40)) if (document.querySelector('.heaven, .shore .live')?.dataset.live) return;
};

// `swap` changes the page, at once. Without the picture, or with a wave on its way already, that is all.
export async function wash(swap) {
  if (!over) await Promise.race([fetchWave().catch(() => {}), wait(300)]);
  if (over || !image.naturalWidth) { swap(); return; }
  const wave = document.createElement('div'), run = (from, to, duration, easing) => wave.animate([{ transform: from }, { transform: to }], { duration, easing, fill: 'forwards' }).finished;
  over = true;
  wave.className = 'wave';
  wave.setAttribute('aria-hidden', 'true');
  document.body.append(wave);
  try {
    await run(UNDER, OVER, 620, 'cubic-bezier(.32, .12, .24, 1)');
    swap();
    await there();
    await run(OVER, UNDER, 900, 'cubic-bezier(.62, 0, .5, 1)');
  } finally { wave.remove(); over = false; }
}
