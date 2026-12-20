import sys, json, glob, urllib.parse
sys.path.insert(0,'/tmp/wmtools'); import wm
ids=sys.argv[1].split(",")
titles={}
for pid in ids:
    d=json.load(open(f"/home/user/architecture-taste-game/src/library/{pid}.json"))
    for v in d["views"]:
        p=v["credit"]["page"]
        if "commons.wikimedia.org/wiki/File:" in p:
            titles[urllib.parse.unquote(p.split("/wiki/")[1]).replace("_"," ")]=pid
tl=list(titles)
for i in range(0,len(tl),40):
    j=wm.api({"action":"query","format":"json","titles":"|".join(tl[i:i+40]),"prop":"categories","cllimit":"max","clshow":"!hidden"})
    norm={n["to"]:n["from"] for n in j.get("query",{}).get("normalized",[])}
    for pg in j.get("query",{}).get("pages",{}).values():
        t=norm.get(pg["title"],pg["title"])
        print(titles.get(t,t), "|", [c["title"][9:] for c in pg.get("categories",[])])
