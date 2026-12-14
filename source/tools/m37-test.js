/* m37-test.js — M37 情报迷雾：奸臣粉饰战报、特务/直臣见真章、断供预警延迟
   用法：node tools/m37-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','events-real.js','journal.js','leaders.js','war.js','graph.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`
;globalThis.__setG=function(v){G=v;}; globalThis.__NODE=NODEGRAPH;
`, sandbox);
const NODE = sandbox.__NODE;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 蒙蔽判定：宠臣/权臣在朝 → 蒙蔽；特务或直臣 → 见真章 --- */
console.log('\n--- T1 情报蒙蔽判定 ---');
(function(){
  const v1 = NODE.intelVeiled({court:{favoured:1,powerful:0,loyal:0}, secretPolice:false});
  check('T1 宠臣在朝 → 蒙蔽', v1===true, 'veil='+v1);
  const v2 = NODE.intelVeiled({court:{favoured:1,powerful:0,loyal:0}, secretPolice:true});
  check('T1 特务机构 → 不蒙蔽', v2===false, 'veil='+v2);
  const v3 = NODE.intelVeiled({court:{favoured:1,powerful:0,loyal:1}, secretPolice:false});
  check('T1 直臣在朝 → 不蒙蔽', v3===false, 'veil='+v3);
  const v4 = NODE.intelVeiled({court:{favoured:0,powerful:0,loyal:0}, secretPolice:false});
  check('T1 清朝 → 不蒙蔽', v4===false, 'veil='+v4);
})();

/* --- T2 战报粉饰：自家夸大、敌方压低、补给报满 --- */
console.log('\n--- T2 战报粉饰 ---');
(function(){
  const me = {mil:50, supply:0, court:{favoured:1}, secretPolice:false};
  const foe = {mil:80};
  const rep = NODE.warReport({}, me, foe);
  check('T2 蒙蔽：自家军力被夸大', rep.myMil > 50, 'myMil='+rep.myMil);
  check('T2 蒙蔽：敌方军力被压低', rep.foeMil < 80, 'foeMil='+rep.foeMil);
  check('T2 蒙蔽：补给报满', rep.supply===1, 'supply='+rep.supply);
  check('T2 蒙蔽标记置位', rep.veil===true);
  // 见真章：实数
  me.secretPolice = true;
  const rep2 = NODE.warReport({}, me, foe);
  check('T2 见真章：实数不粉饰', rep2.myMil===50 && rep2.foeMil===80 && rep2.veil===false,
    'myMil='+rep2.myMil+' foeMil='+rep2.foeMil);
})();

/* --- T3 断供预警延迟 2 回合 --- */
console.log('\n--- T3 断供预警延迟 ---');
(function(){
  const A = {treasury:0, supply:0.1, court:{favoured:1}, secretPolice:false};
  NODE.stepSupply({}, A);
  check('T3 首年断供：预警未亮（countdown='+A._cutoffCountdown+'）', !NODE.supplyAlert(A),
    'alert='+NODE.supplyAlert(A));
  NODE.stepSupply({}, A);
  check('T3 次年仍延迟', !NODE.supplyAlert(A), 'countdown='+A._cutoffCountdown);
  NODE.stepSupply({}, A);
  check('T3 第三年预警亮起', NODE.supplyAlert(A), 'countdown='+A._cutoffCountdown);
})();

/* --- T4 蒙蔽期攻势失败只给含糊话，预警后才明说断供 --- */
console.log('\n--- T4 含糊战况 vs 明说断供 ---');
(function(){
  const A = {id:'A',name:'甲',mil:120,treasury:0,supply:0,court:{favoured:1},secretPolice:false,alive:true};
  const B = {id:'B',name:'乙',mil:10,treasury:50,alive:true,nodes:null,links:null};
  const G = {year:2000, countries:[A,B], _frontier:[['A','fort','B','fort']]};
  sandbox.__setG(G);
  NODE.ensure(G,A); NODE.ensure(G,B);
  A._cutoffCountdown = 1; // 延迟未过
  const r1 = NODE.attackNode(G,'A','fort');
  check('T4 蒙蔽期：含糊战况，不明说断供', !r1.ok && /含糊|不明/.test(r1.msg) && !/补给断绝/.test(r1.msg), r1.msg);
  A._cutoffCountdown = 0; // 延迟已过
  const r2 = NODE.attackNode(G,'A','fort');
  check('T4 预警后：明说补给断绝', !r2.ok && /补给断绝/.test(r2.msg), r2.msg);
})();

console.log('\n==== M37 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
