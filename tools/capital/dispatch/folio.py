"""Layout genuine client frames at their full aspect ratio. Hosted runner only."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,sys
sites=['spaceport','snowport','dustport']
ports=['Range','Frost','Copper']
climates=['ALPINE','ICE','BADLANDS']
highlight=['#8fcfbc','#99bfe5','#e2a072']
chalk='#dee5e5'
muted='#9eaeb3'
grounds='#101519'
source=Path('plates')
def font(h,weight=''):
    name='DejaVuSans'+weight+'.ttf'
    return ImageFont.truetype(str(next(Path('/usr/share/fonts').rglob(name))),h)

def sheet(path,title,note,legend,rows):
    W=832
    H=W*9//16
    side,gap,top,bottom=56,20,218,78
    rhythm=H+76
    page=Image.new('RGB',(side*2+3*W+2*gap,top+len(rows)*rhythm+bottom),grounds)
    d=ImageDraw.Draw(page)
    def write(x,y,s,size=23,c=chalk,face='',anchor='la'):
        d.text((x,y),s,font=font(size,face),fill=c,anchor=anchor)
    write(side,33,title,47,chalk,'-Bold')
    write(page.width-side,57,legend,22,muted,'Mono','ra')
    d.line((side,110,page.width-side,110),'#465055',2)
    for i,port in enumerate(ports):
        x=side+i*(W+gap)
        write(x,144,port,38,chalk,'-Bold')
        write(x+W,156,climates[i],26,highlight[i],'Mono','ra')
    for j,row in enumerate(rows):
        y=top+j*rhythm
        for i,(flight,id,desc) in enumerate(row):
            place=source/str(flight)/sites[i]
            frame=place/(id+'.jpg')
            meta=json.loads((place/'frames.json').read_text())
            record=next(r for r in meta if r['name']==id)
            assert record['taken'][2]=='whole',(frame,record)
            photo=Image.open(frame)
            assert abs(photo.width/photo.height-W/H)<.006,(frame,photo.size)
            x=side+i*(W+gap)
            page.paste(photo.resize((W,H),Image.Resampling.LANCZOS),(x,y))
            write(x,y+H+15,desc,25)
            write(x+W,y+H+17,'%02d'%flight,20,muted,'Mono','ra')
            print(frame,desc,photo.size)
    d.line((side,page.height-bottom-5,page.width-side,page.height-bottom-5),'#465055',2)
    write(side,page.height-bottom+18,note,22,muted)
    page.save(path+'.jpg',quality=95,subsampling=0)
    page.resize((1440,round(1440*page.height/page.width)),Image.Resampling.LANCZOS).save(path+'-small.jpg',quality=93,subsampling=0)
    print('wrote',path,page.size)
if __name__=='__main__':
    sheet('ports','Three industrial ports','Flight client captures from pass 26 with the earlier lighting. Full frames, unchanged colors.','HOMEWORLD     /     ARRIVALS',[
     [(26,'forecourt','The cantilever above the city'),(26,'district','The flight deck on the shelf'),(26,'district','The foundry above the works')],
     [(26,'carrier','Carrier bay 04'),(26,'vaults','Three cuts through the ridge'),(26,'diagonal','Hull assembly and the plate crane')],
     [(26,'roofwalk','Solar glass and rain troughs'),(26,'roofwalk','Snow trays and heated grates'),(26,'roofwalk','Dust filters and sun screens')],
     [(26,'upper-bridge','Recessed apron control'),(26,'flight-lock','Pressure doors'),(26,'quench','The exchange tower')]
    ])
    sheet('shifts','The working city','Flight client captures from pass 26 with the earlier lighting. Full frames, unchanged colors.','HOMEWORLD     /     CONSTRUCTION',[
     [(26,'build-105','Over the installation floor'),(26,'build-110','Transferring the formwork'),(26,'build-103','Erecting the upper floors')],
     [(26,'assembly-105','Glazing rack and travel rails'),(26,'lift-form','Reinforcement at the next pour'),(26,'assembly-103','The steel delivery platform')],
     [(26,'portico','The stone gallery'),(26,'portico','Sheltered window returns'),(26,'portico','Sun baffles over the gallery')]
    ])
