const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.resolve(__dirname);
const FILES=['engine.js','nations.js','diplomacy.js','diplo-events.js','chains.js','crisis.js','chains-run.js','factions.js'];
let seed=4242; function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
const M=Object.create(Math); M.random=rnd;
const store={}; const sandbox={console,Math:M,process,localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}}};
vm.createContext(sandbox);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const drv=`
newGame('China',null);
const p=player();
for(let y=0;y<TOTAL_YEARS;y++){
  if(!p.alive) break;
  doAction('ind'); doAction('tech');
  const res=endYear();
  let cg=0; while(G.pendingChain&&cg<8){ const c=CHAIN_RUN.current(G); const n=c?c.step.choices.length:1; CHAIN_RUN.choose(G,Math.min(1,n-1)); cg++; }
  if(res&&res.end) break;
}
const all=G.log.filter(l=>true);
const foreign=all.filter(l=>l.text.indexOf('【')===0);
console.log('总日志条数(上限160):', all.length);
console.log('外国条目:', foreign.length);
const byC={}; foreign.forEach(l=>{const k=l.text.slice(0,10); byC[k]=(byC[k]||0)+1;});
console.log('外国条目样本(前12):');
foreign.slice(0,12).forEach(l=>console.log('  '+l.year+' '+l.text.slice(0,70)));
`;
vm.runInContext(src+'\n;\n'+drv,sandbox,{filename:'b.js'});
