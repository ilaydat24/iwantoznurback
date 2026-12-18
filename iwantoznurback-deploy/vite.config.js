import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';

/*
 * The security headers Cloudflare will send live in public/_headers. This reads the
 * site-wide block from that file so `npm run preview` serves the page under the very
 * same policy, and a rule that would break the page is caught before it is deployed.
 */
function productionHeaders() {
  const headers = {};
  let inSiteWideBlock = false;
  for (const line of readFileSync('public/_headers', 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      inSiteWideBlock = line.trim() === '/*';
      continue;
    }
    if (!inSiteWideBlock) continue;
    const at = line.indexOf(':');
    headers[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return headers;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // The site's public address, without a trailing slash, e.g. https://example.com
  const siteUrl = (env.VITE_SITE_URL || '').replace(/\/+$/, '');

  return {
    plugins: [
      {
        name: 'homeward-page-meta',
        transformIndexHtml(html) {
          let out = html.replaceAll('%SITE_URL%', siteUrl);
          // Only for the private preview page inside Claude; never part of the public build.
          if (env.PREVIEW_SEARCH_NOTE) {
            out = out.replace('</title>', `</title>\n    <meta name="claude:search" content="${env.PREVIEW_SEARCH_NOTE}" />`);
          }
          return out;
        },
      },
    ],
    build: {
      target: 'es2020',
      // three.js is large by nature; it is split into its own file so it caches separately.
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: { three: ['three'] },
        },
      },
    },
    server: { host: true },
    preview: { host: true, headers: productionHeaders() },
  };
});
