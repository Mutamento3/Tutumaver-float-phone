const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = process.env.MARKET_SOURCE_ROOT || path.join(__dirname, '..');
function ast(file) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  assert.equal(tree.parseDiagnostics.length, 0, file + ' parses');
  return tree;
}
function find(tree, predicate) {
  let out;
  function visit(node) { if (out) return; if (predicate(node)) out=node; else ts.forEachChild(node,visit); }
  visit(tree); assert.ok(out, 'expected source node'); return out;
}
function run(source, context) {
  const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  return vm.runInNewContext(js,{...context,exports:{}});
}
function func(tree,name){return find(tree,n=>ts.isFunctionDeclaration(n)&&n.name?.text===name).getText(tree).replace(/^export\s+/,'');}
const runner=ast('components/app-market/custom-app-runner.tsx');
const host=ast('lib/custom-app-host-api.ts');
const group=ast('lib/group-chat-engine.ts');
const assembler=ast('lib/llm-prompt-assembler.ts');
const branch=find(runner,n=>ts.isIfStatement(n)&&n.expression.getText(runner)==='action === "ai.generateImage"').getText(runner);
const capability=find(runner,n=>ts.isPropertyAssignment(n)&&n.name.getText(runner)==='sdk'&&ts.isObjectLiteralExpression(n.initializer)).initializer.getText(runner);
const sdk=run('('+capability+')',{});
for (const [key,method] of [['ai','generateImage'],['db','list'],['tools','invoke'],['events','subscribe'],['ui','confirm'],['room','join'],['cloud','get'],['media','put'],['app','setBackgroundActivity'],['chat','mute']]) assert.ok(sdk[key].includes(method),key+'.'+method);
assert.equal(sdk.bridge,undefined);
for (const [name,actions] of [['bridgeActionNeedsSettingsStorage',['ai.generateImage','ai.chat','ai.embed','voice.tts','user.getProfile']],['bridgeActionNeedsKvStorage',['ai.generateImage','media.put','characters.list','tools.invoke','chat.openConversation']],['bridgeActionNeedsChatStorage',['characters.relations.read','chat.getCurrentSession']]]) {
  const fn=run(func(runner,name)+';'+name,{});
  for(const action of actions) assert.equal(fn(action),true,action);
}
let calls=0, confirms=0, imageArguments;
const result={dataUrl:'data:image/png;base64,AAA',mimeType:'image/png',prompt:'tree',usedReferenceImage:false};
const app={id:'market-test',name:'Market Test'};
const hostImage=run(func(host,'generateCustomAppImage')+';generateCustomAppImage',{
  cleanText:x=>String(x??'').trim(), optionalCustomAppTimeoutMs:()=>undefined,
  withOptionalCustomAppTimeout:async(_n,_l,fn)=>fn(undefined),
  generateImageFromConfiguredApi:async p=>{calls++;imageArguments=p;return result;},
});
async function simulate({allow=true,background=false,hidden=false,gesture=false,confirm=true,record={prompt:'tree'},busy=false}={}) {
  let ref={current:busy};
  const gate=run('async function gate(action, record){'+branch+'};gate',{
    requirePermission:()=>{if(!allow) throw Error('permission');},
    isBackgroundRunner:background,document:{visibilityState:hidden?'hidden':'visible'},
    launchRecord:{},imageRequestInFlightRef:ref,userGesture:gesture,
    window:{confirm:()=>{confirms++;return confirm;}},
    app,generateCustomAppImage:hostImage,
  });
  try{return await gate('ai.generateImage',record);}finally{assert.equal(ref.current,busy,'loading reset');}
}
(async()=>{
  await assert.rejects(()=>hostImage(app,{prompt:'tree',userInitiated:true}),/手动/);
  await assert.rejects(()=>simulate({allow:false,gesture:true}),/permission/);
  await assert.rejects(()=>simulate({background:true,gesture:true}),/后台/);
  await assert.rejects(()=>simulate({hidden:true,gesture:true}),/后台/);
  await assert.rejects(()=>simulate({confirm:false,record:{prompt:'tree',userInitiated:true}}),/取消/);
  await assert.rejects(()=>simulate({gesture:true,busy:true}),/正在/);
  assert.equal(calls,0);
  assert.equal((await simulate({gesture:true})).dataUrl,result.dataUrl);
  assert.equal(calls,1);assert.equal(confirms,1);assert.equal(imageArguments.userInitiated,true);assert.equal(imageArguments.appId,'custom_app:market-test');
  assert.equal((await simulate()).dataUrl,result.dataUrl);assert.equal(calls,2);assert.equal(confirms,2);
  let groupOptions;
  const groupFn=run(func(host,'generateCustomAppGroupText')+';generateCustomAppGroupText',{
    cleanText:x=>String(x??'').trim(),cleanUnboundedText:x=>String(x??'').trim(),
    cleanStringArray:x=>Array.isArray(x)?x.filter(y=>typeof y==='string'):typeof x==='string'?[x]:[],
    uniqueStrings:x=>[...new Set(x)], loadChatSessions:()=>[],loadCharacters:()=>[{id:'a'},{id:'b'}],
    resolvePromptProfile:()=>undefined,normalizeCustomAppGenerateMessages:()=>undefined,
    buildCustomAppChatTags:()=>['market'],
    hasPermission:(a,p)=>a.permissions.includes(p),
    readWorldActivations:id=>{assert.equal(id,'market-test');return [{id:'chosen',worldBookIds:['X'],activateAll:true,context:'x'},{id:'other',worldBookIds:['Y'],activateAll:true,context:'y'}];},
    generateGroupRawCompletion:async(_s,_h,o)=>{groupOptions=o;return {text:'ok'};},
    serializeCustomAppContextMessage:x=>x,createCustomAppGeneratedContextMessage:(_s,_i,x)=>x,
  });
  await groupFn({...app,permissions:['world.activate']},{characterIds:['a','b'],activationId:'chosen',worldBookIds:['Z']});
  assert.equal(groupOptions.rawBindingAppId,'custom_app:market-test');
  assert.deepEqual([...groupOptions.extraWorldBookIds],['Z','X']);assert.deepEqual([...groupOptions.forceActivatedWorldBookIds],['X']);assert.equal(groupOptions.worldBookActivationContext,'x');
  await groupFn({...app,permissions:[]},{characterIds:['a','b'],activateAllWorldBooks:true,worldBookIds:['Z']});
  assert.deepEqual([...groupOptions.extraWorldBookIds],[]);assert.deepEqual([...groupOptions.forceActivatedWorldBookIds],[]);
  const g=group.getText();assert.match(g,/rawBindingAppId\s*\|\|\s*"group_chat"/);assert.match(g,/extraWorldBookIds: options\?\.extraWorldBookIds/);assert.match(g,/enableWorldBooks === false\s*\?\s*\[\]/);
  const a=assembler.getText();assert.match(a,/!entry\.disable && \(input\.forceActivatedWorldBookIds\?\.includes\(wb\.id\) \|\| isWorldBookEntryActivated/);assert.match(a,/if \(entry\.disable\) return;\s*if \(input\.forceActivatedWorldBookIds\?\.includes\(wb\.id\) \|\| isWorldBookEntryActivated/);
  console.log('Market SDK: capability, storage hydration, manual image gate/permission/background/cancel/repeat, image binding and scoped group activation OK');
})().catch(e=>{console.error(e);process.exitCode=1;});
