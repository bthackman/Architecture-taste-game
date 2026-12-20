import sys, json, os
from PIL import Image
G="/home/user/architecture-taste-game/"
def dump(d):
    lines=["{"]; keys=list(d)
    for i,k in enumerate(keys):
        v=d[k]; comma="," if i<len(keys)-1 else ""
        if k in ("views","sources","tech","notes","bf") and isinstance(v,list) and v:
            lines.append(f'  "{k}": [')
            for j,x in enumerate(v):
                lines.append("    "+json.dumps(x,ensure_ascii=False)+("," if j<len(v)-1 else ""))
            lines.append("  ]"+comma)
        else:
            lines.append(f'  "{k}": '+json.dumps(v,ensure_ascii=False)+comma)
    lines.append("}")
    return "\n".join(lines)+"\n"
spec=json.load(open(sys.argv[1]))
for pid,s in spec.items():
    fn=G+f"src/library/{pid}.json"; d=json.load(open(fn))
    have={v["vid"] for v in d["views"]}
    for v in s.get("views",[]):
        src=v.pop("src")
        crop=v.pop("crop",None)
        im=Image.open(src).convert("RGB")
        if v.pop("trim",True):
            from PIL import ImageChops
            bg=Image.new("RGB",im.size,(255,255,255)); diff=ImageChops.difference(im,bg).convert("L").point(lambda p:255 if p>18 else 0)
            bb=diff.getbbox()
            if bb and (bb[2]-bb[0])*(bb[3]-bb[1])<0.97*im.size[0]*im.size[1] and v["type"] not in ("plan","section","drawing"): im=im.crop(bb)
        if crop:
            W,H=im.size; im=im.crop((int(crop[0]*W),int(crop[1]*H),int(crop[2]*W),int(crop[3]*H)))
        if max(im.size)>1600: im.thumbnail((1600,1600),Image.LANCZOS)
        im.save(G+f"raw/{v['vid']}.jpg",quality=90)
        v.setdefault("hero",False)
        order=["vid","type","hero","photoQ","alt","alt_blind","credit","caption","ph","blur","q","a","fragment"]
        v={k:v[k] for k in order if k in v} | {k:v[k] for k in v if k not in order}
        if v["vid"] in have:
            d["views"]=[v if x["vid"]==v["vid"] else x for x in d["views"]]
        else: d["views"].append(v)
    if "moves" in s: d["subtract"]["moves"]=s["moves"]
    if "text" in s: d["subtract"]["text"]=s["text"]
    if "moveViews" in s:
        assert len(s["moveViews"])==len(d["subtract"]["moves"]), pid
        vids={v["vid"] for v in d["views"]}
        for m in s["moveViews"]: assert m is None or m in vids, (pid,m)
        d["subtract"]["moveViews"]=s["moveViews"]
    open(fn,"w").write(dump(d))
    print(pid, len(d["views"]), [v["type"] for v in d["views"]])
