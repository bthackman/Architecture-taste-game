import sys, json, time, urllib.request, urllib.parse, re, os, html
UA = "DailyCritPersonalStudy/1.0"
API = "https://commons.wikimedia.org/w/api.php"
def get(url, binary=False, tries=8):
    import subprocess
    d = 5
    for i in range(tries):
        p = subprocess.run(["curl","-s","-L","-A",UA,"-w","\n%{http_code}","--max-time","90",url],capture_output=True)
        body, _, code = p.stdout.rpartition(b"\n")
        code = code.decode().strip()
        if code == "200":
            return body if binary else body.decode()
        if code in ("404","403","400"): raise RuntimeError(code+" "+url)
        time.sleep(d); d = min(d*2, 90)
    raise RuntimeError("failed " + url)
def turl(u, w):
    if not u: return u
    u=u.split("?")[0].replace("https://thumb.wikimedia.org/","https://upload.wikimedia.org/")
    return re.sub(r"/\d+px-", f"/{w}px-", u)
def strip(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()
def search(q, n=25, w=1600):
    p = {"action":"query","format":"json","generator":"search","gsrsearch":q,"gsrnamespace":6,"gsrlimit":n,
         "prop":"imageinfo","iiprop":"url|extmetadata|size","iiurlwidth":w}
    j = json.loads(get(API + "?" + urllib.parse.urlencode(p)))
    out = []
    for pg in sorted(j.get("query",{}).get("pages",{}).values(), key=lambda x: x.get("index",0)):
        ii = pg.get("imageinfo",[{}])[0]; m = ii.get("extmetadata",{})
        out.append({"title":pg["title"],"thumb":ii.get("thumburl"),"w":ii.get("width"),"h":ii.get("height"),
            "author":strip(m.get("Artist",{}).get("value")),"lic":strip(m.get("LicenseShortName",{}).get("value")),
            "page":ii.get("descriptionurl")})
    return out
if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "s":
        res = search(sys.argv[2], int(sys.argv[3]) if len(sys.argv)>3 else 25)
        key = re.sub(r"\W+","_",sys.argv[2])[:60]
        json.dump(res, open(f"/tmp/wmcache/{key}.json","w"), indent=0)
        for i,r in enumerate(res):
            print(i, r["title"][5:], r["w"], r["h"], "|", r["lic"], "|", r["author"][:40])

def api(p):
    for i in range(6):
        j = json.loads(get(API + "?" + urllib.parse.urlencode(p)))
        if "error" in j:
            time.sleep(10*(i+1)); continue
        return j
    return {}
def info(pages_json):
    out=[]
    for pg in sorted(pages_json.values(), key=lambda x: x.get("title")):
        if "imageinfo" not in pg: continue
        ii = pg["imageinfo"][0]; m = ii.get("extmetadata",{})
        out.append({"title":pg["title"],"thumb":ii.get("thumburl"),"w":ii.get("width"),"h":ii.get("height"),
            "author":strip(m.get("Artist",{}).get("value")),"lic":strip(m.get("LicenseShortName",{}).get("value")),
            "page":ii.get("descriptionurl"),"desc":strip(m.get("ImageDescription",{}).get("value"))[:160]})
    return out
def cat(c, n=200):
    p = {"action":"query","format":"json","generator":"categorymembers","gcmtitle":"Category:"+c,"gcmlimit":n,"gcmtype":"file|subcat",
         "prop":"imageinfo","iiprop":"url|extmetadata|size","iiurlwidth":1600}
    j = api(p); pages = j.get("query",{}).get("pages",{})
    subs = [pg["title"] for pg in pages.values() if pg.get("ns")==14]
    return info(pages), subs
def search2(q, n=30):
    p = {"action":"query","format":"json","generator":"search","gsrsearch":q,"gsrnamespace":6,"gsrlimit":n,
         "prop":"imageinfo","iiprop":"url|extmetadata|size","iiurlwidth":1600}
    return info(api(p).get("query",{}).get("pages",{}))
def show(key,res):
    json.dump(res, open(f"/tmp/wmcache/{key}.json","w"))
    for i,r in enumerate(res):
        print(i, r["title"][5:90], r["w"], r["h"], "|", r["lic"], "|", r["author"][:30])
if __name__ == "__main__" and sys.argv[1] in ("c","q"):
    key = re.sub(r"\W+","_",sys.argv[2])[:60]
    if sys.argv[1]=="c":
        res, subs = cat(sys.argv[2]); print("SUBCATS:", subs)
    else:
        res = search2(sys.argv[2])
    show(key,res)
