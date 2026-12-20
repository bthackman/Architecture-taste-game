import sys, re, subprocess, html, time
UA="DailyCritPersonalStudy/1.0"
for url in sys.argv[1:]:
    h=subprocess.run(["curl","-s","-L","-m","60","-A",UA,url],capture_output=True).stdout.decode("utf8","ignore")
    imgs=[]
    for m in re.finditer(r'(https://www\.architecturalrecord\.com/ext/resources/[^"\'\s?]+\.(?:jpg|jpeg|webp|png))', h):
        u=m.group(1)
        if any(k in u for k in ("Contact/","Natives/","Issues/20","Static_","files/","/CEU","sitemaps")): continue
        if u not in imgs: imgs.append(u)
    caps=re.findall(r'<figcaption[^>]*>(.*?)</figcaption>', h, re.S)
    print("==",url, len(imgs)); 
    for i,u in enumerate(imgs): print(" ",i,u)
    for c in caps[:30]: print("   cap:",html.unescape(re.sub("<[^>]+>","",c)).strip()[:150])
    time.sleep(10)
