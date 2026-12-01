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

export class Platform {
 constructor(yandex, onBlock, loader=loadSDK) {
  this.yandex=yandex;this.onBlock=onBlock;this.loader=loader;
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
 gameplay(active){this.requested=active;this.sync()}
 sync(){
  const active=this.requested&&this.isReady&&!this.blocks.size;
  if(active===this.playing)return;
  this.playing=active;
  this.sdk?.features.GameplayAPI?.[active?'start':'stop']();
 }
}
