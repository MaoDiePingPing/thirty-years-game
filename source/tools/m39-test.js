/* m39-test.js — M39：新手任务链推进、百科五板块、悬浮词典
   用法：node tools/m39-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT,'tutorial.js'),'utf8'), sandbox);
vm.runInContext('globalThis.TUTORIAL=TUTORIAL; globalThis.CODEX=CODEX; globalThis.TOOLTIPS=TOOLTIPS;', sandbox);
const TUT = sandbox.TUTORIAL, CODEX = sandbox.CODEX, TOOLTIPS = sandbox.TOOLTIPS;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 三步任务齐全，动作标签正确 --- */
console.log('\n--- T1 任务链结构 ---');
check('T1 共 3 步', TUT.STEPS.length===3, 'n='+TUT.STEPS.length);
check('T1 第1步=立国策', TUT.STEPS[0].act==='focus');
check('T1 第2步=辨近臣', TUT.STEPS[1].act==='court');
check('T1 第3步=看防线', TUT.STEPS[2].act==='war');

/* --- T2 动作提前完成跳步，否则按回合推进，完成后收束 --- */
console.log('\n--- T2 推进逻辑 ---');
(function(){
  const G = {turn:0};
  check('T2 开局停在第1步', TUT.current(G).act==='focus');
  TUT.notify(G,'focus');
  check('T2 立国策后跳到第2步', TUT.current(G).act==='court');
  G.turn = 1;
  check('T2 未动作，回合推进仍在第2步', TUT.current(G).act==='court');
  G.turn = 2;
  check('T2 回合推进到第3步', TUT.current(G).act==='war');
  TUT.notify(G,'war');
  check('T2 完成第3步后收束', TUT.current(G)===null);
})();

/* --- T3 跳过引导后不再出现 --- */
console.log('\n--- T3 跳过 ---');
(function(){
  const G = {turn:0};
  TUT.dismiss(G);
  check('T3 跳过后 current 为空', TUT.current(G)===null);
})();

/* --- T4 百科五板块齐全 --- */
console.log('\n--- T4 百科 ---');
check('T4 五板块', CODEX.length===5, 'n='+CODEX.length);
check('T4 含财政板块', /财政/.test(CODEX[0].t));
check('T4 含危机崩溃板块', /崩溃|危机/.test(CODEX[4].t));

/* --- T5 悬浮词典覆盖关键数字 --- */
console.log('\n--- T5 悬浮词典 ---');
check('T5 国库词条', !!TOOLTIPS['国库']);
check('T5 官僚门词条', !!TOOLTIPS['官僚门']);
check('T5 政治资本词条', !!TOOLTIPS['政治资本']);

/* --- T6 渲染：任务条写出提示文案 --- */
console.log('\n--- T6 渲染 ---');
(function(){
  const G = {turn:0};
  const box = {innerHTML:''};
  TUT.render(G, box);
  check('T6 任务条含第1步提示', /基建|国策/.test(box.innerHTML), box.innerHTML.slice(0,60));
})();

console.log('\n==== M39 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
