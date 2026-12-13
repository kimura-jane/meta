import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [width,height] of [[320,720],[390,844],[844,390],[1280,800]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   // Isolated rendering: no connection to live Workers or Agora.
   await page.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'?r.continue():r.abort();});
   await page.goto('http://127.0.0.1:8765/tests/design-preview.html');
   await page.waitForFunction(()=>document.body.dataset.ready==='true',undefined,{timeout:30000});
   await page.evaluate(()=>document.fonts.ready);
   await page.screenshot({path:'/tmp/design-review/actual-'+width+'x'+height+'.png'});
   const canvas=await page.locator('#canvas-container canvas').boundingBox();
   assert.equal(Math.round(canvas.width),width);assert.equal(Math.round(canvas.height),height);
   const clipped=await page.locator('#action-buttons .action-btn span:not(.light-color-dot)').evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().width>n.parentElement.clientWidth).map(n=>n.textContent));
   assert.deepEqual(clipped,[],'toolbar labels must fit');
   await page.locator('#settings-btn').click();
   await page.locator('#avatar-section summary').click();
   await page.waitForFunction(()=>document.querySelectorAll('#avatar-grid canvas[data-rendered="true"]').length===24,undefined,{timeout:60000});
   assert.equal(await page.locator('#avatar-grid .avatar-option').count(),24);
   if(width===390){
     await page.screenshot({path:'/tmp/design-review/actual-avatar-settings.png'});
     await page.locator('[data-chara-id="tv_robot"]').click();
     assert.equal(await page.locator('body').getAttribute('data-avatar'),'tv_robot');
     assert.equal(await page.locator('[data-chara-id="tv_robot"]').getAttribute('aria-pressed'),'true');
   }
   await page.locator('#close-settings').click();
   await page.locator('#room-stats').click();
   assert.equal(await page.locator('#safety-section').getAttribute('open'),'');
   await page.locator('#close-settings').click();
   assert.deepEqual(errors,[]);
   console.log('DESIGN_BROWSER_PASS '+width+'x'+height);
   await page.close();
 }
}finally{await browser.close();}
