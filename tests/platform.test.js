import test from 'node:test';
import assert from 'node:assert/strict';
import {Platform,adPolicy} from '../platform.js';
import {fresh,loadSave,bonusReceipt,claimBonus} from '../game.js';
import {adGoals,stockCar,purchase,creditCarView} from '../vehicles.js';

async function harness(){
 const calls=[],events={},ads=[];
 const capture=({callbacks})=>ads.push(callbacks);
 const adapter=new Platform(true,blocked=>calls.push(blocked?'freeze':'thaw'),async()=>({init:async()=>{
  calls.push('init');return {
   on:(name,fn)=>events[name]=fn,environment:{i18n:{lang:'fr'}},
   features:{LoadingAPI:{ready:()=>calls.push('ready')},GameplayAPI:{start:()=>calls.push('start'),stop:()=>calls.push('stop')}},
   adv:{showRewardedVideo:capture,showFullscreenAdv:capture}
  };
 }}));
 await Promise.all([adapter.init(),adapter.init()]);adapter.ready();adapter.ready();
 return {adapter,ads,calls,events};
}
test('A web game never calls the loader or awards an ad bonus',async()=>{
 const p=new Platform(false,()=>{},()=>assert.fail());await p.init();p.ready();p.gameplay(true);p.gameplay(false);
 assert.equal(p.language,'ru');assert.equal(p.rewarded(()=>assert.fail()),null);assert.equal(p.interstitial(),null);
});
test('One init and ready, Russian fallback, nested pause and manual pause',async()=>{
 const {adapter:p,events,calls}=await harness();assert.equal(p.language,'ru');
 p.gameplay(true);p.gameplay(true);events.game_api_pause();events.game_api_pause();
 p.block('hidden',true);events.game_api_resume();p.gameplay(false);p.block('hidden',false);
 assert.deepEqual(calls,['init','ready','start','stop','freeze','thaw']);
});
for(const outcome of ['onRewarded','onError','onClose'])test('Reward transaction '+outcome,async()=>{
 const {adapter:p,ads,calls}=await harness(),s=fresh(),r=bonusReceipt(853);
 const shown=p.rewarded(()=>claimBonus(s,r));assert.equal(p.rewarded(()=>assert.fail()),null);
 ads[0][outcome]();ads[0][outcome]();ads[0].onClose();ads[0].onRewarded();
 assert.equal(await shown,outcome==='onRewarded');assert.deepEqual(calls,['init','ready','freeze','thaw']);
 assert.equal(s.money,outcome==='onRewarded'?853:0);
 if(r.claimed)assert.equal(claimBonus(s,r),false);
});
test('Only show at safe breaks, throttle from dismissal including rewarded',async()=>{
 const {adapter:p,ads}=await harness();let t=0;p.now=()=>t;
 p.completed();assert.equal(p.interstitial(),null);p.completed();p.gameplay(true);
 assert.equal(p.interstitial(),null);p.gameplay(false);const first=p.interstitial();ads[0].onClose(true);await first;
 p.completed();p.completed();assert.equal(p.interstitial(),null);
 t+=adPolicy.intervalMs;const rv=p.rewarded(()=>{});ads[1].onClose();await rv;
 p.completed();p.completed();assert.equal(p.interstitial(),null);t+=adPolicy.intervalMs;
 const last=p.interstitial();ads[2].onError();await last;
});
for(const [id,goal] of Object.entries(adGoals))test('Permanent unlock and reload '+id,()=>{
 let state=fresh();state.money=44;
 for(let i=0;i<goal;i++){assert.equal(state.garage[id],undefined);assert.ok(creditCarView(state,id));state=loadSave(JSON.stringify(state))}
 assert.deepEqual(state.garage[id],stockCar(id));assert.equal(state.money,44);assert.equal(creditCarView(state,id),false);
});
test('Partial progress followed by cash purchase and legacy migration',()=>{
 const state=loadSave(JSON.stringify({schema:5,money:3100,difficulty:'hard',levels:{guard:2},music:.4}));
 assert.deepEqual(state.carViews,{});creditCarView(state,'coupe');assert.ok(purchase(state,'coupe'));assert.equal(state.money,0);
 const same=loadSave(JSON.stringify(state));assert.deepEqual(same,state);assert.equal(same.levels.guard,2);assert.equal(same.music,.4);
});
