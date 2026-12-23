import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const root = new URL('../public/', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const site = 'https://roxtech.online/';
const orgId = site + '#organization';
const webId = site + '#website';
const expectedProfiles = ["https://www.linkedin.com/company/roxtech.online/","https://www.instagram.com/roxtech.online/","https://github.com/RoxTech-Online","https://clutch.co/profile/roxtech"];
const expectedAlt = ["RoxTech Online","roxtech.online","RoxTech IT Consultancy"];
const description = "RoxTech (roxtech.online) provides IT services and software consultancy: web development, ERP and custom software, mobile app development, AI and automation, and data services.";
const slogan = "IT Services & Software Consultancy";
const routes = [...read('sitemap.xml').matchAll(/<loc>(https:\/\/roxtech\.online[^<]*)<\/loc>/g)].map(m => m[1]);

test('all public canonical pages describe one domain-specific RoxTech identity', () => {
  assert.ok(routes.length >= 24);
  for (const route of routes) {
    const pathname = new URL(route).pathname;
    const html = read(pathname === '/' ? 'index.html' : pathname.slice(1) + '.html');
    const schemas = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].flatMap(m => {
      const json = JSON.parse(m[1]);
      return json['@graph'] ?? [json];
    });
    const org = schemas.find(n => n['@id'] === orgId);
    const web = schemas.find(n => n['@id'] === webId);
    assert.equal(org?.name, 'RoxTech', route);
    assert.equal(org?.url, site, route);
    assert.equal(org?.slogan, slogan, route);
    assert.equal(org?.description, description, route);
    assert.doesNotMatch(org.description, /\bcloud\b|devops/i, route);
    assert.deepEqual(org?.knowsAbout, ['Web Development', 'ERP and Custom Software', 'Mobile App Development', 'AI and Automation', 'Data Services', 'Security and Managed Support'], route);
    assert.match(org?.disambiguatingDescription, /roxtech\.online/);
    assert.deepEqual(org?.sameAs, expectedProfiles, route);
    assert.deepEqual(org?.alternateName, expectedAlt, route);
    assert.equal(web?.name, 'RoxTech', route);
    assert.equal(web?.url, site, route);
    assert.deepEqual(web?.alternateName, expectedAlt, route);
    assert.equal(web?.publisher?.['@id'], orgId, route);
    for (const n of schemas) {
      if (n.provider?.['@type'] === 'Organization' && n.provider['@id'] === orgId) {
        assert.deepEqual(n.provider.sameAs, expectedProfiles, route);
      }
    }
  }
});

test('homepage metadata and AI reference use the approved brand description', () => {
  const homepage = read('index.html');
  assert.match(homepage, /<title>RoxTech \| IT Services &amp; Software Consultancy<\/title>/);
  assert.ok(homepage.includes('content="' + description + '"'));
  const llms = read('llms.txt');
  assert.ok(llms.includes('Company descriptor: ' + slogan));
  assert.ok(llms.includes('Official domain: ' + site));
  assert.doesNotMatch(llms, /\bcloud\b|devops/i);
  for (const link of expectedProfiles) assert.ok(llms.includes(link));
});
