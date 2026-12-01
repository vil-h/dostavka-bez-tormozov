// Measure the actual canvas transform at the moment the destination arrow is filled.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
 const b=await chromium.launch();
 try{
  const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');
  const p=await b.newPage({hasTouch:true,viewport:{width:667,height:375}});
  await p.route('https://nav.test/',r=>r.fulfill({contentType:'text/html',body:html.replace('</script>','window.probeGoal=(dx,dy)=>{run.j={...run.j,start:[run.x+dx,run.y+dy]};draw()};</script>')}));
  await p.addInitScript(()=>{
   const fill=CanvasRenderingContext2D.prototype.fill;
   CanvasRenderingContext2D.prototype.fill=function(...args){
    if(this.canvas.id==='world'&&this.fillStyle==='#ddff71'){
     const m=this.getTransform(),r=this.canvas.getBoundingClientRect();
     window.arrow=[r.left+m.e*r.width/this.canvas.width,r.top+m.f*r.height/this.canvas.height];
    }return fill.apply(this,args);
   };
  });
  await p.goto('https://nav.test/');const act=a=>p.locator('[data-action="'+a+'"]').first().click();
  await act('orders');await act('go:0');
  for(const [width,height] of [[667,375],[740,390],[844,390],[932,430],[390,844],[1280,720]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(220);
   for(const v of [[0,-5000],[0,5000],[-5000,0],[5000,0],[-5000,5000],[5000,-5000]]){
    const covered=await p.evaluate(([dx,dy])=>{
     window.arrow=null;probeGoal(dx,dy);const [x,y]=window.arrow;
     return [...document.querySelectorAll('#guide,#navigator,#offer,.top,#instruments,#touch button,#portraitHint')].filter(e=>{
      const r=e.getBoundingClientRect();return r.width&&r.height&&x+26>r.left&&x-26<r.right&&y+26>r.top&&y-26<r.bottom;
     }).map(e=>e.id||e.className);
    },v);assert.deepEqual(covered,[]);
   }
  }
  console.log('36 arrow positions clear of HUD and controls');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
