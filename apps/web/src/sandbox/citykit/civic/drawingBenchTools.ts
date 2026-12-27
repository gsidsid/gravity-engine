import { type Axes, type Coating, type V, add, cross, mul, sub } from '../../vessel/geometry'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, clock, dark, die, rect, screw, steel, nickel, top, type XY } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { fretting } from '../mobility/yardwear.ts'

// Cap graduations are pressed into the backing. Make a centimetre comb
// with taller, wider marks at half and whole decimetres.
export function scale(a:Yard,p:V,b:Axes,length:number,count:number,height:number,color:Coating) {
  const {g,fine}=a
  for(let i=0;i<=count;i+=fine?1:5) {
    const h=height*(i%10===0?1:i%5===0?.69:.36)
    const w=Math.min(length/count*.4,i%10===0?.004:.0023)
    g.box(color,at(p,b,length*(i/count-.5),h/2,.00023),[.0014,w,h],0,b)
  }
}

// The traced profile is an embossed continuous strip on a survey plate.
// Samples are in increasing X order. Shared edges permit even very steep
// traces without overlaps or disconnected ends at a change of grade.
export function trace(a:Yard,p:V,b:Axes,path:XY[],h:number,paint:Coating,depth=.0012) {
  const {g}=a
  let last:V[]=[]
  for(const [x,y] of path) {
    const row=[at(p,b,x,y-h*.5,depth),at(p,b,x,y+h*.5,depth),
      at(p,b,x,y-h*.5,-.0005),at(p,b,x,y+h*.5,-.0005)]
    if(last.length) {
      g.face([last[0],row[0],row[1],last[1]],paint,b[0])
      for(const k of [0,1])g.face([last[k],row[k],row[k+2],last[k+2]],paint,
        mul(cross(b[0],sub(row[k],last[k])),2*k-1))
    } else g.face([row[0],row[1],row[3],row[2]],paint,mul(b[1],-1))
    last=row
  }
  g.face([last[0],last[1],last[3],last[2]],paint,b[1])
}

// Full bearing surface for the four removable instruments. The steel
// measuring strip sits in its own rebate ahead of the replaceable mat.
// Twin locking stops slide along the exposed outer lip.
export function drawingSurface(a:Yard,base:Coating,mat:Coating,radius:number) {
  const {g,m,fine,ice,dust}=a
  const k=fine?4:1
  die(a,base,[0,.859,-.015],top,rect(4.57,1.54),.091,radius,k)
  die(a,dark,[0,.885,-.016],top,rect(4.492,1.483),.032,radius*.81,k)
  die(a,mat,[0,.904,-.057],top,rect(4.431,1.39),.024,radius*.66,k)
  die(a,ice?m.inlay:dust?m.trim:nickel,[0,.904,.683],top,rect(4.182,.077),.026,.015,k)
  const ink=ice?m.panel:dark
  scale(a,[0,.904,.71],top,4,200,.027,ink)
  if(fine) {
    for(let i=0;i<=8;i++)stamp(a,[(i-4)*.5,.904,.662],top,String(i*500),.018,ink)
    for(const s of pair)screw(a,[s*2.059,.904,.68],top,.021)
    fretting(a,[-.374,.904,.715],top,.411,.007,14,620)
  }
  g.box(dark,[0,.813,.752],[4.115,.056,.027])
  g.box(steel,[0,.819,.766],[4.077,.019,.014])
  // Park the raised cursors between the radio, folio and binder bays.
  // The quiver has a shorter front clearance so the right cursor can
  // travel past that station without touching the withdrawal corridor.
  for(const x of ice?[-1.197,1.344]:dust?[-.123,1.755]:[-1.193,1.104]) {
    die(a,m.frame,[x,.82,.777],nose,rect(.153,.092),.068,.014,k)
    g.box(m.accent,[x,.878,.743],[.103,.049,.073],.008)
    g.box(m.accent,[x,.904,.698],[.062,.009,.064],.002)
    if(fine) {
      g.box(dark,[x,.9083,.692],[.004,.002,.046])
      screw(a,[x,.821,.777],nose,.037)
    }
  }
}

// Pivot on a bronze journal. The black seal and flanged retainer both
// seat on the spindle. Only the socket head is omitted in the distant mesh.
export function joint(a:Yard,p:V,b:Axes,r:number,paint:Coating) {
  const {g,n,fine}=a
  g.turn(paint,p,[[-.51*r,0],[-.51*r,.91*r],[-.401*r,r],[.24*r,r],[.326*r,.86*r],
    [.326*r,.627*r],[.137*r,.57*r],[.137*r,0]],n,b)
  g.band(dark,p,.113*r,.369*r,.672*r,0,0,n,b)
  g.band(nickel,p,.327*r,.481*r,.545*r,0,.044*r,n,b)
  if(fine)screw(a,add(p,mul(b[0],.481*r)),clock(b,.24),.611*r)
}
