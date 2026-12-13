import json,zipfile,xml.etree.ElementTree as ET
commands=[]
keys=[]
for id,title,key in zip(['start','pause','stop','faster','slower'],['Start Demo','Pause or Resume','Stop','Faster','Slower'],'spxfd'):
 c='ghosttype.'+id
 commands.append(dict(command=c,title='GhostType: '+title))
 keys.append(dict(command=c,key='ctrl+alt+'+key,when='editorTextFocus'))
p=dict(name='ghosttype-demo',displayName='GhostType Demo',publisher='vinay-local',version='1.2.0',description='Replay code in an untitled editor.',engines={'vscode':'^1.96.0'},main='./extension.js',contributes=dict(commands=commands,keybindings=keys))
p['activationEvents']=['onStartupFinished']+['onCommand:'+c['command'] for c in commands]
p['contributes']['menus']={'editor/context':[{'command':'ghosttype.start','group':'ghosttype'}]}
with open('package.json','w') as manifest: manifest.write(json.dumps(p,indent=2))
m='''<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011"><Metadata><Identity Language="en-US" Id="ghosttype-demo" Version="1.2.0" Publisher="vinay-local"/><DisplayName>GhostType Demo</DisplayName><Description xml:space="preserve">Replay code in an untitled editor.</Description><Categories>Other</Categories><Properties><Property Id="Microsoft.VisualStudio.Code.Engine" Value="^1.96.0"/></Properties></Metadata><Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation><Dependencies/><Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/></Assets></PackageManifest>'''
t='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+''.join(f'<Default Extension="{a}" ContentType="application/{b}"/>' for a,b in [('js','javascript'),('json','json'),('vsixmanifest','xml')])+'</Types>'
for xml in [m,t]: ET.fromstring(xml)
with zipfile.ZipFile('GhostType.vsix','w',8) as z:
 z.writestr('[Content_Types].xml',t)
 z.writestr('extension.vsixmanifest',m)
 z.writestr('extension/package.json',json.dumps(p,indent=2))
 z.write('extension.js','extension/extension.js')
assert zipfile.ZipFile('GhostType.vsix').testzip() is None
