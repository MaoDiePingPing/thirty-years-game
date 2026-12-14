/* m54-test.js — M54 官制本土化 / 政变轮盘 / 阵营绑定 / 视觉化
   用法：node tools/m54-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','cabinet.js','war.js','graph.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.G=G; globalThis.DIPLO=DIPLO; globalThis.CABINET=CABINET; globalThis.newGame=newGame;
globalThis.TEMPLATES=TEMPLATES; globalThis.REGIME_LABEL=REGIME_LABEL; globalThis.COUP_REGIMES=COUP_REGIMES;
globalThis.coupRevolution=coupRevolution; globalThis.focusStart=focusStart;`, sandbox);
const DIPLO = sandbox.DIPLO, CABINET = sandbox.CABINET;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 官制本土化：民主宪政用部长，本土人名，召见直接给资源 --- */
console.log('\n--- T1 官制本土化 ---');
(function(){
  const c = {regime:'民主宪政', id:'Germany'};
  CABINET.seed(c);
  const posts = c.cabinet.map(m=>m.post).join(',');
  check('T1 民主宪政：财政/国防/外交/司法部长', /财政部长/.test(posts)&&/国防部长/.test(posts)&&/外交大臣/.test(posts)&&/司法部长/.test(posts), posts);
  const allLatin = c.cabinet.every(m=>!/[一-龥]/.test(m.name));
  check('T1 德国大臣用本土拉丁人名', allLatin, c.cabinet.map(m=>m.name).join(','));
  const G = {ap:3, picked:[]};
  const pc0 = c.politicalCapital||0, lo0 = c.cabinet[0].loyalty;
  const r = CABINET.audience(G, c, 0);
  check('T1 召见财政部长：忠心+8、PC+3、耗 1 AP', r.ok && c.cabinet[0].loyalty>=lo0+7 && (c.politicalCapital||0)>=pc0+3 && G.ap===2,
    r.msg+' pc='+c.politicalCapital);
  const c2 = {regime:'军政府', id:'Russia'};
  CABINET.seed(c2);
  check('T1 军政府不用户部尚书', !/户部尚书|首辅/.test(c2.cabinet.map(m=>m.post).join(',')), c2.cabinet.map(m=>m.post).join(','));
})();

/* --- T2 政变轮盘：不死机、换政体、永久debuff、内阁大换血 --- */
console.log('\n--- T2 政变轮盘 ---');
(function(){
  const c = {regime:'军政府', alive:true, defeated:false, legit:60, unrest:80, corr:50, treasury:100, gridlock:0, factions:null};
  CABINET.seed(c);
  const before = c.cabinet.map(m=>m.name).join('|');
  const ok = sandbox.coupRevolution(c);
  check('T2 政变触发成功', ok===true);
  check('T2 政体切成候选之一（军政府/神权/技术官僚/寡头独裁）', sandbox.COUP_REGIMES.indexOf(c.regime)>=0, c.regime);
  check('T2 不死机 alive 保留、defeated 未置', c.alive!==false && !c.defeated, 'alive='+c.alive+' defeated='+c.defeated);
  check('T2 合法性垫底 40、永久debuff挂上', c.legit===40 && c.coupDebuff===true, 'legit='+c.legit+' debuff='+c.coupDebuff);
  check('T2 内阁大换血（新人名）', c.cabinet && c.cabinet.length===4 && c.cabinet.map(m=>m.name).join('|')!==before, 'n='+(c.cabinet&&c.cabinet.length));
  check('T2 一生只政变一次', sandbox.coupRevolution(c)===false);
  /* 神权国家锁工业化国策 */
  const g = {};
  const gz = {regime:'神权国家', focus:{done:['foundation'],active:null,progress:0}, treasury:999, politicalCapital:99};
  const r = sandbox.focusStart(g, gz, 'heavy');
  check('T2 神权国家点不了重工业', !r.ok && /神权/.test(r.msg), r.msg);
  const r2 = sandbox.focusStart(g, {regime:'神权国家', focus:{done:[],active:null,progress:0}, treasury:999, politicalCapital:99}, 'foundation');
  check('T2 神权国家仍可修根基', r2.ok, r2.msg);
})();

/* --- T3 开局阵营绑定：北约/欧共体/不结盟/东方，保护费 --- */
console.log('\n--- T3 阵营绑定与保护费 ---');
(function(){
  const G = sandbox.newGame('China', null);
  check('T3 中国入东方阵营', DIPLO.blocOf(G,'China')==='EAST', DIPLO.blocOf(G,'China'));
  check('T3 美国入北约', DIPLO.blocOf(G,'United States of America')==='NATO');
  check('T3 印度入不结盟', DIPLO.blocOf(G,'India')==='NA');
  check('T3 德法入欧共体', DIPLO.blocOf(G,'Germany')==='EU' && DIPLO.blocOf(G,'France')==='EU');
  check('T3 北约盟内不互战（美加同阵营）', DIPLO.sameBloc(G,'United States of America','Canada')===true);
  /* 保护费：非领袖按 GDP 1.2% 扣国库 */
  const p = G.countries[0];
  p.treasury = 100; p.gdp = 100; p.alive = true;
  const before = p.treasury;
  DIPLO.applyPacts(G);
  check('T3 非领袖年缴保护费（国库下降）', p.treasury < before, 'treasury '+before+'→'+p.treasury.toFixed(1));
})();

/* --- T4 新政体入库：寡头独裁 --- */
console.log('\n--- T4 政体库 ---');
(function(){
  check('T4 TEMPLATES 含寡头独裁', !!sandbox.TEMPLATES['寡头独裁']);
  check('T4 REGIME_LABEL 翻译寡头独裁', sandbox.REGIME_LABEL['寡头独裁']==='寡头独裁');
  check('T4 政变候选含寡头独裁', sandbox.COUP_REGIMES.indexOf('寡头独裁')>=0, sandbox.COUP_REGIMES.join(','));
})();

/* --- T5 视觉化静态检查：Emoji 表 / 进度条 / 断资红 / 门解析 --- */
console.log('\n--- T5 视觉化 ---');
(function(){
  const ui = fs.readFileSync(path.join(ROOT,'ui.js'),'utf8');
  const tut = fs.readFileSync(path.join(ROOT,'tutorial.js'),'utf8');
  check('T5 事件 Emoji 表（战事⚔️/灾荒🌪️/经济📉）', /TAG_EMOJI/.test(ui) && /⚔️/.test(ui) && /🌪️/.test(ui) && /📉/.test(ui));
  check('T5 国策进度条 █/░ 渲染', /█/.test(ui) && /░/.test(ui));
  check('T5 断资变红「资金链断裂，即将烂尾」', /资金链断裂，即将烂尾/.test(ui));
  check('T5 军队门悬停写明 35 哗变线', /低于 35 随时哗变/.test(tut));
  check('T5 财政门悬停写明断资烂尾', /烂尾/.test(tut));
})();

console.log('\n==== M54 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
