const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.resolve(__dirname);
const FILES=['engine.js','nations.js','world.js','diplomacy.js','diplo-events.js','chains.js','crisis.js','events-real.js','events-tech.js','journal.js','chains-run.js','factions.js','leaders.js','war.js','narrative.js'];
let seed=99; function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
const M=Object.create(Math); M.random=rnd;
const store={}; const sandbox={console,Math:M,process,localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}}};
vm.createContext(sandbox);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const drv=`
newGame('China',null);
const p=player();
const seen={};
for(let y=0;y<TOTAL_YEARS;y++){
  if(!p.alive) break;
  doAction('ind'); doAction('tech');
  const res=endYear();
  // 每年把待决事件全部选掉
  let guard=0;
  while(JOURNAL.pendingList(G).length && guard++<4){
    const pl=JOURNAL.pendingList(G);
    const j=pl[0].j;
    JOURNAL.choose(G,j.id,0);
  }
  let cg=0; while(G.pendingChain&&cg<8){ CHAIN_RUN.choose(G,0); cg++; }
  if(res&&res.end) break;
}
const all=JOURNAL.all(G);
const dist={};
all.forEach(function(x){ dist[x.j.state]=(dist[x.j.state]||0)+1; });
console.log('事件条总数',all.length,'状态分布',JSON.stringify(dist));
all.slice(0,14).forEach(function(x){
  var j=x.j;
  console.log('  ['+j.id+'] '+x.e.year+' state='+j.state+' 进度='+Math.round(j.progress)+' 结局='+j.outcome);
});
`;
vm.runInContext(src+String.fromCharCode(10)+";"+String.fromCharCode(10)+drv,sandbox,{filename:'jt.js'});
