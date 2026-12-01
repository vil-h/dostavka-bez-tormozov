// Only the archive builder opts into platform services.
function loadSDK() {
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='/sdk.js';
  script.onload=()=>globalThis.YaGames ? resolve(globalThis.YaGames) : reject(Error('SDK недоступен'));
  script.onerror=()=>reject(Error('Не удалось загрузить SDK'));
  document.head.append(script);
 });
}

export const adPolicy=Object.freeze({activities:2,intervalMs:60000});

export class Platform {
 constructor(yandex, onBlock, loader=loadSDK) {
  this.yandex=yandex;this.onBlock=onBlock;this.loader=loader;
  this.activities=0;this.lastAd=-Infinity;this.now=Date.now;
  this.playing=false;this.requested=false;this.blocks=new Set();
 }
 init() {
  if(!this.initTask)this.initTask=this.initialize();
  return this.initTask;
 }
 async initialize() {
  this.language='ru';
  if(!this.yandex)return;
  const api=await this.loader();
  this.sdk=await api.init();
  const supported=['ru'],requested=this.sdk.environment.i18n.lang;
  this.language=supported.includes(requested)?requested:'ru';
  this.sdk.on('game_api_pause',()=>this.block('platform',true));
  this.sdk.on('game_api_resume',()=>this.block('platform',false));
 }
 ready() {
  if(this.isReady)return;
  if(this.yandex)this.sdk.features.LoadingAPI.ready();
  this.isReady=true;
 }
 block(reason,active) {
  const before=this.blocks.size>0;
  if(active)this.blocks.add(reason);else this.blocks.delete(reason);
  const blocked=this.blocks.size>0;
  if(blocked!==before){this.sync();this.onBlock(blocked)}
 }
 get ads(){return !!(this.yandex&&this.isReady&&this.sdk?.adv)}
 completed(){this.activities++}
 interstitial(){
  if(!this.ads||this.activities<adPolicy.activities||this.now()-this.lastAd<adPolicy.intervalMs)return null;
  return this.showAd('fullscreen');
 }
 rewarded(onReward){return this.showAd('reward',onReward)}
 showAd(type,onReward){
  if(!this.ads||this.blocks.size||this.requested)return null;
  this.activities=0;this.lastAd=this.now();this.block('ad',true);
  return new Promise(resolve=>{
   let settled=false,rewarded=false;
   const finish=()=>{
    if(settled)return;
    settled=true;this.lastAd=this.now();this.block('ad',false);resolve(rewarded);
   };
   const callbacks={onClose:finish,onError:finish};
   if(type==='reward')callbacks.onRewarded=()=>{
    if(settled||rewarded)return;
    rewarded=true;onReward();
   };
   try{
    if(type==='reward')this.sdk.adv.showRewardedVideo({callbacks});
    else this.sdk.adv.showFullscreenAdv({callbacks});
   }catch{finish()}
  });
 }
 gameplay(active){this.requested=active;this.sync()}
 sync(){
  const active=this.requested&&this.isReady&&!this.blocks.size;
  if(active===this.playing)return;
  this.playing=active;
  this.sdk?.features.GameplayAPI?.[active?'start':'stop']();
 }
}
