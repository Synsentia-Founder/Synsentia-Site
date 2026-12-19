// Exercise the actual local participant UI without starting a server.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const {chromium} = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({executablePath:process.env.QS_CHROMIUM || undefined});
const files = new Set(['group-participant-browser.html','browser-rehearsal.css',
  ...['participant-browser','independent-participant','independent-client','metadata-notices',
    'binding','browser-enrollment','kitty-doorbell'].map(n=>'group-'+n+'.mjs')]);
try {
  for (const [width,height] of [[320,568],[390,844],[1280,800]]) {
    const page = await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const url = new URL(route.request().url());
      const path = url.pathname.slice(1);
      if (url.origin !== 'https://127.0.0.1' || !files.has(path)) return route.abort();
      return route.fulfill({body:readFileSync(new URL(path,import.meta.url)),
        contentType:path.endsWith('.css')?'text/css':path.endsWith('.mjs')?'text/javascript':'text/html'});
    });
    await page.goto('https://127.0.0.1/group-participant-browser.html');
    await page.keyboard.press('Tab');
    assert(await page.locator('.skip:focus').count());
    await page.keyboard.press('Enter');
    assert(await page.locator('#main:focus').count());
    await page.keyboard.press('Tab');
    assert(await page.locator('#generate:focus').count());
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.getElementById('material').value.length>0,null,{timeout:3000});
    for (const id of ['material','receipt','bind','close']) {
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.id),id);
    }
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'bind');
    assert.deepEqual(errors,[]);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert(await page.evaluate(()=>[...document.querySelectorAll('input,textarea,select')].every(e=>e.labels.length)));
    assert(await page.evaluate(()=>[...document.querySelectorAll('[aria-describedby]')].every(e=>
      e.getAttribute('aria-describedby').split(' ').every(id=>document.getElementById(id)))));
    assert(await page.locator('#status[role=status]').count());
    console.log('PASS',width,'keyboard enrollment, labels, descriptions, status and width');
    await page.close();
  }
} finally {await browser.close();}
