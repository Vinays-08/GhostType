const assert=require('node:assert/strict')
const src=require('node:fs').readFileSync('extension.js','utf8')
const commands={},doc={version:1,lineCount:1,lineAt:()=>({range:{end:0}})}
let code='',bar={show(){},hide(){}}
const window={createStatusBarItem:()=>bar,onDidChangeActiveTextEditor(){},showQuickPick:()=> 'Sample',showTextDocument:()=>window.activeTextEditor={edit(fn){fn({insert(_,c){code+=c;doc.version++}});return true},revealRange(){}},setStatusBarMessage(){}}
const v={window,workspace:{openTextDocument:()=>doc},commands:{registerCommand(k,f){commands[k]=f}},Selection:class{},TextEditorRevealType:{},StatusBarAlignment:{}}
const api={}
const frames=new Function('require','exports','setTimeout',src+'\nreturn frames')(()=>v,api,f=>f())
for (const input of ['','abc','  a\r\n\t😀\n','\n  \n','हिन्दी','class Demo {\n    int x;\n}']) {
 const seq=[...frames(input)]
 assert.equal(seq.map(f=>f[0]).join(''),input.replace(/\r\n?/g,'\n'))
 assert(seq.every(f=>f[1]>0))
}
assert.deepEqual([...frames('main')].map(f=>f[1]),[110,85,65,55])
api.activate({subscriptions:[]})
commands[bar.command]().then(()=>{assert(code.includes('Hello, Vinay!'));assert.equal(bar.command,'ghosttype.start');console.log('passed')})
