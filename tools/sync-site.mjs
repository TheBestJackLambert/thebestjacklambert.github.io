#!/usr/bin/env node
/**
 * Syncs generated navigation and metadata from projects.json:
 * - sitemap.xml
 * - assets/orbit.js (project entries block)
 * - prev/next <nav class="pager"> in every project page
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'projects.json'), 'utf8'));
const { siteUrl, projects } = manifest;

function writeIfChanged(relPath, next) {
  const fullPath = path.join(root, relPath);
  const prev = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : '';
  if (prev === next) return false;
  fs.writeFileSync(fullPath, next);
  console.log(`updated ${relPath}`);
  return true;
}

// 1. sitemap.xml
const sitemapUrls = [
  `  <url>\n    <loc>${siteUrl}/</loc>\n    <priority>1.0</priority>\n  </url>`,
  ...projects.map(
    (p) => `  <url>\n    <loc>${siteUrl}/${p.path}</loc>\n    <priority>0.8</priority>\n  </url>`
  )
];
const sitemap =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  `${sitemapUrls.join('\n')}\n` +
  `</urlset>\n`;
writeIfChanged('sitemap.xml', sitemap);

// 2. assets/orbit.js entries block
const orbitPath = path.join(root, 'assets/orbit.js');
const orbitSrc = fs.readFileSync(orbitPath, 'utf8');
const startMarker = '    // @projects:start';
const endMarker = '    // @projects:end';
const startIdx = orbitSrc.indexOf(startMarker);
const endIdx = orbitSrc.indexOf(endMarker);
if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
  throw new Error('assets/orbit.js is missing // @projects:start ... // @projects:end markers');
}
const entriesLines = projects.map(
  (p) => `      [${p.id}, ${JSON.stringify(p.title).replaceAll('"', "'")}, ${p.orbitPhase}]`
);
const entriesBlock =
  `${startMarker}\n` +
  `    const entries = [\n` +
  `${entriesLines.join(',\n')}\n` +
  `    ];\n` +
  `${endMarker}`;
const nextOrbit =
  orbitSrc.slice(0, startIdx) + entriesBlock + orbitSrc.slice(endIdx + endMarker.length);
writeIfChanged('assets/orbit.js', nextOrbit);

// 3. Project prev/next pagers
function buildPager(index) {
  const prev = projects[index - 1];
  const next = projects[index + 1];
  const prevHref = prev ? `../${prev.path}` : '../index.html#work';
  const prevLabel = prev ? '&larr; Previous' : '&larr; Back';
  const prevTitle = prev ? prev.title : 'All projects';
  const nextHref = next ? `../${next.path}` : '../index.html#work';
  const nextLabel = next ? 'Next &rarr;' : 'Back &rarr;';
  const nextTitle = next ? next.title : 'All projects';

  return [
    '    <nav class="pager" aria-label="Project navigation">',
    `      <a class="pager__link" href="${prevHref}">`,
    `        <span class="eyebrow">${prevLabel}</span>`,
    `        <span class="pager__title">${prevTitle}</span>`,
    '      </a>',
    `      <a class="pager__link pager__link--next" href="${nextHref}">`,
    `        <span class="eyebrow">${nextLabel}</span>`,
    `        <span class="pager__title">${nextTitle}</span>`,
    '      </a>',
    '    </nav>'
  ].join('\n');
}

const pagerRe = /    <nav class="pager" aria-label="Project navigation">[\s\S]*?    <\/nav>/;
projects.forEach((project, i) => {
  const htmlPath = path.join(root, project.path);
  const html = fs.readFileSync(htmlPath, 'utf8');
  if (!pagerRe.test(html)) {
    throw new Error(`${project.path}: missing <nav class="pager" aria-label="Project navigation">`);
  }
  const updated = html.replace(pagerRe, buildPager(i));
  writeIfChanged(project.path, updated);
});
