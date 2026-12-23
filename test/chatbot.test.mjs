import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/assets/rox-assistant-guided.js', import.meta.url), 'utf8');
function assistant(storage = new Map(), options = {}) {
  const fields = { service: { value: '', options: ['Web development','Mobile app'].map(value => ({value})) }, message: { value: '' } };
  const calls = [];
  const context = vm.createContext({
    window: { location: { pathname: '/contact', search: '?roxquote=1' } },
    document: { addEventListener() {}, getElementById(id) { return id === 'contact-form' ? { elements: { namedItem: n => fields[n] } } : null; } },
    sessionStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    setTimeout: fn => fn(), console, Date, URLSearchParams, AbortSignal,
    fetch: async (path, init) => {
      calls.push({ path, init });
      if (options.fail) throw new Error('Network error');
      if (path.includes('availability')) return {ok:true,json:async()=>({success:true,slots:[{time:'10:00',booked:false},{time:'11:00',booked:true}]})};
      return {ok:true,status:201,json:async()=>({success:true,id:123})};
    }
  });
  vm.runInContext(source.replace(/\}\)\(\);\s*$/, 'globalThis.chatTest = { state, handleUserMessage, loadSession, applyQuoteDraft, generateNextWeekdays }; })();'), context);
  const a = context.chatTest;
  return {...a, send: a.handleUserMessage, last:()=>a.state.messages.at(-1), storage, fields, calls};
}
const flush = async () => { for(let i=0;i<12;i++) await Promise.resolve(); };

test('service discovery remembers a visitor goal; quote uses it', ()=>{
  const a=assistant();
  a.send('Find a service'); a.send('Build a website');
  assert.match(a.last().text,/What kind of website/);
  a.send('Online store'); assert.match(a.last().text,/Online store/);
  assert.equal(a.state.context.service,'website');
  a.send('How long will it take?'); assert.match(a.last().text,/Web development/);
  a.send('Request a quote'); a.send('Use previous requirements');
  a.send('Within a month'); a.send('Not sure yet');
  assert.match(a.last().text,/Nothing has been sent yet/);
  assert.equal(a.last().link.url,'/contact?roxquote=1#contact-form');
  assert.equal(a.calls.length,0);
  a.applyQuoteDraft();
  assert.equal(a.fields.service.value,'Web development');
  assert.match(a.fields.message.value,/Online store/);
  assert.equal(a.storage.has('rox_chat_quote_draft'),false);
});
test('quotation with no previous context; invalid service prompts again', ()=>{
  const a=assistant(); a.send('Request a quote'); a.send('unknown');
  assert.match(a.last().text,/choose one/);
  a.send('Mobile apps'); a.send('Android app for field workers'); a.send('Flexible'); a.send('10000 INR');
  assert.match(a.last().text,/Mobile apps/);
  assert.equal(a.calls.length,0);
});
test('session restoration persists flow and service context', ()=>{
  const a=assistant(); a.send('Find a service'); a.send('Automate with AI');
  const b=assistant(a.storage); assert.equal(b.loadSession(),true);
  assert.equal(b.state.flow.service,'ai'); b.send('Document processing');
  assert.match(b.last().text,/Document processing/);
  b.send('Restart'); assert.equal(b.state.context.service,'');
});
test('career routing, online location, clarification and human contact', ()=>{
  const a=assistant(); a.send('I want an internship');
  assert.equal(a.last().link.url,'/careers#career-application');
  a.send('where are you'); assert.match(a.last().text,/entirely online/);
  a.send('blah'); assert.match(a.last().text,/clarify/);
  a.send('xyz'); assert.match(a.last().text,/contact our team/);
  a.send('Talk to a person'); assert.match(a.last().text,/hello@roxtech.online/);
});
test('booking selects service first, checks real API availability then submits only after confirmation', async ()=>{
  const a=assistant(); a.send('Book a consultation'); assert.equal(a.state.booking.step,'service');
  a.send('Web development'); assert.equal(a.state.booking.step,'date');
  a.send(a.generateNextWeekdays()[0].value); await flush();
  assert.equal(a.state.booking.step,'time'); a.send('11:00'); assert.match(a.last().text,/available time/);
  a.send('10:00'); a.send('Test Visitor'); a.send('bad-email'); assert.match(a.last().text,/valid email/);
  a.send('test@example.com'); a.send('abc'); assert.match(a.last().text,/valid phone/);
  a.send('skip'); a.send('skip'); assert.equal(a.state.booking.step,'confirm');
  assert.equal(a.calls.length,1); a.send('Confirm booking'); await flush();
  assert.equal(a.calls.length,2); assert.match(a.last().text,/#BKG-123/);
});
test('availability failure provides retry path without booking',async()=>{
  const a=assistant(new Map(),{fail:true}); a.send('Book a consultation');a.send('Web development');a.send(a.generateNextWeekdays()[0].value);await flush();
  assert.match(a.last().text,/couldn't verify/); assert.equal(a.state.booking.step,'date');assert.equal(a.calls.length,1);
});

test('unsupported service enquiries are declined without offering a booking option for that service', () => {
  const a = assistant();
  a.send('cloud services');
  assert.match(a.last().text, /we do not offer that service/i);
  assert.equal(a.last().link.url, '/services');
  a.send('Book a consultation');
  assert.equal(a.state.booking.step, 'service');
  assert.ok(a.last().pills.every(p => !/cloud|devops/i.test(p.label)));
});
