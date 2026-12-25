import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const root=new URL('../public/', import.meta.url);
const read=(path)=>readFileSync(new URL(path,root),'utf8');
const serviceSlugs=['web-development','erp-custom-software','mobile-app-development','ai-automation','data-services'];
test('service answer reference agrees with published FAQ schema and preserves canonical source links',()=>{
 const md=read('service-answers.md').replace(/\r\n/g,'\n');
 let count=0;
 for (const slug of serviceSlugs){
  const html=read('services/'+slug+'.html');
  const schemas=[...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].flatMap(m=>{const parsed=JSON.parse(m[1]);return parsed['@graph']??[parsed]});
  assert.ok(md.includes('https://roxtech.online/services/'+slug));
  const org=schemas.find(n=>n['@type']==='Organization');
  assert.ok(org.sameAs.includes('https://clutch.co/profile/roxtech'));
  for(const q of schemas.filter(n=>n['@type']==='FAQPage').flatMap(n=>n.mainEntity)){
   assert.ok(md.includes('### '+q.name+'\n\n'+q.acceptedAnswer.text),q.name);
   count++;
  }
 }
 assert.equal(count,17);
 assert.equal((md.match(/^### /gm)||[]).length,17);
});
test('first-party evidence report is discoverable and explicitly states test limits',()=>{
 const slug='blog/form-reliability-test-report';
 const html=read(slug+'.html');
 for(const text of ['HTTP 201','HTTP 200','HTTP 400','HTTP 401','not an independent penetration test','did not establish successful delivery of an applicant notification'])assert.ok(html.includes(text),text);
 assert.ok(read('sitemap.xml').includes('https://roxtech.online/'+slug));
 assert.ok(read('blog.html').includes('/'+slug));
 assert.ok(read('llms.txt').includes('https://roxtech.online/'+slug));
});
