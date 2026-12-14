/* ============================================================
   三十年 · 无头回归脚本
   用法：node tools/sim.js            默认 8 局/格
        node tools/sim.js 12         指定局数
        NO_CRISIS=1 node tools/sim.js   关掉结构性危机做 A/B 对照
   输出：6 国 × 5 策略的 30 年 GDP 增长、玩家死亡率、世界存活率。
   目的：改动前后跑同一份脚本，数字漂了就说明平衡被动了。
   ============================================================ */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const FILES = [
  'engine.js', 'nations.js', 'diplomacy.js', 'diplo-events.js',
  'chains.js', 'crisis.js', 'chains-run.js', 'factions.js'
].filter(f => !(process.env.NO_CRISIS === '1' && f === 'crisis.js'));

/* 可复现的伪随机：线性同余，够用 */
let seed = Number(process.env.SEED || 20261213);
function nextRandom() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

const M = Object.create(Math);
M.random = nextRandom;

const store = {};
const sandbox = {
  console,
  Math: M,
  process,
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  }
};
vm.createContext(sandbox);

const src = FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');

const driver = `
const STRATEGIES = {
  '治理': ['ind','tech','anti','agr'],
  '躺平': [],
  '开放': ['open','open','tech','dip'],
  '军备': ['mil','mil','borrow'],
  '福利': ['wel','wel','borrow']
};
/* 危机里的选择倾向：这是测试约定，不是游戏规则。
   每种策略在五类结构危机里各选一条，合起来才是一条完整的路线：
   治理押长期，躺平押拖，开放押流动，军备押硬扛，福利押分配。 */
const PICK = {
  '治理': { cx_tech:0, cx_pop:2, cx_debt:0, cx_trap:0, cx_gen:1, cx_fisc:1, cx_currency:2, cx_levy:1, cx_seize:2 },
  '躺平': { cx_tech:2, cx_pop:0, cx_debt:0, cx_trap:1, cx_gen:0, cx_fisc:2, cx_currency:0, cx_levy:2, cx_seize:0 },
  '开放': { cx_tech:1, cx_pop:1, cx_debt:0, cx_trap:2, cx_gen:2, cx_fisc:1, cx_currency:2, cx_levy:1, cx_seize:2 },
  '军备': { cx_tech:0, cx_pop:0, cx_debt:2, cx_trap:1, cx_gen:0, cx_fisc:0, cx_currency:1, cx_levy:0, cx_seize:1 },
  '福利': { cx_tech:2, cx_pop:1, cx_debt:1, cx_trap:2, cx_gen:2, cx_fisc:1, cx_currency:0, cx_levy:1, cx_seize:0 }
};

function runOne(en, stratName){
  newGame(en, null);
  const list = STRATEGIES[stratName];
  const picks = PICK[stratName] || {};
  const p = player();
  for(let y=0; y<TOTAL_YEARS; y++){
    if(!p.alive) break;
    for(let i=0;i<list.length && G.ap>0;i++) doAction(list[i]);
    const res = endYear();
    let cg = 0;
    while(G.pendingChain && cg < 8){
      const cur = CHAIN_RUN.current(G);
      const n = (cur && cur.step.choices.length) || 1;
      const want = (cur && picks[cur.chain.id] !== undefined) ? picks[cur.chain.id] : 0;
      CHAIN_RUN.choose(G, Math.min(want, n-1));
      cg++;
    }
    if(res && res.end) break;
  }
  const rep = finalReport();
  return { growth: rep.gdpGrowth, alive: G.countries.filter(c=>c.alive).length,
           cause: p.cause, marks: rep.marks || [] };
}

function cell(en, strat, n){
  let g = 0, a = 0, dead = 0;
  const causes = {};
  for(let i=0;i<n;i++){
    const r = runOne(en, strat);
    g += r.growth; a += r.alive;
    if(r.cause){ dead++; causes[r.cause] = (causes[r.cause]||0)+1; }
  }
  const top = Object.keys(causes).sort(function(x,y){ return causes[y]-causes[x]; })[0];
  return { growth: g/n, alive: a/n, dead, cause: top };
}

const NATIONS_X = ['乾国','美国','德国','巴西','尼日利亚','新加坡'];
const EN = { '乾国':'China','美国':'United States of America','德国':'Germany',
             '巴西':'Brazil','尼日利亚':'Nigeria','新加坡':'Singapore' };
const STRATS = Object.keys(STRATEGIES);
const rounds = Number(process.argv[2] || 8);

const rows = [];
let worldAlive = 0, worldCells = 0, worldN = 0;

NATIONS_X.forEach(function(cn){
  const row = { nation: cn };
  STRATS.forEach(function(s){
    const r = cell(EN[cn], s, rounds);
    row[s] = r;
    worldAlive += r.alive * rounds;
    worldCells += rounds;
    worldN = 25;
  });
  rows.push(row);
});

function pad(s, n){ s = String(s); while(s.length < n) s += ' '; return s; }

let out = '';
out += pad('国家/策略', 10);
STRATS.forEach(function(s){ out += pad(s, 20); });
out += '\\n';
rows.forEach(function(row){
  out += pad(row.nation, 10);
  STRATS.forEach(function(s){
    const r = row[s];
    let t = (r.growth>=0?'+':'') + r.growth.toFixed(0) + '%';
    if(r.dead) t += ' 崩' + r.dead + '/' + rounds + (r.cause ? '(' + r.cause + ')' : '');
    out += pad(t, 20);
  });
  out += '\\n';
});

let bad = [];
rows.forEach(function(row){
  if(row['治理'].growth <= row['躺平'].growth) bad.push(row.nation);
});

out += '\\n世界平均存活：' + (worldAlive / worldCells).toFixed(1) + ' / ' + worldN + ' 国';
out += '（相当于每局死 ' + (worldN - worldAlive/worldCells).toFixed(2) + ' 国）\\n';
out += '核心校验 治理>躺平：' + (bad.length ? '失败 → ' + bad.join('、') : '通过') + '\\n';
out += '玩家平均死亡率：' + (rows.reduce(function(s,row){
  return s + STRATS.reduce(function(a,s2){ return a + row[s2].dead; }, 0);
},0) / (rows.length * STRATS.length * rounds) * 100).toFixed(0) + '%（35 格 × 每格 ' + rounds + ' 局）\\n';

console.log(out);

// A2 长任探针：虚拟 leader 任期20年，验证15年后 ind/tech 存量按百分比加速掉血
newGame('China');
const pc = player();
pc.leader = { since: G.year - 20 };
const probe = [];
for(let y=0; y<30 && pc.alive; y++){
  settle(pc);
  if(y%5===4) probe.push('第'+(y+1)+'年 ind='+pc.ind.toFixed(0)+' tech='+pc.tech.toFixed(0)+' corr='+pc.corr.toFixed(0));
}
console.log('\\n=== M21 长任探针（虚拟任期20年，tenure恒>15）===');
console.log(probe.join('，'));

// A1 长任 vs 短任完整30年对局（带 leader），看 gdp 十五年后是否掉头
newGame('China');
const Lt = player();
Lt.leader = { since: G.year - 20 };
const lg = [];
for(let y=0; y<30 && Lt.alive; y++){
  settle(Lt);
  if(y%5===4) lg.push('第'+(y+1)+'年 gdp='+Lt.gdp.toFixed(0));
}
newGame('China');
const St = player();
const sg = [];
for(let y=0; y<30 && St.alive; y++){
  if(y%2===0) St.leader = { since: G.year };
  settle(St);
  if(y%5===4) sg.push('第'+(y+1)+'年 gdp='+St.gdp.toFixed(0));
}
console.log('\\n=== A1 长任(20年) vs 短任(2年一换) gdp 轨迹 ===');
console.log('长任：'+lg.join('，'));
console.log('短任：'+sg.join('，'));
`;

vm.runInContext(src + '\n;\n' + driver, sandbox, { filename: 'thirty-years-bundle.js' });