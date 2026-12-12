// Every route's <head>: one list, read by the app at runtime (App.jsx, on each navigation) and
// by the build (vite.config.mjs writes index.html for "/" and a copy per other route, so a
// direct visit or a link preview gets the right tags before any script runs).

export const SITE = 'https://arihant416.vercel.app';

const HOME_DESCRIPTION = 'Senior Backend Engineer building the shared infrastructure behind 200+ production APIs: health-aware routing, distributed session coordination, and environment-driven multi-region failover for 7M+ daily requests.';

export const ROUTES = [
  {
    path: '/',
    title: 'Arihant Jain · Senior Backend Engineer · Platform Infrastructure',
    socialTitle: 'Arihant Jain · Senior Backend Engineer',
    description: HOME_DESCRIPTION,
    image: `${SITE}/og-image.png`,
    imageAlt: 'Arihant Jain, Senior Backend Engineer: I build the platform behind 200+ production APIs. 99.9%+ platform availability, 7M+ daily requests, −55% vendor spend across 12 flagship APIs.',
  },
  {
    path: '/beyond-work',
    title: 'Beyond Work | Arihant Jain',
    description: 'The stories, anime, music, and everyday life Arihant Jain returns to away from backend engineering.',
    image: `${SITE}/og-beyond-work.png`,
    imageAlt: 'Beyond Work: stories Arihant Jain keeps coming back to',
  },
];

// Unknown paths render the home page (App.jsx), so they take its head too.
export const routeFor = (pathname) => ROUTES.find((route) => route.path === pathname) ?? ROUTES[0];

// The tags one route sets: the title, the canonical URL and [attribute, key, content] metas.
export function headFor(route) {
  const url = `${SITE}${route.path}`;
  const social = route.socialTitle ?? route.title;
  return {
    title: route.title,
    canonical: url,
    meta: [
      ['name', 'description', route.description],
      ['property', 'og:title', social],
      ['property', 'og:description', route.description],
      ['property', 'og:url', url],
      ['property', 'og:image', route.image],
      ['property', 'og:image:alt', route.imageAlt],
      ['name', 'twitter:title', social],
      ['name', 'twitter:description', route.description],
      ['name', 'twitter:url', url],
      ['name', 'twitter:image', route.image],
      ['name', 'twitter:image:alt', route.imageAlt],
    ],
  };
}

// Runtime: write a route's head into the live document (each navigation, back and forward).
export function applyHead(doc, route) {
  const head = headFor(route);
  doc.title = head.title;
  doc.querySelector('link[rel="canonical"]')?.setAttribute('href', head.canonical);
  for (const [attr, key, content] of head.meta) {
    doc.querySelector(`meta[${attr}="${key}"]`)?.setAttribute('content', content);
  }
}
