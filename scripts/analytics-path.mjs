// Runs before `next build` (npm "prebuild").
// Vercel Web Analytics gives every build its own script and intake paths, which content blockers do not know.
// The pre-rendered pages in public/site are built on a laptop and committed, so they carry the fixed default path.
// On Vercel this script swaps the default tag for the per-build one. Anywhere else, or if Vercel stops passing the
// paths, it changes nothing and the default path /_vercel/insights/script.js keeps counting.
import fs from 'fs';
import path from 'path';

// must stay byte-identical to the tag written by site-src/build.mjs
const VA_TAG = '<script defer src="/_vercel/insights/script.js"></script>';
const SITE = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'public', 'site');

try {
  const raw = process.env.NEXT_PUBLIC_VERCEL_OBSERVABILITY_CLIENT_CONFIG || process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG;
  const a = raw ? JSON.parse(raw).analytics : null;
  // same-origin paths only; anything else is ignored so nothing unexpected lands in the HTML
  const ok = v => typeof v === 'string' && /^\/[\w./-]+$/.test(v);
  if (!a || !ok(a.scriptSrc)) {
    console.log('analytics-path: no per-build path given, pages keep the default');
  } else {
    const attr = (k, v) => (ok(v) ? ` data-${k}="${v}"` : '');
    const tag = `<script defer src="${a.scriptSrc}"${attr('view-endpoint', a.viewEndpoint)}${attr('event-endpoint', a.eventEndpoint)}${attr('session-endpoint', a.sessionEndpoint)}></script>`;
    let n = 0;
    const walk = dir => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const f = path.join(dir, e.name);
        if (e.isDirectory()) walk(f);
        else if (e.name.endsWith('.html')) {
          const html = fs.readFileSync(f, 'utf8');
          if (html.includes(VA_TAG)) { fs.writeFileSync(f, html.replace(VA_TAG, tag)); n++; }
        }
      }
    };
    walk(SITE);
    console.log(`analytics-path: per-build path set on ${n} pages`);
  }
} catch (e) {
  // never fail a deploy over statistics
  console.log('analytics-path: skipped, ' + (e && e.message ? e.message : 'unknown error'));
}
