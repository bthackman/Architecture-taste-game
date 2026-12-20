import sys, os, time, subprocess
UA="DailyCritPersonalStudy/1.0"
done=set()
while True:
    lines=[l.rstrip("\n").split("\t") for l in open("/tmp/queue.txt") if "\t" in l]
    todo=[(o,u) for o,u in lines if not os.path.exists(o) and o not in done]
    if not todo:
        if os.path.exists("/tmp/dl.stop"): break
        time.sleep(3); continue
    o,u=todo[0]; d=90; ok=False
    for i in range(40):
        p=subprocess.run(["curl","-s","-L","-A",UA,"-o",o+".part","-w","%{http_code}","--max-time","90",u],capture_output=True)
        c=p.stdout.decode()
        if c=="200": os.rename(o+".part",o); ok=True; break
        if c in ("404","403","400"): break
        print("429wait",d,flush=True); time.sleep(d); d=min(d*1.3,300)
    if not ok:
        done.add(o); print("FAIL",c,o,u,flush=True)
    else: print("ok",o,flush=True)
    time.sleep(6)
