// Content below the hero no longer fades up on scroll: the tide is the page's one moving
// thing, and text that is simply there reads as more confident than text that performs.
// Kept as a function so the call sites (and a later decision to bring motion back) stay put.
// eslint-disable-next-line no-unused-vars
export const itemIn = (index = 0, shouldReduceMotion = false) => ({ initial: false });
