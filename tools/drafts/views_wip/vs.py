import sys
from PIL import Image, ImageDraw
# usage: vs.py out.jpg file1 file2 ... ; tiles 2 columns, 700px wide
fs=sys.argv[2:]; W=700; tiles=[]
for f in fs:
    im=Image.open(f).convert("RGB"); im.thumbnail((W,560)); t=Image.new("RGB",(W,580),"white"); t.paste(im,(0,20))
    ImageDraw.Draw(t).text((4,4),f.split("/")[-1]+f" {Image.open(f).size}",fill="red"); tiles.append(t)
cols=2; rows=(len(tiles)+1)//2
S=Image.new("RGB",(cols*W,rows*580),"white")
for k,t in enumerate(tiles): S.paste(t,((k%cols)*W,(k//cols)*580))
S.save(sys.argv[1],quality=85)
