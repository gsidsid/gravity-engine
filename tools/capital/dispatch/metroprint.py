from PIL import Image,ImageDraw,ImageFont
import math, json,sys
from pathlib import Path
def typeface(n,bold=False,fixed=False):
    return ImageFont.truetype(str(next(Path('/usr/share/fonts').rglob('DejaVuSans'+('Mono' if fixed else '')+('-Bold' if bold else '')+'.ttf'))),n)
def drawMap(folder,filename,passenger=False):
    width,height = 3480,1588
    base="#0b1218"
    img=Image.new("RGB",(width,height),base)
    d=ImageDraw.Draw(img)
    hi="#e8eeee"
    dim="#a7b7c4"
    pale="#b6cee9"
    hcol="#e5a45c"
    magenta="#e3aac5"
    teal="#83d3c3"
    colors = [dim,teal,magenta,"#d6dca4","#9bb6de","#cc855a","#eab978","#cfa548"]
    def text(x,y,word,f=24,colour=dim,strong=False,fix=False,anchor='la'):
        d.text((x,y),word,font=typeface(f,strong,fix),fill=colour,anchor=anchor)
    text(60,38,"Cities and their catchments",55,hi,True)
    text(width-60,56,"SETTLEMENT SURVEY    /    SAME SCALE",26,teal,False,True,"ra")
    d.line((60,136,width-60,136),"#35444c",2)
    for i,(port,name,tag,old,accent) in enumerate([('spaceport','Range','ALPINE',1429,teal),('snowport','Frost','ICE',1125,pale),('dustport','Copper','BADLANDS',1795,hcol)]):
        path=folder/port
        with open(path/'live.json') as f:c=json.load(f)["capital"]
        w=c["wards"]
        area=lambda a:sum(4*u*v/1e6 for _,_,u,v,*_ in a)
        out=c.get("districts",[])
        core=area(w[:out[0][1]]) if out else area(w)
        left=60+i*1130
        top=266
        n=1100
        scale=n/115000
        mx=left+n/2
        mz=top+n/2
        def pos(x,z):
            return (mx+x*scale,mz+z*scale)
        def fillBox(x,z,u,v,c,s,color):
            d.polygon([pos(x+i*u*c+j*v*s,z-i*u*s+j*v*c) for i,j in ((-1,-1),(-1,1),(1,1),(1,-1))],fill=color)
        text(left,160,name,42,hi,True)
        text(left+n,172,tag,24,accent,False,True,"ra")
        text(left,217,f"{area(w):,.0f} km² developed   ·   {old:,} km² previously",26)
        d.rectangle((left,top,left+n,top+n),fill="#101b24",outline="#263941",width=2)
        for offset in range(-50000,50001,10000):
            d.line([pos(offset,-57500),pos(offset,57500)],"#1e303c",1)
            d.line([pos(-57500,offset),pos(57500,offset)],"#1e303c",1)
        for r in range(10000,50001,10000):
            d.ellipse([pos(-r,-r),pos(r,r)],outline="#293e48",width=1)
        for x,y,z,a,b,h,_,_ in c["walks"]:
            d.line([pos(x,z),pos(a,h)],'#47606d',2)
        for x,z,u,v,y,_,k,s,first,count,use,seed in w:
            fillBox(x,z,u,v,k,s,["#7095a7","#99b5bf","#c6dfdc"][min(2,max(0,int(count/9)))])
        for line,first,count,stop,kind,mode in out:
            for x,z,u,v,_,_,k,s,*_ in w[first:first+count]:
                fillBox(x,z,u,v,k,s,colors[kind])
        if passenger:
            r=json.load(open(path/'travel.json'))
            for route in r['corridors']:
                d.line([pos(x,z) for x,_,z,*_ in route['points']],fill='#669996' if route['mode']==2 else '#947452',width=3)
            for seg in r['urban']:
                d.line([pos(x,z) for x,_,z,*_ in seg],fill='#b1f6e6',width=3)
        for line,first,count,stop,kind,mode in out:
            x,z=w[stop][:2]
            lx,lz=pos(x,z)
            size=10 if mode==2 else 6
            d.ellipse([lx-size,lz-size,lx+size,lz+size],fill=base,outline=colors[kind],width=3)
        if 'gate' in c:
            x,z,_,_,co,si,_=c['gate']
            for a,b,u,v,*_ in json.load(open("apps/web/src/sandbox/urban/admiralty/anchorages.json"))[tag.lower()]:
                fillBox(x+co*a+si*b,z-si*a+co*b,u,v,co,si,"#f3b553")
            x0,z0=pos(x,z)
            d.line([x0,z0-5,x0+51,z0-56,x0+158,z0-56],hi,2)
            text(x0+56,z0-85,"PORT",19,hi,True,True)
        text(left+24,top+22,f"{core:,.0f} km²  core",24,hi,False,True)
        text(left+24,top+59,["8 satellites","Continuous shelf","30 communities"][i] if len(out)==[8,0,30][i] else str(len(out))+" centres",24,accent)
        text(left+17,top+n-62,'10 km',20,hi,False,True)
        d.line((left+19,top+n-29,left+19+scale*10000,top+n-29),hi,5)
        text(left,top+n+22,['Education, medicine and commuter towns','Year-round transit on the heated shelf','A compact port with mining and service towns'][i],25,hi)
    for j,label in enumerate(['Core streets','Academy','Medical','Residential','Mixed','Extraction','Communes','Fabrication']):
        x=60+j*417
        d.rectangle((x,1484,x+23,1507),fill=colors[j])
        text(x+40,1480,label,24)
    text(60,1532,("Regional roads and rail use the surveyed interchange positions." if passenger else "The circles mark local interchanges. Long-distance connections are still in progress.")+"    Developed area sums occupied street decks, including stacked levels.",23)
    img.save(filename+'.jpg',quality=96,subsampling=0)
    img.resize((1740,794),Image.Resampling.LANCZOS).save(filename+'-small.jpg',quality=94,subsampling=0)
drawMap(Path('saves'),sys.argv[1],'--service' in sys.argv)
