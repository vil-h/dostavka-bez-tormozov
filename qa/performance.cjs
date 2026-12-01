// Example: node qa/performance.cjs /tmp/1.6.3.html
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const [width,height] of [[667,375],[844,390],[390,844],[1280,720],[1920,1080]]){
   for(const [version,file] of [['1.6.3',process.argv[2]],['1.7.0',path.join(__dirname,'../dist/index.html')]]){
    const p=await browser.newPage({viewport:{width,height},hasTouch:width<1000});
    await p.route('http://perf.test/',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8')}));
    await p.goto('http://perf.test/');await p.locator('[data-action=free]').click();await p.keyboard.down('ArrowUp');
    const metric=await p.evaluate(()=>new Promise(resolve=>{
     const samples=[];let last,start;
     function frame(t){
      if(start===undefined)start=t;else samples.push(t-last);
      last=t;
      if(t-start<4500)requestAnimationFrame(frame);
      else resolve([1000*samples.length/(t-start),samples.sort((a,b)=>a-b)[Math.floor(samples.length*.95)]]);
     }requestAnimationFrame(frame);
    }));
    console.log(width,height,version,...metric);await p.close();
   }
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
