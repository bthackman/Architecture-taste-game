# Resumable downloader: one request at a time, 50 s gap, honours retry-after. Queue: queue2.txt (copy to /tmp/q2.txt). Candidate credits: cache/candmeta.json. Blocked 2026-12-20 15:28-16:10 (retry-after 600 on upload + API).
import os, time, subprocess, re, sys
UA="DailyCritPersonalStudy/1.0 (personal study)"
Q="/tmp/q2.txt"; GAP=50
done=set()
while True:
    lines=[l.rstrip("\n").split("\t") for l in open(Q) if "\t" in l] if os.path.exists(Q) else []
    todo=[(o,u) for o,u in lines if not os.path.exists(o) and o not in done]
    if not todo:
        if os.path.exists("/tmp/dl.stop"): break
        time.sleep(5); continue
    o,u=todo[0]
    p=subprocess.run(["curl","-s","-L","-A",UA,"-D","/tmp/dl.hdr","-o",o+".part","-w","%{http_code}","--max-time","90",u],capture_output=True)
    c=p.stdout.decode()
    if c=="200":
        os.rename(o+".part",o); print(time.strftime("%H:%M:%S"),"ok",o,flush=True)
    elif c=="429":
        h=open("/tmp/dl.hdr").read().lower(); m=re.findall(r"retry-after:\s*(\d+)",h)
        w=max(int(m[-1]) if m else 120,60); print(time.strftime("%H:%M:%S"),"429 wait",w,flush=True); time.sleep(w); continue
    else:
        done.add(o); print(time.strftime("%H:%M:%S"),"FAIL",c,o,u,flush=True)
    time.sleep(GAP)
