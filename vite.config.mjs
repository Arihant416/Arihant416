import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { ROUTES, headFor } from './src/routes.js';
import { FALLBACK_STYLE, fallbackBody, withFallback } from './src/fallback.js';

const escapeAttr = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const setMeta = (html, attr, key, value) => {
  const pattern = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`);
  if (!pattern.test(html)) throw new Error(`static-routes: <meta ${attr}="${key}"> not found in index.html`);
  return html.replace(pattern, `$1${escapeAttr(value)}$2`);
};

const escapeText = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// One route's head written into an HTML document (src/routes.js holds the values).
const withHead = (html, route) => {
  const head = headFor(route);
  let out = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeText(head.title)}</title>`);
  for (const [attr, key, content] of head.meta) out = setMeta(out, attr, key, content);
  const canonical = /(<link\s+rel="canonical"\s+href=")[^"]*(")/;
  if (!canonical.test(out)) throw new Error('static-routes: <link rel="canonical"> not found in index.html');
  return out.replace(canonical, `$1${escapeAttr(head.canonical)}$2`);
};

// Unknown paths: Vercel serves dist/404.html with a 404 status. The site's stylesheet and
// fonts, no app script (so no intro and no home page at a wrong address), noindex.
const notFoundPage = (base) => {
  const css = base.match(/<link rel="stylesheet"[^>]*>/g) ?? [];
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<meta name="color-scheme" content="dark light" />
<link rel="icon" href="/favicon.ico" />
<title>Page not found · Arihant Jain</title>
${css.join('\n')}
${FALLBACK_STYLE}
</head>
<body>
${fallbackBody('/404')}
</body>
</html>
`;
};

// index.html takes the home route's head (dev and build); every other route gets its own copy
// of the built index.html, so a direct visit or a link preview has the right tags without JS.
// Each route's HTML also carries its text page in <noscript> (src/fallback.js), and 404.html
// (served by Vercel for unknown paths) is a small static page with no script.
function staticRoutes() {
  let outDir;
  let build = false;
  const [home, ...others] = ROUTES;
  return {
    name: 'static-routes',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      build = config.command === 'build';
    },
    transformIndexHtml(html) {
      return withFallback(withHead(html, home), home.path);
    },
    async closeBundle() {
      if (!build) return;
      const base = await readFile(resolve(outDir, 'index.html'), 'utf8');
      await Promise.all(others.map(async (route) => {
        const dir = resolve(outDir, route.path.slice(1));
        await mkdir(dir, { recursive: true });
        await writeFile(resolve(dir, 'index.html'), withFallback(withHead(base, route), route.path));
      }));
      await writeFile(resolve(outDir, '404.html'), notFoundPage(base));
    },
  };
}

export default defineConfig({
  plugins: [react(), staticRoutes()],
});
