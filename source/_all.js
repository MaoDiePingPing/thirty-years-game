/* 全模块 30 年连跑：事件条 + 危机 + 战争 + 领导人 + 派系 + 外交 */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.resolve(__dirname);
const FILES=['engine.js','nations.js','world.js','diplomacy.js','diplo-events.js','chains.js',
  'crisis.js','events-real.js','events-tech.js','journal.js','chains-run.js','factions.js',
  'leaders.js','war.js','narrative.js'];
let seed=Number(process.env.SEED||1234);
function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
const M=Object.create(Math); M.random=rnd;
const store={}; const sandbox={console,Math:M,process,localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}}};
vm.createContext(sandbox);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const drv=`
const STRAT={ '治理':['ind','tech','anti','agr'], '躺平':[], '开放':['open','open','tech','dip'], '军备':['mil','mil','borrow'], '福利':['wel','wel','borrow'] };
const PICK={
  '治理':{cx_tech:0,cx_pop:2,cx_debt:0,cx_trap:0,cx_gen:1},
  '躺平':{cx_tech:2,cx_pop:0,cx_debt:0,cx_trap:1,cx_gen:0},
  '开放':{cx_tech:1,cx_pop:1,cx_debt:0,cx_trap:2,cx_gen:2},
  '军备':{cx_tech:0,cx_pop:0,cx_debt:2,cx_trap:1,cx_gen:0},
  '福利':{cx_tech:2,cx_pop:1,cx_debt:1,cx_trap:2,cx_gen:2}
};
const EN={'乾国':'China','美国':'United States of America','巴西':'Brazil','尼日利亚':'Nigeria','新加坡':'Singapore','德国':'Germany'};
function runOne(en,s){
  newGame(en,null);
  const p=player(); const picks=PICK[s]||{};
  const cx={}; let wars=0, peace=0, leaderChange=0, journalEv=0;
  const startLeader=p.leader&&p.leader.name;
  for(let y=0;y<TOTAL_YEARS;y++){
    if(!p.alive) break;
    for(let i=0;i<STRAT[s].length&&G.ap>0;i++) doAction(STRAT[s][i]);
    const res=endYear();
    // 事件条：有就决，模拟一个会看的玩家
    let jg=0;
    while(JOURNAL.pendingList(G).length&&jg++<3){
      const pl=JOURNAL.pendingList(G)[0];
      JOURNAL.choose(G,pl.j.id,0);
    }
    let cg=0;
    while(G.pendingChain&&cg<8){
      const c=CHAIN_RUN.current(G); const n=c?c.step.choices.length:1;
      const want=(c&&picks[c.chain.id]!==undefined)?picks[c.chain.id]:0;
      if(c&&c.chain.id.indexOf('cx_')===0) cx[c.chain.id]=(cx[c.chain.id]||0)+1;
      CHAIN_RUN.choose(G,Math.min(want,n-1)); cg++;
    }
    if(res&&res.end) break;
  }
  G.countries.forEach(function(c){ if(c.leader&&c.leader.since>START_YEAR) leaderChange++; });
  return { growth:finalReport().gdpGrowth, alive:G.countries.filter(c=>c.alive).length,
    cx:cx, wars:(G.wars||[]).length, cause:p.cause,
    leaderChange:leaderChange,
    jr:(typeof JOURNAL!=='undefined')?JOURNAL.all(G).filter(x=>x.j.state===3).length:0 };
}
const out=[];
Object.keys(EN).forEach(function(cn){
  ['治理','躺平','开放'].forEach(function(s){
    let g=0,a=0,d=0; const cx={}; let lc=0,jr=0;
    for(let i=0;i<4;i++){
      const r=runOne(EN[cn],s); g+=r.growth; a+=r.alive; if(r.cause)d++;
      Object.keys(r.cx).forEach(k=>cx[k]=(cx[k]||0)+r.cx[k]);
      lc+=r.leaderChange; jr+=r.jr;
    }
    out.push(cn+'/'+s+'  增长 '+ (g/4).toFixed(0) +'%  存活 '+(a/4).toFixed(1)+'/25  崩'+d+'/4  危机'+JSON.stringify(cx)+'  换人'+lc+'  事件条结算'+jr);
  });
});
console.log(out.join('\\n'));
`;
vm.runInContext(src+String.fromCharCode(10)+";"+String.fromCharCode(10)+drv, sandbox, {filename:"all.js"});
