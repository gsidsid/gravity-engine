from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import json,sys
mission=sys.argv[1]
name=Path('surveys/'+mission+'.json')
site=json.loads(name.read_text())
for title,high in [('contact',-900),('roof',-270)]:
 img=Image.new('RGB',(1322,902),(19,24,33))
 d=ImageDraw.Draw(img)
 def point(x,z):return round((x+3960)/6),round((z+4200)/6)
 def rect(x,z,u,v):return point(x-u,z-v)+point(x+u,z+v)
 for j,row in enumerate(site['profile']):
  for i,h in enumerate(row):
   val=max(0,min(140,int((h+807)*.14)))
   d.rectangle((i*4,j*4,i*4+3,j*4+3),fill=(19+val,26+val,38+val))
 if title=='contact':
  for x,z,a,b,r,*h in site['streets']:
   d.line([point(x,z),point(a,b)],fill='#429ea8',width=max(1,int(r/3)))
 for x,z,u,v,f,h in sorted(site['mass'],key=lambda a:a[-1]):
  if h<high:continue
  color=next(c for up,c in [(-550,'#345562'),(-400,'#587c8c'),(-250,'#728b73'),(-150,'#bfd4a6'),(-50,'#f9c97b'),(25,'#dd8556'),(150,'#de5257'),(4000,'#edccff')] if h<up)
  d.rectangle(rect(x,z,u,v),fill=color,outline='#192430' if min(u,v)>14 else None)
 for x,z,r in site['pads']:
  d.ellipse(rect(x,z,r,r),outline='#00fff9',width=2)
 for x in range(-3600,4000,600):
  for y in range(-4200,1201,600):
   a,b=point(x,y)
   d.line((a-6,b,a+6,b),fill='#ffffff')
   d.line((a,b-6,a,b+6),fill='#ffffff')
   if y%1200==0:d.text((a+2,b+2),str(x),fill='#fff',stroke_width=2,stroke_fill='#222')
   if x in (-3600,0,3600):d.text((a+2,b+16),str(y),fill='#87edff',stroke_width=2,stroke_fill='#222')
 d.text((20,20),mission+' / '+title+' / 6m per pixel / runway BELOW',fill='#eee',stroke_fill='#111',stroke_width=2)
 img.save(name.with_name(mission+'-'+title+'.png'))
