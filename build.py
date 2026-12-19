# Build Daily crit: index.html (artifact) and daily-crit-phone.html (single file).
# Sources in src/; images in img/ (processed from raw/<key>.jpg if present).
import json,urllib.parse,re,base64,io,os
from PIL import Image
G=os.path.dirname(os.path.abspath(__file__))+'/';S=G+'src/';RAW=G+'raw/'
os.makedirs(G+'img',exist_ok=True)
C={};[C.update(json.load(open(S+f))) for f in ('credits.json','credits2.json')]
C.pop('savoye',None)
out={k:{'author':a or 'see file page','lic':l,'page':'https://commons.wikimedia.org/wiki/File:'+urllib.parse.quote(f.replace(' ','_'))} for k,(f,a,l) in C.items()}
out.update(json.load(open(S+'creditsx.json')))
for k in out:
    dst=G+f'img/{k}.jpg'
    if not os.path.exists(dst) and os.path.exists(RAW+f'{k}.jpg'):
        im=Image.open(RAW+f'{k}.jpg').convert('RGB');im.thumbnail((1200,1200));im.save(dst,quality=80,optimize=True,progressive=True)
have={f[:-4] for f in os.listdir(G+'img')}
out={k:v for k,v in out.items() if k in have}
deep=open(S+'deep.js').read()+'\nconst DEEP=Object.fromEntries(Object.entries(DEEP_ALL).map(([k,v])=>[k,v.filter(x=>CREDITS[x[0]])]).filter(([k,v])=>v.length));'
src='\n'.join(open(S+f).read() for f in ('precedents.js','photo3.js','tech.js'))+'\nconst CREDITS='+json.dumps(out,ensure_ascii=False)+';\n'+deep
t=open(S+'template.html').read().replace('/*DATA*/',src)
open(G+'index.html','w').write(t)
root=re.search(r':root\{color-scheme:light dark;(.*?)\}\n',t,re.S)
pairs=re.findall(r'(--[a-z]+):light-dark\((#[0-9a-f]+),(#[0-9a-f]+)\)',root.group(1))
p=t.replace(root.group(0),':root{color-scheme:light dark;'+';'.join(f'{k}:{a}' for k,a,b in pairs)+'}\n@media(prefers-color-scheme:dark){:root{'+';'.join(f'{k}:{b}' for k,a,b in pairs)+'}}\n')
p=re.sub(r':root\[data-theme=light\].*?\n','',p)
def uri(k):
    im=Image.open(G+f'img/{k}.jpg');im.thumbnail((760,760));b=io.BytesIO();im.save(b,'JPEG',quality=64,optimize=True,progressive=True)
    return 'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()
p=p.replace('const PRECEDENTS=','const IMGS={'+','.join(f'"{k}":"{uri(k)}"' for k in sorted(have))+'};\nconst PRECEDENTS=',1)
p=p.replace('<img src="img/${id}.jpg"','<img src="${IMGS[id]}"')
p=p.replace('window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});','start({});').replace('window.claude?.hot?.snapshot?.(()=>S);','')
os.makedirs(G+'dist',exist_ok=True);open(G+'dist/daily-crit-phone.html','w').write(p)
print('built',len(t)//1024,'KB;',len(p)//1024,'KB phone;',len(have),'images')
