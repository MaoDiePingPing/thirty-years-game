const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const FILES = ['engine.js','nations.js','diplomacy.js','diplo-events.js','chains.js','crisis.js','chains-run.js','factions.js'];
let seed = 20261213;
function nextRandom(){ seed = (seed*1664525+1013904223)>>>0; return seed/4294967296; }
const M = Object.create(Math); M.random = nextRandom;
const store = {};
const sandbox = { console, Math: M, localStorage: { getItem:k=>store[k]||null, setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];} } };
vm.createContext(sandbox);
const src = FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const driver = `
const en = process.env.EN || 'China';
const list = ['ind','tech','anti','agr'];
newGame(en, null);
const p = player();
for(let y=0;y<TOTAL_YEARS;y++){
  for(let i=0;i<list.length && G.ap>0;i++) doAction(list[i]);
  const res = endYear();
  let chs = [];
  while(G.pendingChain){
    const cur = CHAIN_RUN.current(G);
    chs.push(cur ? cur.chain.name : '?');
    CHAIN_RUN.choose(G, +(process.env.PICK||0));
  }
  console.log(G.year-1, 'gdp', p.gdp.toFixed(0), 'stab', p.stab.toFixed(0), 'legit', p.legit.toFixed(0), 'unrest', p.unrest.toFixed(0), 'debt/gdp', (p.debt/Math.max(60,p.gdp)).toFixed(2), 'tres', p.treasury.toFixed(0), p.alive?'':'DEAD', chs.join(','));
  if(!p.alive || (res && res.end)) break;
}
console.log('结局', finalReport().title, finalReport().gdpGrowth.toFixed(0)+'%', finalReport().cause||'', (finalReport().marks||[]).join('|'));
`;
sandbox.process = process;
vm.runInContext(src+'\n;\n'+driver, sandbox, {filename:'diag3.js'});