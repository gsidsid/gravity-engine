import { type V, type Coating, Y, X } from '../../../vessel/geometry'
import { type Car, sides, seal, iron, steel } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { end, flank, pin, top } from '../heavy/form'
import { sheet, mix } from '../motor/die'
import { roll, press } from '../motor/pressingDie'
import { cast, flint, paint } from './marqueShell'
import { D7Spare, spareHub } from './marqueAxle'
import { edge, coal, stove, scrub } from './shop'

export const graphite=paint(0x485050,.332)
const black=metal.elastic(0x1d2424)
const strap=metal.cord(0xa87235)
const tarpaulin=metal.cord(0x69674f)

// A flexible lower flap, then a separate hard cap. The wheel return is
// still circular and follows the certified sweep. The armour above it
// has broad flats so the tyre can throw gravel into a replaceable liner.
export function shield(b:Car,s:number,z:number){
  const {t,fine,mid}=b
  const n=fine?24:mid?14:6
  const rows:V[][]=[]
  for(let i=-1;i<=n+1;i++){
    const a=Math.max(0,Math.min(1,i/n))*Math.PI
    const u=-Math.cos(a),v=Math.sin(a)
    const foot=i<0||i>n
    const clip=Math.max(Math.abs(u),v,(Math.abs(u)+v)*.789)
    const reach=.513/clip
    const p=(r:number,x:number):V=>[s*x,foot?.307:b.r+v*r,z+u*r]
    const lip=.413,d=reach-lip
    rows.push([p(lip,.831),p(lip,.946),p(lip+.016,.966),
      p(lip+d*.663,.968),p(reach-.009,.962),p(reach,.945),p(reach,.819)])
  }
  // The section runs anti-clockwise up the body. Keep the exposed
  // impact edge separate from the moulding, with a black rebate.
  if(mid){
    press(b,black,rows,-s,0,1)
    press(b,coal,rows,-s,1,3)
    press(b,cast,rows,-s,3,5)
    press(b,seal,rows,-s,5)
  }else{
    for(const row of rows){row.splice(4,1);row.splice(2,1)}
    press(b,black,rows,-s,0,1)
    press(b,coal,rows,-s,1)
  }
  for(const i of [0,rows.length-1])t.face(rows[i],black,[0,-1,0])
  if(!mid)return
  for(const q of sides){
    const u=.315*q
    const a:V=[s*.949,.568,z+.39*q],c:V=[s*.956,.758,z+.214*q]
    t.beam(seal,a,c,.026,.023,.004)
    if(fine){
      pin(b,[s*.964,.654,z+u],flank(s),.012)
      pin(b,[s*.964,.811,z+.102*q],flank(s),.009)
    }
  }
}

// Independent of the animated running gear, so the carrier remains
// vertical even when the four road wheels steer to opposite stops.
export function carriage(b:Car){
  const {t,mid,fine}=b
  const [x,y,z]=spareHub
  const aft=end(-1)
  D7Spare(b)
  const root:V=[x,y,z+.173]
  t.pipe(iron,[x,y,-2.099],[x,y,-2.261],.134,mid?16:8)
  for(const q of sides){
    const foot:V=[x+.342*q,.972,-2.245]
    t.beam(cast,foot,root,.071,.087,mid?.009:0)
    const stay:V=[x+.42*q,1.582,-2.052]
    t.beam(iron,foot,stay,.047,.055,mid?.009:0)
    t.beam(cast,stay,[x+.451*q,1.667,-1.937],.051,.061,mid?.009:0)
    if(mid)t.pipe(steel,[stay[0]-.033,1.582,-2.052],[stay[0]+.029,1.582,-2.052],.027,10)
    edge(b,[x+.342*q,.947,-2.338],aft,coal,.106,.169,.157,.024)
    if(!mid)continue
    t.pipe(steel,[x+.342*q-.047,.979,-2.323],[x+.342*q+.047,.979,-2.323],.027,12)
    const l:V=[x+q*.374,1.191,-2.207],r:V=[x+q*.261,1.58,-2.335]
    t.beam(coal,l,r,.029,.044)
    t.beam(flint,l,foot,.034,.05)
    t.beam(black,r,[x+.162*q,y+.281,-2.368],.033,.052)
    if(fine)pin(b,[x+.341*q,.915,-2.341],aft,.013)
  }
  if(!mid)return
  // A keyed lock drawn across the castellated centre nut.
  edge(b,[x,y,-2.439],aft,iron,.147,.041,.041,.008)
  t.pipe(steel,[x,y,-2.433],[x,y,-2.444],.016,10)
  if(fine)for(const q of sides)pin(b,[x+.057*q,y,-2.441],aft,.007)
}

// Transverse recovery gear. The bright seal lines trace real joints on
// the two skin panels rather than traversing windows or the spare rack.
export function armour(b:Car,s:number){
  const {t,mid,fine}=b
  for(const z of b.axles)shield(b,s,z)
  const face=flank(s)
  for(const [z,w] of [[-.504,.617],[.39,.786]]){
    // The lower leaf carries a replaceable rub plate. A shallow
    // painted return disappears into the skin above the latch rail.
    roll(b,graphite,[[z-.515*w,.023,.037,.012,s*.89,.55],
      [z-.437*w,.036,.082,.019,s*.893,.557],[z+.422*w,.036,.082,.019,s*.893,.557],
      [z+.515*w,.023,.037,.012,s*.89,.55]],true)
    if(!mid)continue
    edge(b,[s*.938,.531,z],face,coal,w-.021,.111,.108,.019)
    edge(b,[s*.941,.54,z],face,cast,w-.041,.078,.044,.014)
    if(!fine)continue
    for(const k of sides){
      pin(b,[s*.942,.539,z+k*(w*.5-.047)],face,.007,iron)
      t.beam(stove,[s*.939,.541+.015*k,z-w*.5+.067],[s*.939,.541+.015*k,z+w*.5-.067],.009,.009)
    }
    scrub(b,[s*.941,.517,z],face,w-.143,.015,s+27+(z<0?38:18))
  }
}

// The speed buckle has a hinged cross bar. Both returns run below the
// carrier rail, instead of terminating in the air by the sides of a lid.
function buckle(b:Car,x:number,z:number,hi:number,m:Coating){
  const {t,mid,fine}=b
  if(!mid){
    t.box(m,[x,hi-.018,z],[.349,.046,.058])
    return
  }
  const p=[[-.208,1.78],[-.181,hi-.044],[-.145,hi],[.141,hi],[.179,hi-.04],[.191,1.783]]
    .map(([u,y]):V=>[x+u,y,z])
  for(let j=1;j<p.length;j++){
    const a=p[j-1],d=p[j],v=j%2===0?.053:.059
    t.beam(m,mix(a,d,-.031),mix(a,d,1.031),.015,v)
  }
  edge(b,[x+.074,hi+.011,z],top,flint,.087,.084,.026,.009)
  edge(b,[x+.072,hi+.016,z],top,black,.056,.066,.014,.004)
  if(fine)for(const s of sides)t.pipe(steel,[x+.069,hi+.013,z+s*.031],[x+.095,hi+.015,z+s*.031],.004,8)
}

export function rescueKit(b:Car){
  const {t,fine,mid}=b
  // Weatherproof, flattened roll, one side. Two ribbed traction
  // plates on the other, stacked on a vibration-isolating rubber bed.
  for(const s of sides){
    const x=s*.263
    if(s<0){
      roll(b,tarpaulin,[[-1.521,.119,.022,.014,x,1.829],[-1.44,.162,.036,.026,x,1.833],
        [-.914,.169,.031,.021,x,1.834],[-.325,.16,.031,.019,x,1.833],
        [.283,.163,.035,.024,x,1.832],[.404,.119,.018,.013,x,1.837]],true)
      if(mid){
        t.beam(iron,[x,1.857,-1.412],[x,1.856,.301],.011,.023)
        t.beam(stove,[x-.116,1.847,-1.379],[x-.121,1.865,.307],.016,.021)
        if(fine)for(let j=0;j<5;j++)t.box(stove,[x-.088,1.858,-1.127+.244*j],[.057,.016,.036],.003)
      }
    }else{
      t.box(black,[x,1.812,-.557],[.331,.036,1.906],mid?.009:0)
      roll(b,stove,[[-1.519,.137,.013,.011,x,1.839],[-1.409,.169,.018,.011,x,1.838],
        [.267,.169,.018,.011,x,1.838],[.431,.12,.013,.009,x,1.849]],true)
      for(const q of sides)t.beam(cast,[x+.14*q,1.854,-1.426],[x+.14*q,1.854,.307],.018,.027)
      if(mid)for(let j=0;j<(fine?14:6);j++){
        const z=-1.208+1.341*j/(fine?13:5)
        t.beam(cast,[x-.105,1.853,z],[x+.109,1.855,z],.017,.021)
        if(fine)for(const q of sides)t.box(iron,[x+.073*q,1.863,z],[.023,.012,.03])
      }
    }
    for(const z of [-1.345,.265])buckle(b,x,z,1.868,s<0?black:strap)
  }
}

// Pressed bash plate with a recessed winch fairlead in the front and
// a square receiver pocket behind. Nothing sits below the axle bridge.
export function skid(b:Car,s:number){
  const {t,mid,fine}=b
  const f=end(s)
  const path=[
    [1.976,.593,.276,.322],[2.2,.687,.281,.337],
    [2.347,.644,.343,.411],[2.408,.561,.389,.43],
  ].map(([z,w,y,h])=>[[-w,y+.014,s*z],[-w+.052,y,s*z],[w-.052,y,s*z],
    [w,y+.014,s*z],[w-.018,h,s*z],[-w+.018,h,s*z]] as V[])
  for(const [i,row] of path.entries()){
    if(i===0){t.face(row,iron,[0,0,-s]);continue}
    const before=path[i-1]
    const ns:V[]=[[-1,-1,0],[0,-1,0],[1,-1,0],X,Y,[-1,0,0]]
    for(let j=0;j<row.length;j++)sheet(b,j===1?flint:cast,before[j],before[(j+1)%6],row[(j+1)%6],row[j],ns[j])
  }
  t.face(path[3],flint,[0,0,s])
  if(!mid)return
  edge(b,[0,.395,s*2.417],f,cast,.517,.071,.126,.009)
  edge(b,[0,.392,s*2.425],f,seal,.414,.039,.039,.009)
  for(const q of sides){
    const x=q*.306
    t.beam(flint,[x,.279,s*2.148],[x,.391,s*2.409],.033,.033,.004)
    if(fine)pin(b,[x,.399,s*2.409],f,.012)
  }
}
