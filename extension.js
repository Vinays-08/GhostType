const v = require('vscode'), w = v.window
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
// Keep a predictable rhythm for narration across repeated recordings.
function* frames(text) {
  const lines = text.replace(/\r\n?/g,'\n').split('\n')
  for (let i=0; i<lines.length; i++) {
    const line=lines[i]
    const indent=line.match(/^[ \t]*/)[0]
    if(indent) yield [indent,30]
    const body=line.slice(indent.length)
    for(const [token] of body.matchAll(/[\p{L}\p{M}\p{N}_$]+|./gsu)){
      let index=0
      for(const ch of token){
        const ms=/\s/.test(ch)?45 : /[,():]/.test(ch)?145 :
          /[;{}]/.test(ch)?210 : [110,85,65,55][Math.min(index,3)]
        yield [ch,ms]
        index++
      }
    }
    if(i<lines.length-1){
      const boundary=!body.trim() || /[{}:]\s*$/.test(body)
      yield ['\n',boundary?680:body.length>60?500:280]
    }
  }
}
let session, bar, speed = 1
function refresh(){
  if (!session) {
    bar.command='ghosttype.start'
    bar.text='$(play) GhostType'
    bar.tooltip='Start GhostType demo'
    bar.show()
    return
  }
  bar.command='ghosttype.pause'
  bar.tooltip='Click to pause or resume demo'
  bar.text = '$(record) GhostType Demo  ' + (session.paused?'Paused':'Playing') + '  ' + speed + 'x'
  bar.show()
}
function stop(){ session = null; refresh() }
async function start(){
  if(session) return w.showInformationMessage('Stop the current demo first.')
  const s = session = {}
  try {
    const source = w.activeTextEditor
    const choice = await w.showQuickPick([...(source?['Current file or selection']:[]),'Browse local file','Public GitHub file URL','Sample Java program','Visual Demo • Java correction',...(source?['Visual Demo • Current file or selection']:[])],{placeHolder:'Choose code for playback in a new tab'})
    if(!choice) return
    if(choice.startsWith('Visual')) return visual(choice.includes('Java')?null:source)
    let code, language
    if(choice.startsWith('Sample')){
      code='class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, Vinay!");\n    }\n}\n'
      language='java'
    }else if(choice.startsWith('Public')){
      const url=await w.showInputBox({prompt:'Paste a public github.com/owner/repo/blob/branch/path link'})
      if(!url) return
      const match=url.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/blob\/([^?#]+)/)
      if(!match) throw Error('Use a GitHub file link containing /blob/.')
      const response=await fetch('https://raw.githubusercontent.com/'+match[1]+'/'+match[2],{signal:AbortSignal.timeout(15000)})
      if(!response.ok) throw Error('GitHub returned '+response.status)
      const decoder=new TextDecoder('utf-8',{fatal:true})
      code=''
      for await(const chunk of response.body){
        code+=decoder.decode(chunk,{stream:true})
        if(code.length>100000) throw Error('Choose a smaller file.')
      }
      code+=decoder.decode()
      language=({py:'python',js:'javascript',java:'java',ts:'typescript',cpp:'cpp',c:'c',html:'html',css:'css',json:'json',rs:'rust',go:'go'})[match[2].split('.').pop()]||'plaintext'
    }else{
      let doc=source?.document
      if(choice.startsWith('Browse')){
        const files=await w.showOpenDialog({canSelectMany:false})
        if(!files) return
        doc=await v.workspace.openTextDocument(files[0])
      }
      language=doc.languageId
      code=doc.getText(choice.startsWith('Current')&&!source.selection.isEmpty?source.selection:undefined)
    }
    if(!code||code.length>100000||code.includes('\0')) throw Error('Select 1–100,000 characters of text.')
    if(session!==s) return
    const doc=await v.workspace.openTextDocument({language,content:''})
    const editor=await w.showTextDocument(doc,{preview:false})
    s.editor=editor
    let version=doc.version
    refresh()
    await sleep(1200)
    for(const [ch,delay] of frames(code)){
      while(session===s && s.paused) await sleep(80)
      if(session!==s) return
      if(doc.isClosed||doc.isUntitled===false||doc.version!==version||w.activeTextEditor!==editor) throw Error('Output changed. Playback stopped.')
      const end=doc.lineAt(doc.lineCount-1).range.end
      const ok=await editor.edit(b=>b.insert(end,ch),{undoStopBefore:false,undoStopAfter:false})
      if(!ok||doc.version!==version+1) throw Error('Edit interrupted.')
      version=doc.version
      const pos=doc.lineAt(doc.lineCount-1).range.end
      editor.selection=new v.Selection(pos,pos)
      editor.revealRange(editor.selection,v.TextEditorRevealType.InCenterIfOutsideViewport)
      await sleep(delay/speed)
    }
    if(session===s) w.setStatusBarMessage('GhostType demo complete',3000)
  }catch(e){if(session===s) w.showWarningMessage('GhostType • '+e.message)}
  finally{if(session===s) stop()}
}
exports.activate=context=>{
  bar=w.createStatusBarItem(v.StatusBarAlignment.Left,100)
  context.subscriptions.push(bar,w.onDidChangeActiveTextEditor(editor=>{
    if(session?.editor && session.editor!==editor){session.paused=true;refresh()}
  }))
  const commands={start,stop,pause(){if(session?.editor===w.activeTextEditor && session?.editor){session.paused=!session.paused;refresh()}},faster(){speed=Math.min(8,speed*2);refresh()},slower(){speed=Math.max(.25,speed/2);refresh()}}
  for(const [id,fn] of Object.entries(commands)) context.subscriptions.push(v.commands.registerCommand('ghosttype.'+id,fn))
  refresh()
}
exports.deactivate=()=>{session=null}

function visual(source){
  const code=source?source.document.getText(source.selection.isEmpty?undefined:source.selection):
    'class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, Vinay!");\n    }\n}'
  if(!code || code.length>100000) return w.showWarningMessage('Choose 1–100,000 characters.')
  const panel=w.createWebviewPanel('ghosttype.visual','GhostType • Visual Demo',v.ViewColumn.Active,{enableScripts:true,retainContextWhenHidden:true,localResourceRoots:[]})
  const nonce=require('crypto').randomBytes(18).toString('hex')
  const data=JSON.stringify(code.replace(/\r\n?/g,'\n')).replace(/</g,'\\u003c')
  panel.webview.html=`<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'">
<style nonce="${nonce}">
body{margin:0;padding:0;background:#10151e;color:#e1edff;font:14px system-ui}
header,footer{display:flex;align-items:center;gap:12px;padding:16px;flex-wrap:wrap}
b{color:#70e3c2;letter-spacing:1px}button,select{background:#26344a;color:white;border:0;padding:8px 12px;border-radius:6px;cursor:pointer}
button:hover{background:#39526c}main{height:calc(100vh - 180px);overflow:auto;scroll-behavior:smooth;padding:20px 0}
.line{white-space:pre-wrap;overflow-wrap:anywhere;font:17px/30px Consolas,monospace;padding:0 30px 0 64px;position:relative;min-height:30px}
.line:before{content:attr(data-n);position:absolute;left:12px;color:#8499bc}
.active{background:#1a3041;box-shadow:inset 3px 0 #70e3c2}
i{border-left:2px solid #70e3c2}
svg{position:fixed;pointer-events:none;transition:transform .32s ease;left:0;top:0;filter:drop-shadow(1px 2px 2px black)}
footer{color:#ffcf85}
</style>
<header><b>GHOSTTYPE · DEMO</b><button id="toggle">Play</button><button id="restart">Restart</button>
<select aria-label="Playback speed" id="rate"><option value=".6">Slow</option><option selected value="1">Normal</option><option value="2">Fast</option></select>
<label><input type="checkbox" id="review" checked> Review lines</label></header>
<main></main><footer>Ready · Press Play</footer>
<svg width="24" height="31" viewBox="0 0 24 31"><path fill="white" stroke="#111" stroke-width="1.6" d="M2 2 L21 18 L13 18 L18 28 L13 30 L8 20 L2 26 Z"/></svg>
<script nonce="${nonce}">(${runVisual.toString()})(${data},${!source},${frames.toString()})</script>`
}
function runVisual(code,sample,steps){
  const q=s=>document.querySelector(s), main=q('main'), note=q('footer'), arrow=q('svg'), button=q('#toggle')
  const caret=document.createElement('i')
  let active,timer,playing=false,stream,done=false
  function move(){
    const rect=caret.getBoundingClientRect()
    arrow.style.transform='translate('+Math.min(innerWidth-25,rect.right+5)+'px,'+(rect.top+10)+'px)'
  }
  function focus(row){
    active?.classList.remove('active')
    active=row
    row.classList.add('active')
    row.append(caret)
    caret.scrollIntoView({block:'nearest'})
    move()
  }
  main.onscroll=window.onresize=move
  function newline(){
    const row=document.createElement('div')
    row.className='line'
    row.dataset.n=main.childElementCount+1
    row.append(document.createTextNode(''))
    main.append(row)
    focus(row)
  }
  function* play(){
    newline()
    for(const [ch,delay] of steps(code)){
      note.textContent='Playback · Line '+active.dataset.n
      if(ch==='\n'){
        if(q('#review').checked && active.previousElementSibling && main.childElementCount%3===0){
          const current=active
          note.textContent='Review · Previous line'
          focus(current.previousElementSibling)
          yield 950
          focus(current)
          yield 400
        }
        newline()
        note.textContent='Playback · Line '+active.dataset.n
        yield Math.max(370,delay)
      }else{
        const text=active.firstChild
        if(sample && ch==='l' && text.data.endsWith('System.out.print')){
          note.textContent='Correction demo · printIn → println (lowercase L)'
          text.appendData('In')
          move()
          yield 1400
          for(let j=0;j<2;j++){text.deleteData(text.length-1,1);move();yield 220}
        }
        text.appendData(ch)
        move()
        if(caret.getBoundingClientRect().bottom>main.getBoundingClientRect().bottom) caret.scrollIntoView({block:'nearest'})
        yield delay
      }
    }
  }
  function tick(){
    const next=stream.next()
    if(next.done){playing=false;done=true;button.textContent='Replay';note.textContent='Demo complete';return}
    timer=setTimeout(tick,next.value/Number(q('#rate').value))
  }
  function start(){
    clearTimeout(timer)
    main.replaceChildren()
    stream=play()
    done=false
    playing=true
    button.textContent='Pause'
    tick()
  }
  button.onclick=()=>{
    if(!stream||done)return start()
    playing=!playing
    button.textContent=playing?'Pause':'Resume'
    if(playing)tick()
    else clearTimeout(timer)
  }
  q('#restart').onclick=start
}
