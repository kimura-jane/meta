import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir='/tmp/avatar-lab-diagnostics';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  for(const model of ['ethan','mei']){
    const page=await browser.newPage({viewport:{width:420,height:900}});
    const logs=[];
    page.on('pageerror',e=>{logs.push('PAGE ERROR '+e.stack);console.error(e);});
    page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){logs.push(m.type()+': '+m.text());console.log(m.text());}});
    page.on('requestfailed',r=>logs.push('REQUEST FAILED '+r.url()+' '+r.failure()?.errorText));
    page.on('response',r=>{if(r.status()>=400)logs.push('HTTP '+r.status()+' '+r.url());});
    try{
      await page.goto('http://127.0.0.1:8766/avatar-lab/?model='+model,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>document.querySelector('#status')?.dataset.ready==='true'||document.querySelector('#status')?.dataset.error,undefined,{timeout:60000});
      const ready=await page.locator('#status').getAttribute('data-ready');
      assert.equal(ready,'true',await page.locator('#status').textContent());
      assert.ok(Number(await page.locator('#status').getAttribute('data-skins'))>0);
      await page.waitForTimeout(500);
      await page.screenshot({path:dir+'/'+model+'-idle.png'});
      await page.locator('[data-motion=Walk]').click();
      await page.waitForTimeout(500);
      await page.screenshot({path:dir+'/'+model+'-walk.png'});
      console.log(model+' GLB_VIEWER_PASS');
    }finally{
      await writeFile(dir+'/'+model+'.txt',logs.join('\n')+'\n'+await page.content());
      await page.screenshot({path:dir+'/'+model+'-last.png'}).catch(()=>{});
      await page.close();
    }
  }
}finally{await browser.close();}
