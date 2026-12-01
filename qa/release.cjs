// Playwright belongs to the QA environment only. Pass a Pages URL to test production.
const {chromium,webkit,firefox}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine='chromium',live]=process.argv.slice(2);
const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');
const sizes=[[667,375],[740,390],[844,390],[932,430],[390,844],[1280,720],[1920,1080],[2560,900]];
(async()=>{
 const b=await ({chromium,firefox,webkit})[engine].launch();
 try{
  for(const [width,height] of live?[[844,390],[1280,720]]:sizes){
   const p=await b.newPage({viewport:{width,height},hasTouch:width<1000});
   const errors=[],sdk=[];p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(r.url().includes('/sdk.js'))sdk.push(r.url())});
   const url=live||'https://web.test/';
   if(!live)await p.route(url,r=>r.fulfill({contentType:'text/html',body:html}));
   await p.goto(url);p.setDefaultTimeout(5000);
   const act=a=>p.locator('[data-action="'+a+'"]').first().click();
   const menu=()=>act('menu');
   assert.match(await p.locator('.eyebrow').first().innerText(),/1.7.0/);
   async function fit(){
    const bad=await p.locator('#panel button:visible').evaluateAll(els=>{
     const parent=document.querySelector('main').getBoundingClientRect();
     return els.filter(el=>{const r=el.getBoundingClientRect();return r.left<parent.left-1||r.right>parent.right+1||el.scrollWidth>el.clientWidth+2}).map(el=>el.textContent);
    });assert.deepEqual(bad,[]);
   }
   await fit();await act('garage');await act('model:coupe');await fit();
   assert.match(await p.locator('[data-action=purchase]').innerText(),/3100/);
   assert.equal(await p.locator('[data-action^=watchCar]').count(),0);await act('tab:look');await fit();await menu();
   await act('settings');await fit();await p.locator('[data-control=scheme]').selectOption('buttons');await menu();
   await act('events');await act('category:records');await fit();await menu();
   await act('orders');await fit();await act('go:0');assert.ok(await p.locator('#navigator').isHidden());
   await p.keyboard.down('KeyW');await p.waitForTimeout(500);await p.keyboard.up('KeyW');
   assert.ok(parseInt(await p.locator('#speed').innerText())>0);
   await p.locator('#atlas').click();await fit();await act('resume');await p.locator('#pause').click();await fit();await menu();
   await act('free');assert.ok(await p.locator('#navigator').isVisible());
   if(width===2560)assert.ok(await p.locator('main').evaluate(e=>e.clientWidth<=2*e.clientHeight));
   await p.setViewportSize({width:height,height:width});await p.locator('#pause').click();await fit();await menu();
   assert.deepEqual(sdk,[]);assert.deepEqual(errors,[]);console.log(engine,width,height,'OK');await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
