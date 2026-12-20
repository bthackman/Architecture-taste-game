import sys, re, subprocess, html, time, os, json
from PIL import Image, ImageDraw
UA="DailyCritPersonalStudy/1.0"
pid=sys.argv[1]; urls=sys.argv[2:]
d=f"/tmp/ar/{pid}"; os.makedirs(d,exist_ok=True)
meta=json.load(open(f"{d}/meta.json")) if os.path.exists(f"{d}/meta.json") else []
for url in urls:
    h=subprocess.run(["curl","-s","-L","-m","60","-A",UA,url],capture_output=True).stdout.decode("utf8","ignore")
    # body portion: figures
    figs=re.findall(r'<figure.*?</figure>', h, re.S)
    found=[]
    for f in figs:
        m=re.search(r'(https://www\.architecturalrecord\.com/ext/resources/[^"\'\s?]+\.(?:jpg|jpeg|webp|png))', f)
        if not m: continue
        c=re.search(r'<figcaption[^>]*>(.*?)</figcaption>', f, re.S)
        cap=html.unescape(re.sub("<[^>]+>"," ",c.group(1))).strip() if c else ""
        u=m.group(1)
        if any(k in u for k in ("Contact/","Natives/","Static_","/2026/%2ADecember/")): continue
        if u not in [x[0] for x in found]: found.append((u,re.sub(r"\s+"," ",cap)))
    if not found:  # fallback: all article images
        for m in re.finditer(r'(https://www\.architecturalrecord\.com/ext/resources/[^"\'\s?]+\.(?:jpg|jpeg|webp|png))', h):
            u=m.group(1)
            if any(k in u for k in ("Contact/","Natives/","Issues/20","Static_","files/","/2026/%2ADecember/","Gilder")): continue
            if u not in [x[0] for x in found]: found.append((u,""))
    for u,cap in found:
        n=len(meta); fn=f"{d}/{n:02d}.jpg"
        b=subprocess.run(["curl","-s","-L","-m","60","-A",UA,u+"?width=1600"],capture_output=True).stdout
        open(fn+".tmp","wb").write(b)
        try:
            im=Image.open(fn+".tmp").convert("RGB"); im.save(fn,quality=92); os.remove(fn+".tmp")
            meta.append({"n":n,"src":u,"article":url,"cap":cap,"size":im.size})
        except Exception as e: print("bad",u,e); continue
        time.sleep(1)
    time.sleep(5)
json.dump(meta,open(f"{d}/meta.json","w"),indent=0)
tiles=[]
for m in meta:
    im=Image.open(f"{d}/{m['n']:02d}.jpg"); im.thumbnail((300,260)); t=Image.new("RGB",(300,280),"white"); t.paste(im,(0,20))
    ImageDraw.Draw(t).text((4,4),f"{m['n']} {m['size'][0]}x{m['size'][1]} {m['cap'][:30]}",fill="red"); tiles.append(t)
cols=5; rows=(len(tiles)+cols-1)//cols
S=Image.new("RGB",(cols*300,max(1,rows)*280),"white")
for k,t in enumerate(tiles): S.paste(t,((k%cols)*300,(k//cols)*280))
S.save(f"{d}/sheet.jpg",quality=80)
for m in meta: print(m["n"],m["size"],m["cap"][:90],m["src"][-50:])
