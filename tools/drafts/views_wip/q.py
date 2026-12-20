import sys, json
sys.path.insert(0,'/tmp/wmtools'); import wm
key=sys.argv[1]; pid=sys.argv[2]; idx=[int(x) for x in sys.argv[3].split(",")]
res=json.load(open(f"/tmp/wmcache/{key}.json"))
with open("/tmp/queue.txt","a") as f:
    for i in idx:
        r=res[i]; w=1280 if r["w"]>=r["h"] else 960
        u=wm.turl(r["thumb"],w) if r["w"]>w else r["thumb"].split("?")[0].replace("thumb.wikimedia","upload.wikimedia")
        if r["w"]<=w:  # original
            import urllib.parse
            u="https://upload.wikimedia.org/wikipedia/commons/"+""  # resolved below
            u=None
        if u is None:
            # derive original url from thumb url
            t=r["thumb"].split("?")[0].replace("https://thumb.wikimedia.org/","https://upload.wikimedia.org/")
            u=t.replace("/thumb/","/").rsplit("/",1)[0] if "/thumb/" in t else t
        f.write(f"/tmp/cand/{pid}__{key[:20]}_{i}.jpg\t{u}\n")
        print(pid,i,r["title"][5:60],u[-50:])
