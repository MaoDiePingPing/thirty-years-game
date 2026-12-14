const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const FILES = ['engine.js','nations.js','diplomacy.js','diplo-events.js','chains.js','chains-run.js','factions.js'];
let seed = 999;
function nextRandom(){ seed = (seed*1664525+1013904223)>>>0; return seed/4294967296; }
const M = Object.create(Math); M.random = nextRandom;
const store = {};
const sandbox = { console, Math: M, localStorage: { getItem:k=>store[k]||null, setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];} } };
vm.createContext(sandbox);
const src = FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const driver = `
newGame('China', null);
for(let y=0;y<TOTAL_YEARS;y++){
  const res = endYear();
  if(res && res.end) break;
  while(G.pendingChain){ CHAIN_RUN.choose(G,0); }
}
const dead = G.countries.filter(c=>!c.alive);
console.log('年：'+G.year+' 存活 '+G.countries.filter(c=>c.alive).length+'/'+G.countries.length);
dead.forEach(c=>console.log('  死 '+c.name+' ['+c.regime+'] '+c.cause+' 死于'+ (c._dy||'?') +' gdp='+c.gdp.toFixed(0)+' debt/gdp='+(c.debt/Math.max(60,c.gdp)).toFixed(2)+' stab='+c.stab.toFixed(0)+' legit='+c.legit.toFixed(0)));
G.countries.filter(c=>c.alive).sort((a,b)=>a.gdp-b.gdp).slice(0,8).forEach(c=>console.log('  弱 '+c.name+' gdp='+c.gdp.toFixed(0)+' treas='+c.treasury.toFixed(0)+' stab='+c.stab.toFixed(0)+' legit='+c.legit.toFixed(0)+' debt/gdp='+(c.debt/Math.max(60,c.gdp)).toFixed(2)));
`;
vm.runInContext(src+'\n;\n'+driver, sandbox, {filename:'diag.js'});