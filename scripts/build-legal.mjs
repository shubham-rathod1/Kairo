// Writes Kairo's privacy policy, terms and account-deletion page as static web pages, from the same
// text the app shows (app/src/lib/legal.ts). Upload the folder to any static host (GitHub Pages,
// Netlify, Cloudflare Pages) and put the links in the Play Console.
//
//   node --experimental-strip-types scripts/build-legal.mjs   (Node 22.6+; plain `node` on Node 23.6+)
//
// Output: legal-site/index.html, privacy/index.html, terms/index.html, delete-account/index.html
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { LEGAL, LEGAL_CONTACT } = await import(join(root, 'app/src/lib/legal.ts'));
const out = join(root, 'legal-site');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const page = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Kairo</title>
<style>
  :root { color-scheme: light dark; --bg:#F4F5F6; --fg:#15181C; --muted:#5B636D; --gold:#8A5A00; }
  @media (prefers-color-scheme: dark) { :root { --bg:#0E1013; --fg:#EEF1F4; --muted:#9BA3AE; --gold:#EDB158; } }
  body { margin:0; background:var(--bg); color:var(--fg); font:16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  main { max-width:680px; margin:0 auto; padding:40px 20px 64px; }
  h1 { font-size:28px; line-height:1.2; } h2 { font-size:19px; margin-top:28px; }
  p { margin:8px 0; } .muted { color:var(--muted); } a { color:var(--gold); }
  nav { display:flex; gap:16px; flex-wrap:wrap; margin-bottom:24px; font-weight:600; }
</style></head>
<body><main>
<nav><a href="../privacy/">Privacy</a><a href="../terms/">Terms</a><a href="../delete-account/">Delete account</a></nav>
${body}
</main></body></html>
`;

const docs = { privacy: 'privacy', terms: 'terms', delete: 'delete-account' };
for (const [key, dir] of Object.entries(docs)) {
  const doc = LEGAL[key];
  const body = [`<h1>${esc(doc.title)}</h1>`, ...doc.sections.map((s) => (s.heading ? `<h2>${esc(s.heading)}</h2>` : '') + s.paragraphs.map((p) => `<p${s.heading ? '' : ' class="muted"'}>${esc(p)}</p>`).join('\n'))].join('\n');
  mkdirSync(join(out, dir), { recursive: true });
  writeFileSync(join(out, dir, 'index.html'), page(doc.title, body));
}
writeFileSync(join(out, 'index.html'), page('Kairo', `<h1>Kairo</h1><p>Daily quests for your body, mind and money.</p><p class="muted">Contact: <a href="mailto:${LEGAL_CONTACT.email}">${LEGAL_CONTACT.email}</a></p>`).replace(/\.\.\//g, './'));
console.log(`Wrote ${out}`);
