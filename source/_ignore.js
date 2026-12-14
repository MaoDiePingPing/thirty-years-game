/* A/B：事件条「认真处理」vs「装看不见」，看哪边更划算 */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.resolve(__dirname);
const FILES=['engine.js','nations.js','world.js','diplomacy.js','diplo-events.js','chains.js','crisis.js','events-real.js','events-tech.js','journal.js','chains-run.js','factions.js','leaders.js','war.js','narrative.js'];
let seed=555; function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
const M=Object.create(Math); M.random=rnd;
const store={}; const sandbox={console,Math:M,process,localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}}};
vm.createContext(sandbox);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const drv=`
const PICK={cx_tech:0,cx_pop:2,cx_debt:0,cx_trap:0,cx_gen:1};
function run(en, handleJournal){
  newGame(en,null);
  const p=player();
  let resolved=0;
  for(let y=0;y<TOTAL_YEARS;y++){
    if(!p.alive) break;
    doAction('ind'); doAction('tech');
    const res=endYear();
    if(handleJournal){
      let g=0;
      while(JOURNAL.pendingList(G).length&&g++<3){
        const pl=JOURNAL.pendingList(G)[0];
        JOURNAL.choose(G,pl.j.id,0);
        resolved++;
      }
    }
    let cg=0;
    while(G.pendingChain&&cg<8){
      const c=CHAIN_RUN.current(G); const n=c?c.step.choices.length:1;
      const want=(c&&PICK[c.chain.id]!==undefined)?PICK[c.chain.id]:0;
      CHAIN_RUN.choose(G,Math.min(want,n-1)); cg++;
    }
    if(res&&res.end) break;
  }
  const all=JOURNAL.all(G);
  return { growth:finalReport().gdpGrowth, resolved:resolved, legit:p.legit, stab:p.stab, unrest:p.unrest,
    failed:all.filter(x=>x.j.outcome==='failed').length,
    stable:all.filter(x=>x.j.outcome==='stable').length,
    end:all.filter(x=>x.j.state===3).length };
}
['China','Brazil','Nigeria'].forEach(function(en){
  let a=0,b=0,ar=0,af=0,as=0,br=0,bf=0,bs=0,la=0,lb=0,sa=0,sb=0;
  for(let i=0;i<4;i++){
    const r1=run(en,true);  a+=r1.growth; ar+=r1.resolved; af+=r1.failed; as+=r1.stable; la+=r1.legit; sa+=r1.stab;
    const r2=run(en,false); b+=r2.growth; br+=r2.end; bf+=r2.failed; bs+=r2.stable; lb+=r2.legit; sb+=r2.stab;
  }
  console.log(en+'  认真 '+(a/4).toFixed(0)+'% 合法'+(la/4).toFixed(0)+' 稳定'+(sa/4).toFixed(0)+' 稳'+as+'败'+af
    +'   |   无视 '+(b/4).toFixed(0)+'% 合法'+(lb/4).toFixed(0)+' 稳定'+(sb/4).toFixed(0)+' 稳'+bs+'败'+bf);
});
`;
vm.runInContext(src+String.fromCharCode(10)+";"+String.fromCharCode(10)+drv,sandbox,{filename:'ig.js'});
