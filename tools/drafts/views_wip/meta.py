import sys, json
key=sys.argv[1]; res=json.load(open(f"/tmp/wmcache/{key}.json"))
for i in sys.argv[2].split(","):
    r=res[int(i)]; print(i, json.dumps({"author":r["author"],"lic":r["lic"],"page":r["page"]},ensure_ascii=False))
