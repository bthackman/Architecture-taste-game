import sys, json, time
sys.path.insert(0,'/tmp/wmtools'); import wm
M = json.load(open(sys.argv[1]))
for pid, cats in M.items():
    allr=[]; seen=set()
    for c in cats:
        try:
            res, subs = wm.cat(c)
        except Exception as e:
            print(pid, c, "ERR", e); continue
        if not res and not subs: print(pid, "EMPTY", c)
        allr += res
        for s in subs:
            sl=s.lower()
            if any(k in sl for k in ("interior","inside","detail","plan","drawing","section","exterior","facade","façade","courtyard","hall","dome")):
                try:
                    r2,_=wm.cat(s[9:]); allr+=r2; print(pid,"  sub",s,len(r2))
                except Exception as e: print(pid,"suberr",s)
                time.sleep(1)
        print(pid, c, len(res), [s[9:] for s in subs][:15], flush=True)
        time.sleep(1)
    out=[]
    for r in allr:
        if r["title"] not in seen: seen.add(r["title"]); out.append(r)
    json.dump(out, open(f"/tmp/wmcache/cat_{pid}.json","w"))
