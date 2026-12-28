// What a visitor has chosen, kept for the next visit. Where storage is blocked it lasts for this one.
const here = {};
export const kept = (key) => { try { return localStorage.getItem(key); } catch { return here[key] ?? null; } };
export const keep = (key, value) => {
  here[key] = value;
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* blocked */ }
};
