// Motion is a courtesy: none under reduced motion or forced colours, and none on low-end
// devices or Save-Data, where the page should simply be there.
export const motionOk = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return false;
  if (navigator.connection?.saveData) return false;
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return false;
  return typeof window.IntersectionObserver === 'function';
};
