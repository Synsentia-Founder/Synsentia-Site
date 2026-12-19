// Local browser rehearsal. No listener, outgoing traffic, saved credentials or real identities.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openGroupSession } from './group-session.mjs';
import { createSyntheticEnrollmentDesk } from './group-enrollment-desk.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({executablePath:process.env.QS_CHROMIUM || undefined});
const dir = mkdtempSync(join(tmpdir(),'qs-contexts-'));
const path = join(dir,'rooms');
const modules = new Set(['group-independent-participant','group-independent-client',
  'group-binding','group-browser-enrollment','group-metadata-notices'].map(x=>'/'+x+'.mjs'));
let engine;
function reopen() {
  engine?.close();
  engine = openGroupSession(path);
}
async function device(name, width) {
  const ctx = await browser.newContext({viewport:{width,height:800},serviceWorkers:'block'});
  await ctx.route('**/*',route=>{
    const url = new URL(route.request().url());
    if (url.origin !== 'https://fixture.invalid') return route.abort();
    if (url.pathname === '/') return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Local rehearsal</title>'});
    if (!modules.has(url.pathname)) return route.abort();
    return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('.'+url.pathname,import.meta.url))});
  });
  const page = await ctx.newPage();
  let drop = false;
  await page.exposeFunction('challenge',q=>engine.public.challenge(q));
  await page.exposeFunction('execute',q=>{
    const result = engine.public.execute(q);
    if (drop && q.op === 'postOnce') {
      drop = false;
      throw Error('simulated lost reply');
    }
    return result;
  });
  const desk = createSyntheticEnrollmentDesk(engine.admin);
  const slot = desk.offer(name);
  await page.goto('https://fixture.invalid/');
  const material = await page.evaluate(async()=>{
    const {openIndependentParticipant} = await import('/group-independent-participant.mjs');
    window.client = await openIndependentParticipant({transport:{challenge:window.challenge,execute:window.execute}});
    return window.client.publicMaterial();
  });
  assert(desk.submit(slot,JSON.parse(material)));
  await page.evaluate(receipt=>window.client.acceptReceipt(receipt),JSON.stringify(desk.approve(slot,true)));
  const act = (method,...args)=>page.evaluate(([m,a])=>window.client[m](...a),[method,args]);
  assert(await act('refresh'));
  return {act, close:()=>ctx.close(), loseReply:()=>{drop=true;}};
}
try {
  reopen();
  const a = await device('fictional-alice',1280);
  const b = await device('fictional-bob',360);
  assert(await a.act('create','Workshop'));
  const room = (await a.act('snapshot')).groups[0].id;
  assert(await a.act('select',room));
  assert(await a.act('invite','fictional-bob'));
  assert(await b.act('refresh'));
  assert(await b.act('accept',(await b.act('snapshot')).invitations[0].id));
  assert(await b.act('select',room));
  const ticket = (await b.act('snapshot')).receiptCode;
  assert(ticket);
  b.loseReply();
  assert.equal(await b.act('post','Across sessions',true),false);
  assert((await b.act('snapshot')).uncertainPost);
  await b.close();
  reopen();
  const replacement = await device('fictional-bob',1280);
  assert(await replacement.act('resolve',ticket));
  assert.equal((await replacement.act('snapshot')).resolution,'accepted');
  assert(await replacement.act('select',room));
  assert(await a.act('read'));
  for (const client of [a,replacement]) {
    const {items} = await client.act('snapshot');
    assert.deepEqual(items.map(x=>x.body),['Across sessions']);
    assert.equal(items[0].mine,client===replacement);
  }
  // A second enrollment for Alice must not rotate the first session's ticket.
  const firstTicket = (await a.act('snapshot')).receiptCode;
  const second = await device('fictional-alice',360);
  assert(await second.act('select',room));
  assert(firstTicket);
  assert.notEqual(firstTicket,(await second.act('snapshot')).receiptCode);
  assert(await a.act('post','First session',true));
  assert(await second.act('post','Second session',true));
  for (const client of [a,second,replacement]) {
    // The two Alice sessions share a budget. Respect the default window.
    if (!(await client.act('read'))) {
      assert.equal((await client.act('snapshot')).issue,'rate-limited');
      console.log('Waiting one real rate-limit window before explicit read');
      await new Promise(resolve=>setTimeout(resolve, 61000));
      assert(await client.act('read'));
    }
    assert.deepEqual((await client.act('snapshot')).items.map(x=>x.body),
      ['Across sessions','First session','Second session']);
  }
  console.log('PASS independent same-principal send tickets');
  console.log('PASS lost reply, fresh enrollment, operator restart and matching browser histories');
} finally {
  engine?.close();
  await browser.close();
  rmSync(dir,{recursive:true,force:true});
}
