// Bundle each dependency in its own scope. The resulting page also runs via file://.
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
const read=name=>readFile(new URL(name,import.meta.url),'utf8');
const names=['platform','geography','routing','cornering','recovery','countryside','challenges','vehicles','art','legends','legendArt','raceMusic','sound','game','city','input','garage','contest','contestUI','eventArt'];
const bundleImports=code=>code.replace(/^import \{([^}]+)\} from '\.\/(\w+)\.js';$/gm,'const {$1}=$2Module;');
const source=[];
for(const name of names){
 const code=await read(name+'.js');
 const exported=[...code.matchAll(/^export (?:class|function|const) (\w+)/gm)].map(m=>m[1]);
 source.push('const '+name+'Module=(()=>{\n'+bundleImports(code).replace(/^export /gm,'')+'\nreturn {'+exported.join(',')+'};})();');
}
const app=bundleImports(await read('app.js'));
const css=await read('style.css');
const html=(await read('index.html')).replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>');
const built=html.replace('<script type="module" src="./app.js"></script>',()=>'<script type="module">'+source.join('\n')+'\n'+app+'</script>');
const yandex=process.argv.includes('--yandex');
const directory=yandex?'dist-yandex':'dist';
await mkdir(directory,{recursive:true});
await writeFile(directory+'/index.html',yandex?built.replace('<body>','<body data-platform="yandex">'):built);
if(yandex){
 const {version}=JSON.parse(await read('package.json'));
 await mkdir('release',{recursive:true});
 const zip=resolve('release','dostavka-bez-tormozov-'+version+'-yandex.zip');
 // Always create a new ZIP so removed files cannot survive an incremental rebuild.
 await rm(zip,{force:true});
 execFileSync('zip',['-X','-q','-9',zip,'index.html'],{cwd:directory});
 console.log(zip);
}
console.log('Built '+directory+'/index.html ('+Buffer.byteLength(built)+' bytes)');
