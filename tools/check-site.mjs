#!/usr/bin/env node
/**
 * Validates static site integrity without external dependencies:
 * - index.html, assets/orbit.js, sitemap.xml, and project pagers match projects.json
 * - All local href/src/data-code-src references resolve to files on disk
 * - Canonical URLs and basic document landmarks are present
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'projects.json'), 'utf8'));
const { siteUrl, projects } = manifest;
const errors = [];

function check(cond, msg) {
  if (!cond) errors.push(msg);
}

// 1. Verify index.html project rows match projects.json
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const rowRe = /<li class="idx__row" data-tags="([^"]+)">[\s\S]*?<a class="idx__link" href="([^"]+)">[\s\S]*?<span class="idx__title">([^<]+)<\/span>/g;
const indexRows = [...indexHtml.matchAll(rowRe)].map((m) => ({
  tags: m[1].split(/\s+/).filter(Boolean),
  path: m[2],
  title: m[3].trim()
}));

check(
  indexRows.length === projects.length,
  `index.html has ${indexRows.length} projects, projects.json has ${projects.length}`
);
projects.forEach((p, i) => {
  const row = indexRows[i];
  if (!row) return;
  check(row.path === p.path, `index.html row ${i + 1}: href "${row.path}" != "${p.path}"`);
  check(row.title === p.title, `index.html row ${i + 1}: title "${row.title}" != "${p.title}"`);
  check(
    row.tags.join(' ') === p.tags.join(' '),
    `index.html row ${i + 1}: tags "${row.tags.join(' ')}" != "${p.tags.join(' ')}"`
  );
});

// 2. Verify sitemap.xml matches projects.json
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const expectedLocs = [`${siteUrl}/`, ...projects.map((p) => `${siteUrl}/${p.path}`)];
check(
  JSON.stringify(locs) === JSON.stringify(expectedLocs),
  'sitemap.xml URLs are out of sync with projects.json (run: node tools/sync-site.mjs)'
);

// 3. Verify assets/orbit.js entries match projects.json
const orbitSrc = fs.readFileSync(path.join(root, 'assets/orbit.js'), 'utf8');
const blockMatch = orbitSrc.match(/\/\/ @projects:start[\s\S]*?const entries = \[([\s\S]*?)\];[\s\S]*?\/\/ @projects:end/);
check(Boolean(blockMatch), 'assets/orbit.js is missing synced @projects block');
if (blockMatch) {
  const orbitEntries = [...blockMatch[1].matchAll(/\[(\d+),\s*'([^']+)',\s*([0-9.]+)\]/g)].map((m) => ({
    id: Number(m[1]),
    title: m[2],
    orbitPhase: Number(m[3])
  }));
  check(
    orbitEntries.length === projects.length,
    `assets/orbit.js has ${orbitEntries.length} entries, expected ${projects.length}`
  );
  projects.forEach((p, i) => {
    const e = orbitEntries[i];
    if (!e) return;
    check(
      e.id === p.id && e.title === p.title && e.orbitPhase === p.orbitPhase,
      `assets/orbit.js entry ${i + 1} differs from projects.json (run: node tools/sync-site.mjs)`
    );
  });
}

// 4. Verify each project page's pager and canonical URL
projects.forEach((p, i) => {
  const html = fs.readFileSync(path.join(root, p.path), 'utf8');
  const prev = projects[i - 1];
  const next = projects[i + 1];
  const expectedPrev = prev ? `../${prev.path}` : '../index.html#work';
  const expectedNext = next ? `../${next.path}` : '../index.html#work';
  const pagerMatch = html.match(/<nav class="pager"[^>]*>([\s\S]*?)<\/nav>/);
  check(Boolean(pagerMatch), `${p.path}: missing .pager`);
  if (pagerMatch) {
    const hrefs = [...pagerMatch[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    check(
      hrefs[0] === expectedPrev && hrefs[1] === expectedNext,
      `${p.path}: pager links [${hrefs.join(', ')}] != [${expectedPrev}, ${expectedNext}]`
    );
  }
  const canonical = html.match(/<link rel="canonical" href="([^"]+)">/);
  check(
    canonical && canonical[1] === `${siteUrl}/${p.path}`,
    `${p.path}: canonical URL mismatch`
  );
});

// 5. Check all local href/src/data-code-src links across all HTML files
const htmlFiles = ['index.html', '404.html', ...projects.map((p) => p.path)];
const attrRe = /\b(?:href|src|data-code-src)="([^"]+)"/g;

for (const rel of htmlFiles) {
  const full = path.join(root, rel);
  const dir = path.dirname(full);
  const html = fs.readFileSync(full, 'utf8');
  check(/<main\b/.test(html), `${rel}: missing <main> landmark`);
  check(/<h1\b/.test(html), `${rel}: missing <h1>`);

  for (const m of html.matchAll(attrRe)) {
    const raw = m[1];
    if (/^(?:https?:|mailto:|tel:|data:|javascript:|#)/.test(raw)) continue;
    const clean = decodeURIComponent(raw.split(/[?#]/)[0]);
    if (!clean) continue;
    const target = clean.startsWith('/') ? path.join(root, clean.slice(1)) : path.resolve(dir, clean);
    check(fs.existsSync(target), `${rel}: broken local reference "${raw}"`);
  }
}

if (errors.length) {
  console.error(`Site check failed (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(`Site check passed (${htmlFiles.length} HTML files, ${projects.length} projects verified).`);
