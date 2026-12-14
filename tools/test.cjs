// Real WebGL integration checks, for both the portable and source editions.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const root=path.resolve(__dirname,'..');
fs.mkdirSync(path.join(root,'captures'),{recursive:true});
(async () => {
 const browser = await chromium.launch({executablePath:process.env.CHROME, args:['--enable-unsafe-swiftshader']});
 try {
   const failures=[];
   for(const name of ['南极探境.html','index.html']){
     const portable=name!=='index.html';
     const page=await browser.newPage({viewport:{width:1280,height:800},acceptDownloads:true});
     page.setDefaultTimeout(16000);
     const loc=s=>page.locator(s);
     const url=pathToFileURL(path.join(root,name)).href;
     page.on('pageerror',e=>failures.push(e.message));
     page.on('console',m=>{if(m.type()==='error')failures.push(m.text().slice(0,600))});
     page.on('request',r=>{
       if(/^https?:/.test(r.url()) || (portable&&r.url()!==url&&!r.url().startsWith('data:'))) failures.push('external '+r.url().slice(0,80));
     });
     await page.context().setOffline(true);
     await page.goto(url);
     await page.waitForSelector('html.ready');
     assert(await page.evaluate(()=>!!document.getElementById('view').getContext('webgl2')));
     console.log(name,'3D context ready');
     await loc('#audio').click();
     assert.equal(await loc('#audio').getAttribute('aria-pressed'),'true');
     await loc('#about').click();
     assert(await loc('#drawer').isVisible());
     await page.keyboard.press('Escape');
     assert(!await loc('#drawer').isVisible());
     if(portable){
       await page.mouse.move(626,421);
       await page.mouse.down();
       await page.mouse.move(453,447,{steps:5});
       await page.mouse.up();
       await page.mouse.wheel(0,-179);
       await loc('#restore').waitFor();
       await loc('#restore').click();
       await page.waitForSelector('#beacons button[data-index="2"]:not([hidden])');
       // Moving markers are animated, so act at the projected centre.
       const pos=await loc('#beacons button[data-index="2"]').boundingBox();
       await page.mouse.click(pos.x+.5*pos.width,pos.y+.5*pos.height);
       assert.equal(await loc('h2').textContent(),'极光号');
       await page.waitForTimeout(3200);
       await loc('#open').click();
       await loc('nav button').last().click();
       assert.equal(await loc('h2').textContent(),'南极光');
       await page.waitForTimeout(3300);
       await loc('#snap').click();
       await loc('#freeze').click();
       assert.equal(await loc('#freeze').textContent(),'继续动态');
       const [photo] = await Promise.all([page.waitForEvent('download'), loc('#shutter').click()]);
       await photo.saveAs(path.join(root,'captures','photograph.jpg'));
       assert(fs.statSync(path.join(root,'captures','photograph.jpg')).size>30000);
       await page.keyboard.press('Escape');
       assert(!await loc('.photo').isVisible());
       await page.keyboard.press('f');
       await page.waitForSelector('#full[aria-label="退出全屏"]');
       await page.keyboard.press('f');
       await page.waitForSelector('#full[aria-label="全屏"]');
       console.log('Orbit, wheel, reset, beacons, flight, aurora, audio, photo export, fullscreen passed');
     }
     await loc('#audio').click();
     assert.equal(await loc('#audio').getAttribute('aria-pressed'),'false');
     await page.emulateMedia({reducedMotion:'reduce'});
     await page.keyboard.press('1');
     await loc('#prev').click();
     assert.equal(await loc('h2').textContent(),'南极光');
     await loc('#next').click();
     assert.equal(await loc('h2').textContent(),'天堂湾');
     for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1366,768]]){
       await page.setViewportSize({width,height});
       await page.waitForTimeout(280);
       const fits=await page.evaluate(()=>{
         const box=s=>document.querySelector(s).getBoundingClientRect();
         const [left,right,logo,buttons]=['.caption','.stepper','#home','.controls'].map(box);
         return left.right<=right.left && logo.right<=buttons.left && right.right<=innerWidth && buttons.right<=innerWidth+5;
       });
       assert(fits,'overlapping controls at '+width+'x'+height);
       if(width===390){
          await loc('#open').click();
          await loc('nav button').nth(1).click();
          assert.equal(await loc('h2').textContent(),'蓝冰断崖');
          await page.keyboard.press('1');
       }
     }
     console.log('5 responsive layouts passed');
     await page.close();
   }
   assert.deepEqual(failures,[]);
   console.log('Offline integration checks passed with no console errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
