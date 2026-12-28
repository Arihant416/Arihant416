// Contact details, shared by the contact page, the footer and the no-JavaScript text page
// (src/fallback.js).
// The address is never written whole into the page (Arihant, Dec 12: "I'd avoid sharing
// email"): the "Drop an email" button joins these two parts on click, and the text page spells
// it out as "name at domain". tools/checks/fallback.mjs asserts the whole address never ships
// in the HTML.
export const EMAIL_USER = 'arihantjain416';
export const EMAIL_DOMAIN = 'gmail.com';
export const EMAIL_SUBJECT = 'Hello Arihant';

export const RESUME = 'https://arihant416.github.io/resume/index.pdf';

export const SOCIALS = [
  { label: 'LinkedIn', href: 'https://linkedin.com/in/arihant416' },
  { label: 'GitHub', href: 'https://github.com/Arihant416' },
  { label: 'X', href: 'https://x.com/Arihant2302' },
  { label: 'Instagram', href: 'https://instagram.com/arihannnt' },
];

export const SOURCE = 'https://github.com/Arihant416/Arihant416';

// The contact card's heading and line: the other half of the hero's hiring status. Wording is
// Arihant's (Dec 12, board option A).
export const CONTACT_TITLE = "Hiring backend engineers? Let's talk!";
export const CONTACT_DEK = "I'm open to backend and platform roles. Drop me an email; it's the quickest way to reach me.";

export const PLACE = 'New Delhi · IST';

export const OFF_THE_CLOCK = 'Haikyu!!, Bleach, and a lot of alt-rock (Creed, Linkin Park, Radiohead, Nirvana).';
