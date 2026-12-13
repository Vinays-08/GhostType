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
    const choice = await w.showQuickPick([...(source?['Current file or selection']:[]),'Browse local file','Public GitHub file URL','Sample Java program'],{placeHolder:'Choose code for playback in a new tab'})
    if(!choice) return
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
