/* 结构性危机实测：触发率 / 触发年 / 延迟账单是否落地 / 选项差异 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname);
const FILES = ['engine.js','nations.js','diplomacy.js','diplo-events.js','chains.js','crisis.js','chains-run.js','factions.js'];

let seed = Number(process.env.SEED || 777);
function rnd(){ seed = (seed*1664525 + 1013904223) >>> 0; return seed/4294967296; }
const M = Object.create(Math); M.random = rnd;
const store = {};
const sandbox = { console, Math:M, process,
  localStorage:{ getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];} } };
vm.createContext(sandbox);
const src = FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');

const driver = `
const STRAT = {
  '治理': ['ind','tech','anti','agr'],
  '躺平': [],
  '开放': ['open','open','tech','dip'],
  '军备': ['mil','mil','borrow'],
  '福利': ['wel','wel','borrow'],
  '乱花': ['ind','mil','wel','ind']
};

function runOne(en, stratName, pick){
  newGame(en, null);
  const list = STRAT[stratName];
  const p = player();
  const fired = [];      // {id, turn}
  const bills = [];      // 账单日志
  const marks = [];
  for(let y=0; y<TOTAL_YEARS; y++){
    if(!p.alive) break;
    for(let i=0;i<list.length && G.ap>0;i++) doAction(list[i]);
    const before = (p.pending||[]).length;
    const res = endYear();
    // 记录本年挂起的危机
    let cg = 0;
    while(G.pendingChain && cg < 8){
      const cur = CHAIN_RUN.current(G);
      if(cur && cur.chain && cur.chain.tag === '结构'){
        fired.push({ id: cur.chain.id, turn: G.turn });
      }
      const idx = Math.min(pick, (cur && cur.step.choices.length-1) || 0);
      CHAIN_RUN.choose(G, idx);
      cg++;
    }
    // 检查日志里是否出现账单文本
    const last = G.log.slice(0,10).map(l=>l.text||l.msg||'');
    last.forEach(function(t){
      if(/路线成了|路线错了|延退落地|移民补上|机器换人见了效|展期条款开始执行/.test(t)) bills.push({turn:G.turn, t:t.slice(0,24)});
    });
    if(res && res.end) break;
  }
  return { fired, bills, growth: finalReport().gdpGrowth, marks: (p.marksLog||[]) };
}

function summary(en, strat, pick, n){
  const count = {}; const years = {}; const bills = {}; let g = 0; const marks = {};
  for(let i=0;i<n;i++){
    const r = runOne(en, strat, pick);
    g += r.growth;
    r.fired.forEach(function(f){
      count[f.id] = (count[f.id]||0)+1;
      (years[f.id] = years[f.id] || []).push(f.turn);
    });
    r.bills.forEach(function(b){
      const k = b.t.replace(/[^\\u4e00-\\u9fa5]/g,'').slice(0,6);
      bills[k] = (bills[k]||0)+1;
    });
    r.marks.forEach(function(m){ marks[m] = (marks[m]||0)+1; });
  }
  const avgYears = {};
  Object.keys(years).forEach(function(k){
    avgYears[k] = (years[k].reduce((a,b)=>a+b,0)/years[k].length).toFixed(1);
  });
  return { growth: g/n, count, avgYears, bills, marks };
}

const out = [];
['乾国','美国','巴西','尼日利亚','新加坡'].forEach(function(cn){
  const EN = { '乾国':'China','美国':'United States of America','巴西':'Brazil','尼日利亚':'Nigeria','新加坡':'Singapore' };
  ['治理','躺平','乱花'].forEach(function(s){
    const r = summary(EN[cn], s, 0, 6);
    out.push(cn + '/' + s + '  增长 ' + r.growth.toFixed(0) + '%'
      + '  危机 ' + JSON.stringify(r.count)
      + '  平均触发年 ' + JSON.stringify(r.avgYears)
      + '  账单 ' + JSON.stringify(r.bills));
  });
});
console.log(out.join('\\n'));
console.log('\\n--- 选项差异（乾国/治理，pick=0/1/2） ---');
['0','1','2'].forEach(function(k){
  const r = summary('China','治理',Number(k),6);
  console.log('pick='+k+'  增长 '+r.growth.toFixed(0)+'%  标记 '+JSON.stringify(r.marks));
});
`;

vm.runInContext(src + '\n;\n' + driver, sandbox, { filename: 'crisis-bundle.js' });
