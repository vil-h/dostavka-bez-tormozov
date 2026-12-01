// The mock is served exclusively by Playwright at a synthetic test origin.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../dist-yandex/index.html'),'utf8');
(async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://archive.test/',r=>r.fulfill({contentType:'text/html',body:html}));
  const js=`window.events={};window.log=[];window.YaGames={init:async()=>({environment:{i18n:{lang:'de'}},on:(n,f)=>events[n]=f,features:{LoadingAPI:{ready:()=>log.push('ready')},GameplayAPI:{start:()=>log.push('start'),stop:()=>log.push('stop')}},adv:{showRewardedVideo:({callbacks})=>{window.cb=callbacks;log.push('rv')},showFullscreenAdv:({callbacks})=>{window.cb=callbacks;log.push('fs')}}})}`;
  let fail=true;await p.route('**/sdk.js',r=>fail?r.abort():r.fulfill({contentType:'text/javascript',body:js}));
  await p.addInitScript(()=>{const Original=window.AudioContext;window.AudioContext=class extends Original{constructor(...args){super(...args);window.audio=this}}});
  await p.goto('https://archive.test/');await p.locator('#retrySDK').waitFor();fail=false;await p.locator('#retrySDK').click();
  const act=a=>p.locator('[data-action="'+a+'"]').first().click();
  await act('free');await p.keyboard.down('KeyW');await p.waitForTimeout(450);
  await p.evaluate(()=>events.game_api_pause());
  await p.waitForFunction(()=>audio.state==='suspended');
  const snap=()=>p.evaluate(()=>[document.querySelector('#mapCar').style.cssText,document.querySelector('#clock').textContent,document.querySelector('#speed').textContent]);
  const before=await snap();await p.waitForTimeout(380);assert.deepEqual(await snap(),before);
  await p.evaluate(()=>events.game_api_resume());await p.keyboard.up('KeyW');await p.locator('#pause').click();
  await p.evaluate(()=>{events.game_api_pause();events.game_api_resume()});
  assert.ok(await p.locator('[data-action=resume]').isVisible());await act('menu');
  await act('garage');await act('model:coupe');await act('watchCar:coupe');
  assert.equal(await p.locator('main').evaluate(e=>e.inert),true);await p.waitForFunction(()=>audio.state==='suspended');
  await p.evaluate(()=>{events.game_api_pause();cb.onRewarded();cb.onRewarded();cb.onClose()});
  const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('dostavka-bez-tormozov.v1')));
  assert.equal((await save()).carViews.coupe,1);assert.equal(await p.locator('main').evaluate(e=>e.inert),true);
  await p.evaluate(()=>events.game_api_resume());await p.reload();await act('garage');await act('model:coupe');await act('watchCar:coupe');
  await p.evaluate(()=>{cb.onClose();cb.onRewarded()});assert.equal((await save()).carViews.coupe,1);
  await act('menu');await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+1200));
  await act('free');await p.clock.runFor(7400);await p.locator('#accept').click();
  let held=false;
  for(let n=0;n<220&&!parseInt(await p.locator('#wallet').innerText());n++){
   const gas=parseInt(await p.locator('#speed').innerText())<22;
   if(gas!==held){await p.keyboard[gas?'down':'up']('ArrowUp');held=gas}
   await p.clock.runFor(160);
  }
  await p.keyboard.up('ArrowUp');const base=(await save()).money;
  assert.ok(base>0);assert.ok(await p.locator('#hud').isVisible());await p.locator('#pause').click();
  await act('bonus:0');const parked=await snap();await p.clock.runFor(1800);
  assert.deepEqual(await snap(),parked);await p.waitForFunction(()=>audio.state==='suspended');
  await p.evaluate(()=>{cb.onRewarded();cb.onRewarded();cb.onClose()});
  assert.equal((await save()).money,2*base);assert.equal(await p.locator('[data-action="bonus:0"]').count(),0);
  await act('resume');assert.ok(await p.locator('#hud').isVisible());
  // New session, exercise the real result screens and the activity-based ad gate.
  await p.reload();await act('events');
  for(const [idx,id] of ['slide','master'].entries()){
   await act('category:drift');await act('brief:'+id);await act('startEvent:'+id);
   await p.clock.runFor(3300);await p.keyboard.down('KeyW');await p.clock.runFor(1200);
   await p.keyboard.down('KeyD');await p.keyboard.down('Space');await p.clock.runFor(410);
   for(const key of ['KeyD','Space','KeyW'])await p.keyboard.up(key);
   await p.clock.runFor(id==='slide'?36000:46000);
   assert.ok(await p.locator('#hud').isHidden());assert.ok(await p.locator('h2').isVisible());
   await act('events');
   if(idx===0)assert.equal(await p.evaluate(()=>log.includes('fs')),false);
   else{
    assert.ok(await p.evaluate(()=>log.includes('fs')));
    assert.equal(await p.locator('main').evaluate(e=>e.inert),true);
    await p.evaluate(()=>{cb.onError();cb.onClose(false)});
   }
   await p.locator('[data-action="category:drift"]').waitFor();
  }
  assert.deepEqual(errors,[]);console.log('Retry, pause/resume, input lock, physical position, timer, audio suspension, duplicate callbacks and reload OK');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
