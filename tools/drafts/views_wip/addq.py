# usage: addq.py pid idx,idx,...  (from /tmp/wmcache/cat_pid.json) or addq.py pid --key KEY idx..
import sys, json, re
args=sys.argv[1:]; pid=args[0]; key=f"cat_{pid}"
if args[1]=="--key": key=args[2]; idxs=args[3]
else: idxs=args[1]
res=json.load(open(f"/tmp/wmcache/{key}.json"))
meta=json.load(open("/tmp/candmeta.json")) if __import__("os").path.exists("/tmp/candmeta.json") else {}
with open("/tmp/q2.txt","a") as f:
    for i in [int(x) for x in idxs.split(",")]:
        r=res[i]; t=r["thumb"].split("?")[0].replace("https://thumb.wikimedia.org/","https://upload.wikimedia.org/")
        orig=t.replace("/thumb/","/").rsplit("/",1)[0] if "/thumb/" in t else t
        if r["w"]>1300 and not orig.lower().endswith((".tif",".tiff",".svg",".pdf",".webm")): u=re.sub(r"/\d+px-","/1280px-",t)
        elif orig.lower().endswith((".svg",".tif",".tiff")): u=re.sub(r"/\d+px-","/1280px-",t)
        else: u=orig
        o=f"/tmp/cand/{pid}_{key[:12]}_{i}.jpg"
        f.write(f"{o}\t{u}\n"); meta[o]={"title":r["title"],"author":r["author"],"lic":r["lic"],"page":r["page"]}
        print(o, r["title"][5:70], u[-40:])
json.dump(meta,open("/tmp/candmeta.json","w"),indent=0)
