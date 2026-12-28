"""Compile the licensed lettering into directed loops and indexed lids.
No font engine, download, script evaluation or canvas needed in the game.
Run on the manual study runner, not during loading or a normal build."""
import re, traceback, urllib.error
import urllib.request, urllib.parse, math, json, hashlib, io, string
from functools import lru_cache
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from shapely import set_precision, Polygon, constrained_delaunay_triangles
from shapely.geometry.polygon import orient
from shapely.ops import unary_union, polygonize
import uharfbuzz as hb

revision='d50d12f162efc7bde4ce60f64b03949c56c9f317'
base='https://raw.githubusercontent.com/google/fonts/'+revision+'/ofl/'
# One optical cut per sign painter. Keep the selected axis coordinates
# frozen in the export so display cases and perpendicular blades match.
families={
 'mill':('fraunces','Fraunces','Fraunces[SOFT,WONK,opsz,wght].ttf',dict(wght=686,opsz=46,SOFT=22,WONK=1)),
 'book':('newsreader','Newsreader Italic','Newsreader-Italic[opsz,wght].ttf',dict(wght=654,opsz=29)),
 'job':('zillaslab','Zilla Slab Bold','ZillaSlab-Bold.ttf',{}),
 'optic':('spacegrotesk','Space Grotesk','SpaceGrotesk[wght].ttf',dict(wght=664)),
 'hire':('teko','Teko','Teko[wght].ttf',dict(wght=630)),
 'bus':('anybody','Anybody','Anybody[wdth,wght].ttf',dict(wght=799,wdth=119)),
 'coil':('chivomono','Chivo Mono','ChivoMono[wght].ttf',dict(wght=671)),
 'press':('archivoblack','Archivo Black','ArchivoBlack-Regular.ttf',{}),
 'fine':('alegreyasans','Alegreya Sans ExtraBold','AlegreyaSans-ExtraBold.ttf',{}),
}
grid=1024
target=Path('merchantry')
target.mkdir(exist_ok=True)
sources={}
@lru_cache(None)
def fetch(path):
    url=base+urllib.parse.quote(path)
    for i in range(3):
        try:
            b=urllib.request.urlopen(url,timeout=28).read()
            break
        except urllib.error.HTTPError as e:
            if e.code==404 or i==2:raise
        except OSError:
            if i==2:raise
    sources[path]=hashlib.sha256(b).hexdigest()
    print('ofl/'+path,sources[path],len(b),flush=True)
    return b
def point(a,b,t=.5):
    return a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t
class Die(BasePen):
    def __init__(self,gs,r):
        super().__init__(gs)
        self.loops=[]
        self.r=r
    def _moveTo(self,p):
        self.p=p
        self.line=[p]
    def _lineTo(self,p):
        self.line.append(p)
        self.p=p
    def _qCurveToOne(self,q,b):
        a=self.p
        # Bound geometric chord error in cap units. Split until quadratic
        # midpoint to chord distance is less than 3 parts in 1024.
        error=math.dist(point(a,b),q)*self.r*.5
        n=max(1,math.ceil(math.sqrt(error/3.)))
        for i in range(1,n+1):
            t=i/n
            self._lineTo(point(point(a,q,t),point(q,b,t),t))
    def _closePath(self):
        coords=[(round(x*self.r),round(y*self.r)) for x,y in self.line]
        if len(set(coords))<3:return
        line=Polygon(coords)
        if line.area:
            self.loops.append(line)
    _endPath=_closePath

def sample(d):
    # Some variable masters mix winding conventions. Resolve every
    # contour cell by nonzero fill, including overlaps and detached dots.
    lines=[p.exterior for p in d.loops]
    def filled(cell):
        x,y=cell.representative_point().coords[0]
        winding=0
        for ring in lines:
            pts=list(ring.coords)
            for (a,b),(i,j) in zip(pts,pts[1:]):
                if min(b,j)<=y<max(b,j) and x<a+(i-a)*(y-b)/(j-b):
                    winding+=1 if j>b else -1
        return winding!=0
    shape=unary_union([p for p in polygonize(unary_union(lines)) if filled(p)])
    shape=set_precision(shape,1).simplify(1.93,preserve_topology=True)
    assert shape.is_valid and not shape.is_empty
    verts,ends,tris=[],[],[]
    for part in getattr(shape,'geoms',[shape]):
        piece=orient(part,1)
        for edge in [piece.exterior,*piece.interiors]:
            verts.extend((round(x),round(y)) for x,y in list(edge.coords)[:-1])
            ends.append(len(verts))
        for triangle in constrained_delaunay_triangles(piece).geoms:
            tri=orient(triangle,1).exterior
            tris.extend(verts.index((round(x),round(y))) for x,y in list(tri.coords)[:-1])
    assert len(set(verts))==len(verts) and len(tris)>0
    # Every internal directed edge has a mate. The open edges must match
    # precisely the ordered side-wall returns, including inner counters.
    seam=set()
    def edge(i,j):
        if (j,i) in seam: seam.remove((j,i))
        else:
            assert (i,j) not in seam
            seam.add((i,j))
    area=0
    for a,b,c in zip(*(iter(tris),)*3):
        (x,y),(u,v),(i,j)=(verts[q] for q in (a,b,c))
        delta=(u-x)*(j-y)-(v-y)*(i-x)
        assert delta>0
        area+=delta*.5
        edge(a,b);edge(b,c);edge(c,a)
    start=0
    for end in ends:
        for i in range(start,end): edge(start if i==end-1 else i+1,i)
        start=end
    assert len(seam)==0
    assert abs(shape.area-area)<.003*shape.area
    return [x for p in verts for x in p],ends,tris

def die(path,weight):
    data=fetch(path)
    tt=TTFont(io.BytesIO(data))
    params=weight
    gs=tt.getGlyphSet(location=params or None)
    cmap=tt.getBestCmap()
    font=hb.Font(hb.Face(data))
    if params:font.set_variations(params)
    cap=getattr(tt['OS/2'],'sCapHeight',0)
    ratio=grid/(cap or tt['glyf'][cmap[ord('H')]].yMax)
    def advance(text):
        run=hb.Buffer()
        run.add_str(text)
        run.guess_segment_properties()
        hb.shape(font,run,{'liga':False,'clig':False,'calt':False,'kern':True})
        assert len(run.glyph_positions)==len(text)
        return sum(item.x_advance for item in run.glyph_positions)
    characters=string.ascii_uppercase+string.digits+" '&-."
    if label in ('fine','book','mill','optic','job'):characters+=string.ascii_lowercase
    widths={ch:advance(ch) for ch in characters}
    pairs={}
    for a in characters:
        for b in characters:
            if ' ' in a+b:continue
            delta=round((advance(a+b)-widths[a]-widths[b])*ratio)
            if delta:pairs[a+b]=delta
    forms={}
    for ch in characters:
        w=round(widths[ch]*ratio)
        if ch==' ':
            forms[ch]=[w,[],[],[]]
            continue
        p=Die(gs,ratio)
        gs[cmap[ord(ch)]].draw(p)
        try: forms[ch]=[w,*sample(p)]
        except Exception:
            print('while cutting',path,weight,ch)
            raise
    costs=[len(t)//3+len(v) for w,v,l,t in forms.values()]
    print(weight,'lid + returns mean',round(sum(costs)/len(costs),1),'peak',max(costs),'pair adjustments',len(pairs))
    return dict(forms=forms,pairs=pairs)

def compact(v):
    return json.dumps(v,separators=(',',':'),ensure_ascii=True)

errors=[]
for label,(directory,name,file,styles) in families.items():
    try:
        license=fetch(directory+'/OFL.txt').decode('utf-8-sig').strip()
        assert 'SIL OPEN FONT LICENSE' in license.upper() and '*/' not in license
        path=directory+'/'+file
        form=die(path,styles)
        text='/*! @license\n'+ '\n'.join(row.rstrip() for row in license.splitlines())+'\n*/\n'
        text+='// Merchants. Cut from '+name+' '+compact(styles)+'\n'
        text+='// https://github.com/google/fonts/tree/'+revision+'/ofl/'+directory+'\n'
        text+='// Source file '+file+' SHA256 '+sources[path]+'\n'
        text+='// 1024 units per cap. Advance, XY, contours and triangulated lids.\n'
        text+="import type { Typeface } from '../letterpress/measure'\n\n"
        text+='export const '+label+': Typeface[0] = {\n  forms: {\n'
        for k,v in form['forms'].items():
            text+='    '+compact(k)+': '+compact(v)+',\n'
        text+='  },\n  pairs: '+compact(form['pairs'])+',\n}\n'
        (target/('cut'+label.title()+'.ts')).write_text(text)
        print(label,len(text),'bytes',len(form['forms']),'forms')
    except Exception:
        traceback.print_exc()
        errors.append(label)
        try:
            print(directory, re.findall('filename: "([^"]+)"',fetch(directory+'/METADATA.pb').decode('utf-8-sig')))
        except Exception:
            pass
(target/'licenses.json').write_text(json.dumps({'base':base,'sha256':sources},indent=2))
if errors:raise RuntimeError('Review '+repr(errors))
