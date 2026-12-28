import { metal } from '../../port/metalwork'
import { type Coating } from '../../vessel/geometry'
import { type Bay, shelf } from './returnsJoinery'
import { edge, linen, pair, seal, soot, zinc } from './workbench'

const bale=[
  metal.grit(0xbda887),metal.grit(0x778886),metal.grit(0x7a4831),
  metal.grit(0xa6a99b),metal.grit(0x3d555f),metal.grit(0xd7cdb0),
]
const hemp=metal.grit(0xb8a589)
const binding=metal.cord(0x635a43)
const chalk=metal.ceramic(0xddccb0)
const copper=metal.satin(0xb07349)
const tag=metal.optic(0x627862)
const insulated=metal.enamel(0x35505a)

// A bolted shadow box enclosing an insulated steam recuperator. The
// exposed face is a charging plate and iron shutter, not a second window.
export function recuperator(b:Bay) {
  const {x,w,top,t,pan,at,box,lod,fine,view,bolt}=b
  const u=x-.147,y=1.648
  const axis=at(u,y,0),sides=fine?32:lod?16:10
  pan(insulated,u,y,.063,w-.356,1.426,.152,.138)
  t.band(seal,axis,.122,.236,.64,0,0,sides,view)
  t.band(lod?zinc:edge,axis,.202,.277,.629,.532,lod?.018:0,sides,view)
  t.band(b.trim,axis,.223,.247,.501,0,0,sides,view)
  t.band(copper,axis,.239,.274,.198,0,0,sides,view)
  box(b.accent,u,y,.293,.13,.693,.067)
  for(const hand of pair){
    const X=x+w*.5-.142+.071*hand
    t.pipe(hand>0?copper:zinc,at(X,y-.618,.138),at(X,top-.104,.138),.041,lod?10:6)
    for(const v of [1.193,2.198]){
      box(soot,X,v,.103,.128,.056,.235)
      if(fine)bolt(X,v,.2205,.013)
    }
    if(!lod)continue
    t.pipe(zinc,at(X,top-.129,.138),at(X-.137,top-.008,.138),.052,8)
  }
  pan(b.coat,x,top-.189,.103,w-.047,.336,.236,.056)
  if(!lod)return
  t.band(zinc,axis,.264,.32,.114,0,.018,sides,view)
  for(const s of pair){
    const r=.409*s
    box(seal,u+r,y,.257,.132,.325,.06)
    box(linen,u+r,y+.035,.29,.097,.085,.018)
    box(zinc,u+r,y-.084,.291,.079,.021,.026)
  }
  const step=w/11
  for(let i=-5;i<=5;i++){
    const X=x+step*.931*i
    pan(i===4?tag:soot,X,top-.198,.223,step*.619,.109,.017,.024)
    if(fine)box(zinc,X,top-.153,.24,step*.604,.014,.032)
  }
  if(fine)for(let i=0;i<14;i++){
    const a=Math.PI*i/7
    bolt(u+.577*Math.sin(a),y+.577*Math.cos(a),.277,.019)
  }
}

// Each package is on an individual overhead trolley. Rectangular flat
// work only. The upper fold and the paper seal overlap the retaining jaws.
export function hanging(b:Bay,index:number) {
  const {x,w,top,t,at,box,pan,lod,fine,depth}=b
  const center=depth-.172,level=top-.196
  const count=index===0?4:3
  box(soot,x,level,.073,w-.03,.093,.174)
  t.pipe(zinc,at(x-w*.5,level,center),at(x+w*.5,level,center),.035,lod?10:6)
  for(const s of pair)box(b.coat,x+s*w*.415,level,.158,.068,.159,.215)
  const pitch=(w-.033)/count
  for(let j=0;j<count;j++){
    const X=x+(j-(count-1)*.5)*pitch
    const end=1.147+.073*((j+2*index)%4),h=level-end-.182
    const n=center+.021*(j%2)
    const width=pitch-.039
    const cloth=bale[(j*5+3*index)%6]
    box(soot,X,level-.078,n,.069,.21,.088)
    pan(zinc,X,level-.173,n,width-.015,.063,.076,.018)
    t.loft(cloth,[[-.088,width*.46,h*.497,.033],[.034,width*.5,h*.5,.033],
      [.067,width*.485,h*.486,.032]],at(X,end+h*.5,n),b.view)
    box(linen,X-width*.163,end+.14,n+.066,width*.312,.123,.014)
    if(!lod)continue
    box(binding,X+width*.246,end+h*.5,n+.067,.032,h*.961,.012)
    box(b.accent,X-width*.163,end+.168,n+.074,width*.28,.024,.011)
    box(hemp,X,end+.053,n+.068,width*.773,.024,.012)
    if(fine){
      // Doubled return down one edge, the seam terminates under the tie.
      const a=at(X-width*.399,end+.097,n+.067)
      const z=at(X-width*.423,end+h-.08,n+.067)
      t.beam(hemp,a,z,.008,.012)
      for(let k=-1;k<=1;k++)box(soot,X-.167*width,end+.117+k*.013,n+.074,.067-k*.012,.006,.007)
      t.pipe(edge,at(X-.013,level-.176,n+.035),at(X-.013,level-.176,n+.046),.012,7)
    }
  }
}

// A returned bundle has a rough cloth spine with a double-fold on the
// visible edge. Keep the folds short of the shelf above, even at low LOD.
function bundle(b:Bay,X:number,y:number,w:number,h:number,fabric:Coating) {
  const {pan,lod,fine,depth,box}=b
  const d=depth-.112
  pan(fabric,X,y+h*.5,d*.5+.027,w,h,d,Math.min(.022,h*.25))
  if(lod){
    box(hemp,X-w*.041,y+h*.58,d+.028,w*.862,.012,.015)
    box(binding,X+w*.227,y+h*.43,d+.039,.034,h*.65,.019)
  }
  if(fine)box(chalk,X+w*.225,y+h*.421,d+.049,.047,.033,.009)
}
export function folded(b:Bay,k:number) {
  const {x,w,lod,top,base,depth}=b
  for(let row=0;row<3;row++){
    const level=base+.066+row*(top-base)*.331
    shelf(b,level)
    for(const s of pair){
      const count=2+((row+k+(s>0?2:0))%3)
      const u=x+s*w*.243
      const j=(k+row+(s>0?2:0))%6
      const h=.116*count
      if(!lod)bundle(b,u,level,w*.433,h,bale[j])
      else for(let i=0;i<count;i++)
        bundle(b,u+.013*((row+i)%3-1),level+.116*i,w*(i%2?.403:.433),.116,bale[(j+i)%6])
    }
    if(lod) {
      const u=x+w*.262
      b.box(seal,u,level-.028,depth-.048,.178,.053,.029)
      b.box(linen,u-.024,level-.026,depth-.032,.079,.034,.009)
      b.box(row===k?tag:zinc,u+.06,level-.026,depth-.03,.041,.019,.015)
    }
  }
}

export function towels(b:Bay) {
  const {x,w,t,base,top,at,view,fine,depth,lod}=b
  const radius=Math.min(.147,(w-.071)/6)
  const d=depth-.107,turns=fine?24:12
  for(let n=0;n<3;n++){
    const y=base+.063+n*(top-base)*.326
    shelf(b,y)
    for(let i=0;i<5;i++) {
      const next=i>=3
      if(next&&n===2)break
      const X=x+(next?i-3.5:i-1)*radius*2
      const c=at(X,y+radius*(next?1+Math.sqrt(3):1)-.0006,0)
      t.band(bale[(n+i*3)%6],c,.005,d,radius,.021,0,turns,view)
      if(lod)t.band(hemp,c,d-.006,d+.012,radius*.76,radius*.645,0,turns,view)
      if(fine)t.band(binding,c,d-.044,d+.004,.054,.042,0,turns,view)
    }
  }
}
