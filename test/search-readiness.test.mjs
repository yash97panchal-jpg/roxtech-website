import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const root = new URL('../public/', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const routes = [...read('sitemap.xml').matchAll(/<loc>(https:\/\/roxtech\.online[^<]*)<\/loc>/g)].map(match => match[1]);
const filename = route => new URL(route).pathname === '/' ? 'index.html' : new URL(route).pathname.slice(1) + '.html';

test('all sitemap routes have unique metadata, canonical URLs and valid linked structured data', () => {
  assert.ok(routes.length >= 23);
  assert.equal(routes.length, new Set(routes).size);
  const titles = new Set(), descriptions = new Set();
  for (const route of routes) {
    const html = read(filename(route));
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
    const description = html.match(/<meta name="description" content="([^"]+)"/i)?.[1]?.trim();
    assert.ok(title && !titles.has(title), route + ' title');
    assert.ok(description && !descriptions.has(description), route + ' description');
    titles.add(title); descriptions.add(description);
    assert.equal(html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1], route);
    assert.equal((html.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi) || []).length, 1, route + ' single canonical');
    assert.equal(html.match(/<meta property="og:url" content="([^"]+)"/i)?.[1], route);
    assert.equal((html.match(/<h1\b/gi) || []).length, 1, route + ' heading');
    const scripts = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    assert.equal(scripts.length, 1, route + ' single structured data block');
    const nodes = scripts.flatMap(match => {
      const schema = JSON.parse(match[1]);
      assert.equal(schema['@context'], 'https://schema.org');
      return schema['@graph'] ?? [schema];
    });
    const page = nodes.find(node => node['@id'] === route + '#webpage');
    assert.equal(page?.url, route);
    assert.ok(nodes.some(node => node['@id'] === 'https://roxtech.online/#organization'));
    const crumb = nodes.find(node => node['@type'] === 'BreadcrumbList');
    if (crumb) {
      assert.equal(crumb['@id'], route + '#breadcrumb');
      assert.equal(page.breadcrumb?.['@id'], crumb['@id']);
    }
    for (const node of nodes.filter(node => node['@type'] === 'Article')) assert.ok(node.image, route + ' article image');
    // Check internal page links against actual static route files, not the sitemap alone.
    for (const match of html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)) {
      const dest = new URL(match[1], route);
      if (dest.origin !== 'https://roxtech.online' || dest.pathname.startsWith('/assets/')) continue;
      const suffix = dest.pathname.replace(/\/$/, '').replace(/\.html$/, '') || '/';
      assert.ok(existsSync(new URL(filename('https://roxtech.online' + suffix), root)), route + ' missing link ' + dest.pathname);
    }
  }
});

test('public sitemap excludes admin routes; robots advertises the sitemap', () => {
  assert.ok(routes.every(route => !new URL(route).pathname.startsWith('/admin') && !new URL(route).pathname.startsWith('/api')));
  assert.match(read('robots.txt'), /^Sitemap: https:\/\/roxtech\.online\/sitemap\.xml$/m);
  assert.match(read('robots.txt'), /^Disallow: \/admin$/m);
  assert.match(read('robots.txt'), /^Disallow: \/api\/$/m);
  const notFound = read('404.html');
  assert.match(notFound, /<meta\s+name=["']robots["']\s+content=["']noindex,\s*nofollow["']/i);
  for (const legalPath of ['/privacy', '/terms', '/security']) assert.ok(notFound.includes(`href="${legalPath}"`), '404 missing ' + legalPath);
  const repoRoot = new URL('../', import.meta.url);
  for (const synced of ['sitemap.xml', '_headers', 'robots.txt']) {
    assert.equal(read(synced), readFileSync(new URL(synced, repoRoot), 'utf8'), synced + ' root/public sync');
  }
});
