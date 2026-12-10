import { useCallback } from 'react';
import { pourStore, usePour } from './pourStore';

// The prototype's FILL readout, in the header: a small glass and the level in percent.
// It is decoration (the scroll position is not information), so it is hidden from assistive
// tech. On iOS, where tilt needs a permission that only a tap can ask for, it becomes a
// real button with a visible "Tilt" label until the visitor has answered.
export default function PourGauge() {
  const { live, tilt } = usePour();

  const rootRef = useCallback((root) => {
    if (!root) {
      pourStore.gauge = null;
      return;
    }
    pourStore.gauge = { root, value: root.querySelector('.pour-gauge__value') };
    pourStore.writeGauge?.();
  }, []);

  if (!live) return null;

  const readout = (
    <>
      <span className="pour-gauge__glass" aria-hidden="true"><i /></span>
      <span className="pour-gauge__value" aria-hidden="true">006%</span>
    </>
  );

  if (tilt === 'ask') {
    return (
      <button
        key="ask"
        ref={rootRef}
        type="button"
        className="pour-gauge"
        onClick={() => pourStore.requestTilt?.()}
        aria-label="Tilt the water with your phone"
      >
        {readout}
        <span className="pour-gauge__tilt" aria-hidden="true">Tilt</span>
      </button>
    );
  }

  return (
    <span key="readout" ref={rootRef} className="pour-gauge" aria-hidden="true">
      {readout}
    </span>
  );
}
