const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync('ui.js','utf8');
const a=src.indexOf('const EFFECT_NAMES');
const b=src.indexOf('function renderChain');
const ctx={}; vm.createContext(ctx); vm.runInContext(src.slice(a,b)+';globalThis.E=effectText;',ctx);
const cs=fs.readFileSync('crisis.js','utf8');
const c2={PENDING:{},clamp:v=>v}; vm.createContext(c2);
vm.runInContext(cs+';globalThis.C=CRISES;',c2);
c2.C.forEach(function(ch){
  console.log('■ '+ch.name+'  ('+ch.id+')  '+JSON.stringify(ch.when));
  ch.steps[0].choices.forEach(function(o){
    console.log('   '+o.label+'  →  '+ctx.E(o.effect));
  });
});
