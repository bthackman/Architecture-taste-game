import sys, json, os, time, io
sys.path.insert(0,'/tmp/wmtools'); import wm
from PIL import Image, ImageDraw
key=sys.argv[1]; idx=[int(x) for x in sys.argv[2].split(",")]
res=json.load(open(f"/tmp/wmcache/{key}.json"))
tiles=[]
for i in idx:
    u=res[i]["thumb"]
    if not u: continue
    u=wm.turl(u,330)
    fn=f"/tmp/wmcache/t_{key}_{i}.jpg"
    if not os.path.exists(fn):
        try: open(fn,"wb").write(wm.get(u,binary=True)); time.sleep(1)
        except Exception as e: print("fail",i,e); continue
    try: im=Image.open(fn).convert("RGB")
    except Exception: continue
    im.thumbnail((300,300)); t=Image.new("RGB",(300,320),"white"); t.paste(im,(0,20))
    ImageDraw.Draw(t).text((4,4),str(i),fill="red"); tiles.append(t)
cols=5; rows=(len(tiles)+cols-1)//cols
S=Image.new("RGB",(cols*300,rows*320),"white")
for k,t in enumerate(tiles): S.paste(t,((k%cols)*300,(k//cols)*320))
S.save(f"/tmp/wmcache/sheet_{key}.jpg",quality=80); print(f"/tmp/wmcache/sheet_{key}.jpg")
