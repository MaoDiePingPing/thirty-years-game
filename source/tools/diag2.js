const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const FILES = ['engine.js','nations.js','diplomacy.js','diplo-events.js','chains.js','chains-run.js','factions.js'];
let seed = 4242;
function nextRandom(){ seed = (seed*1664525+1013904223)>>>0; return seed/4294967296; }
const M = Object.create(Math); M.random = nextRandom;
const store = {};
const sandbox = { console, Math: M, localStorage: { getItem:k=>store[k]||null, setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];} } };
vm.createContext(sandbox);
const src = FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const driver = `
const HIST = {}; const DEATH = [];
const _applyAction = applyAction;
applyAction = function(c, id, isPlayer){
  const r = _applyAction(c, id, isPlayer);
  if(!isPlayer){
    const k = c.regime;
    HIST[k] = HIST[k] || {};
    HIST[k][id] = (HIST[k][id]||0) + (r.ok?1:0);
  }
  return r;
};
const _kill = kill;
kill = function(c){ if(c.alive) DEATH.push(c.name+'@'+G.year+':'+(c.stab<=8?'社会失序':(c.legit<=6?'合法性耗尽':'债务违约'))); _kill(c); };

const runs=[];
for(let s=0;s<6;s++){
  DEATH.length = 0;
  newGame('China', null);
  for(let y=0;y<TOTAL_YEARS;y++){
    const res = endYear();
    if(res && res.end) break;
    while(G.pendingChain){ CHAIN_RUN.choose(G,0); }
  }
  runs.push({alive:G.countries.filter(c=>c.alive).length, dead:DEATH.slice()});
}
console.log('各局存活：'+runs.map(r=>r.alive).join(', '));
console.log('平均死亡 '+(runs.reduce((s,r)=>s+(25-r.alive),0)/runs.length).toFixed(1)+' 国/局');
runs.forEach((r,i)=>console.log(' 局'+(i+1)+'：'+(r.dead.join(' '))));
console.log('\\nAI 行动分布（累计）：');
Object.keys(HIST).forEach(function(k){
  const tot = Object.values(HIST[k]).reduce((a,b)=>a+b,0) || 1;
  const s = Object.keys(HIST[k]).sort((a,b)=>HIST[k][b]-HIST[k][a]).map(function(id){
    return id+' '+(HIST[k][id]/tot*100).toFixed(0)+'%';
  }).join(' · ');
  console.log(' '+k+'：'+s);
});
`;
vm.runInContext(src+'\n;\n'+driver, sandbox, {filename:'diag2.js'});