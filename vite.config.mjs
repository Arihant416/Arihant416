import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { ROUTES, headFor } from './src/routes.js';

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

// index.html takes the home route's head (dev and build); every other route gets its own copy
// of the built index.html, so a direct visit or a link preview has the right tags without JS.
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
      return withHead(html, home);
    },
    async closeBundle() {
      if (!build) return;
      const base = await readFile(resolve(outDir, 'index.html'), 'utf8');
      await Promise.all(others.map(async (route) => {
        const dir = resolve(outDir, route.path.slice(1));
        await mkdir(dir, { recursive: true });
        await writeFile(resolve(dir, 'index.html'), withHead(base, route));
      }));
    },
  };
}

export default defineConfig({
  plugins: [react(), staticRoutes()],
});
