import { pourStore, usePour } from './pourStore';

// Only on iOS-style browsers, where tilting the water needs a permission that only a tap can
// ask for: a small "Tilt" button in the header until the visitor has answered. The FILL
// percentage readout of the first version is gone: the ink itself already shows how far down
// the page you are, and a number next to the hero's real figures could read as a statistic.
export default function PourGauge() {
  const { live, tilt } = usePour();
  if (!live || tilt !== 'ask') return null;
  return (
    <button
      type="button"
      className="pour-tilt"
      onClick={() => pourStore.requestTilt?.()}
      aria-label="Tilt the water with your phone"
    >
      <span className="pour-tilt__glass" aria-hidden="true"><i /></span>
      <span aria-hidden="true">Tilt</span>
    </button>
  );
}
