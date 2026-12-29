import type { Site } from '../../urban/fronts/site'
import type { Stall } from '../../urban/fronts/plans'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y, Z } from '../../vessel/geometry'
import { bench, pair, seal, soot } from '../tenants/workbench'
import { finishes } from '../merchants/paint'
import { merchant } from '../merchants/shops'
import { fixtureLight } from '../merchants/fixtureLight'
import { lineSource } from '../merchants/lineSource'
import { indoors } from '../merchants/shelter'
import { ash, brass, coal, elm, flax, jade, nickel, olive, steel, tea, vertical, wine } from '../merchants/diningRoom'

// Only the occupied windows lose the old merchandise plinth. The weather
// return, shop address, recessed door and walk remain owned by the facade.
export function shopDepth(name:string,trade:Stall){
  if(trade==='kitchen')return name==='DINING'?5.25:5.04
  if(trade==='cafe')return name==='SPRING'?4.67:name==='DAILIES'?4.78:5.11
  if(trade==='parts'||trade==='repair')return name==='SLIPWARE'?5.23:4.89
  return trade==='counter'?4.32:0
}
export function upstand(name:string,trade:Stall){
  if(trade==='kitchen'||trade==='cafe')return name==='BAKEHOUSE'?.282:.153
  if(trade==='parts'||trade==='repair')return name==='SLIPWARE'?.176:.308
  return .349
}

export const soffit=3.354
export const plaster=metal.grit(0xab987a), claywash=metal.grit(0xa3684d)
export const slate=metal.grit(0x424c50), grout=metal.grit(0x292d2c)
export const pearl=metal.ceramic(0xc9c5ae), leather=metal.cord(0x7e5038)
export const task=metal.optic(0xcee2dc), opal=metal.optic(0xf6c182)
export const gun=metal.carbon(0x383b3a), kiln=metal.grit(0x6f4934)
const stone=metal.grit(0x988572),linoleum=metal.grit(0x727c75)
const soda=metal.ceramic(0xaaa586),milk=metal.grit(0xc2b299),cinder=metal.grit(0x56514b)
const smoked=metal.grit(0x3c302a),blue=metal.grit(0x514f51),salmon=metal.grit(0xb4664a)
type Pool={u:number,v:number,w:number,gain:number,width:number,cold:boolean,reach:number}

function chamber(b:Site,x:number,w:number,name:string,trade:Stall){
  const d=shopDepth(name,trade),theme=b.ice?'ice':b.dry?'badlands':'alpine'
  const kit=bench(b.g,theme,2,[x,0,-d],Z)
  const owner=merchant(theme,name,trade)
  const lights:Pool[]=[]
  const light=(a:number,y:number,z:number,width:number,gain=1,cold=false,reach=0)=>{
    const [u,v,w]=kit.at(a,y,z)
    lights.push({u,v,w,gain,width:1/(width*width),cold,reach})
  }
  // The city builds its lamp inventory from the fitted triangle stock.
  // Shutter the back, folded end returns and top of a recessed diffuser.
  // The front witness and the working aperture remain optical. Leave
  // every turned lamp and the individually shaded lantern bodies alone.
  const box:typeof kit.box=(m,a,y,z,width,h,deep)=>{
    if(m[2]!==70)return kit.box(m,a,y,z,width,h,deep)
    const {pos,norm,finish,tint}=kit.t.content()
    const first=pos.length/3
    kit.box(m,a,y,z,width,h,deep)
    for(let j=first;j<pos.length/3;j++){
      if(norm[j*3+1]<-.999||norm[j*3+2]>.999)continue
      finish[2*j]=gun[1]
      finish[2*j+1]=gun[2]
      tint[4*j]=.217
      tint[4*j+1]=.232
      tint[4*j+2]=.229
    }
  }
  return {...kit,...finishes(owner),box,owner,b,x,w,d,name,trade,lights,light,hand:x<0?1:-1}
}
export type Room=ReturnType<typeof chamber>

// The visible diffuser is the origin of the directional irradiance. Bake
// the response in the unrotated shop frame, before turn() seats the whole
// frontage. The renderer needs neither extra draw calls nor per-light loops.
function bounce(r:Room,first:number){
  const {pos,norm,finish}=r.t.content()
  const gain=fixtureLight(r.g,first)
  lineSource(r.t,first,r.lights.map(p=>({x:p.u,y:p.v,z:p.w,half:p.reach,power:p.gain})))
  for(let j=first,k=first*3;k<pos.length;j++,k+=3){
    const kind=finish[j*2+1]
    if(kind===70||kind===71)continue
    let warm=0,cool=0
    for(const p of r.lights){
      const delta=p.u-pos[k],h=p.v-pos[k+1],z=p.w-pos[k+2]
      if(h<-.067)continue
      // An elongated diffuser has a continuous bright core. Use the
      // nearest point of that core instead of doubling the light count.
      const a=delta>p.reach?delta-p.reach:delta< -p.reach?delta+p.reach:0
      const l=a*a+z*z,dist=l*p.width
      if(dist>6.1)continue
      const dot=a*norm[k]+h*norm[k+1]+z*norm[k+2]
      // Only a small return from the lit work surface reaches upright
      // faces in shade. Keep the underside of the bench in its shadow.
      const bounce=.065*(1-Math.abs(norm[k+1]))
      const incident=Math.max(0,dot)/Math.sqrt(l+h*h+.047)
      const energy=p.gain*(incident+bounce)/((.695+.136*h*h)*(1+.77*dist+.37*dist*dist))
      if(p.cold)cool+=energy
      else warm+=energy
    }
    // The chart stores colour temperature as a sign. Light from two
    // fixtures adds even where a warm pool crosses a cooler one.
    const total=warm+cool
    gain[j-first]=(warm>cool?-1:1)*Math.min(121,Math.round(127*total/(.88+.281*total)))
  }
  // Group consecutive triangles with shared vertex ranges. Every flat
  // and every smooth band of a turned part owns one range. The signed
  // chart must not interpolate through black across a ring, either.
  if(!r.lights.some(p=>p.cold)||!r.lights.some(p=>!p.cold))return
  const {idx}=r.t
  for(let k=idx.length-3;k>=0&&idx[k]>=first;){
    let i=Math.min(idx[k],idx[k+1],idx[k+2])
    let end=Math.max(idx[k],idx[k+1],idx[k+2])+1
    k-=3
    while(k>=0&&Math.max(idx[k],idx[k+1],idx[k+2])>=i){
      // Closed tube ends stitch their final edge back to vertex zero.
      end=Math.max(end,idx[k]+1,idx[k+1]+1,idx[k+2]+1)
      i=Math.min(i,idx[k],idx[k+1],idx[k+2])
      k-=3
    }
    let total=0,high=0,low=0
    for(let j=i-first;j<end-first;j++){
      const v=gain[j]
      total+=v
      if(v>high)high=v
      if(v<low)low=v
    }
    if(low<0&&high>0){
      const sign=total<0?-1:1
      for(let j=i-first;j<end-first;j++)gain[j]=sign*Math.abs(gain[j])
    }
  }
}

// Lamps are evaluated at the real vertices of the lining. Carry their
// pools across a few intermediate samples instead of stretching the dark
// four corners over an entire six-metre wall. The exposed skin runs into
// the skirting, corner returns and head rail. No panel seams or new UVs.
function liningFace(r:Room,stock:Coating,side:number){
  const {at,t,w,d}=r
  const n=side?4:Math.ceil(w/1.114),m=side?4:5
  const normal:V=side?[-side,0,0]:Z
  const corner=(i:number,j:number)=>side
    ?at(side*(w*.5-.124),.731+2.264*j/m,.096+(d-.27)*i/n)
    :at((i/n-.5)*(w-.134),.141+3.161*j/m,.111)
  for(let j=0;j<m;j++)for(let i=0;i<n;i++)
    t.face([corner(i,j),corner(i+1,j),corner(i+1,j+1),corner(i,j+1)],
      stock,normal,[normal,normal,normal,normal])
}

function fabric(r:Room){
  const {name,trade,box,t,at,w,d,ice,dry,field,wall,bead}=r
  const food=trade==='kitchen'||trade==='cafe',forge=trade==='parts'||trade==='repair'
  const profiles:Record<string,[Coating,Coating,Coating,Coating]>={
    PANTRY:[cinder,ash,steel,steel],
    INTERVAL:[wine,smoked,brass,smoked],
    DINING:[olive,ash,brass,elm],
    DAILIES:[slate,blue,nickel,gun],
    COFFEE:[dry?kiln:tea,cinder,brass,smoked],
    APRICOT:[salmon,stone,brass,jade],
    BAKEHOUSE:[milk,smoked,elm,elm],
    SPRING:[ice?linoleum:soda,slate,ash,flax],
    SLIPWARE:[plaster,cinder,kiln,ash],
    CLAY:[dry?claywash:milk,linoleum,elm,steel],
    ORDERS:[slate,ash,bead,elm],
    FREIGHT:[ice?slate:kiln,cinder,steel,gun],
  }
  const [lining,finish,trim,steelwork]=profiles[name]??[
    forge?dry?kiln:slate:ice?linoleum:dry?plaster:ash,
    forge?linoleum:dry?stone:ice?linoleum:ash,bead,forge?steel:ice?wall:elm,
  ]
  const hem=upstand(name,trade),a=w*.5
  // Sink the plinth into the slab, then tessellate just its walking face
  // for the transverse pools of light and the warm edge at the service line.
  box(grout,0,.0095,d*.5-.009,w-.016,.019,d-.039)
  const n=Math.ceil((w-.154)/(food?1.21:1.57)),m=food?5:4
  const point=(i:number,j:number)=>at((w-.066)*(i/n-.5),.021,.043+(d-.097)*j/m)
  const start=t.pos.length/3
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const stock=(i===0||i===n-1)&&food?steelwork:finish
    t.face([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],stock,Y,[Y,Y,Y,Y])
  }
  // Preserve the installation axes when the unit turns into its real
  // frontage. U measures from the left wall. V measures from the glass
  // in 8 m chart rows, leaving at least 2.75 m between occupied rows.
  // Only the walking face uses the map. Do not mark the skirting or sill.
  const course=forge?3:name==='DINING'||name==='APRICOT'?1:
    name==='COFFEE'||name==='BAKEHOUSE'||name==='INTERVAL'?2:food?0:4
  const {pos,uv}=t.content()
  for(let i=start;i<pos.length/3;i++){
    uv[i*2]=pos[i*3]-r.x+a
    uv[i*2+1]=-64-8*course+pos[i*3+2]
  }
  box(lining,0,1.676,.055,w-.022,3.343,.104)
  liningFace(r,lining,0)
  box(coal,0,3.329,d*.5-.009,w-.031,.107,d-.033)
  box(soot,0,.106,.116,w-.103,.187,.061)
  for(const side of pair){
    const u=side*(a-.049)
    box(forge?gun:field,u,1.683,d*.5-.001,.094,3.349,d-.047)
    box(lining,side*(a-.099),1.861,d*.492,.042,2.268,d-.323)
    liningFace(r,lining,side)
    box(wall,side*(a-.108),.381,d*.488,.057,.726,d-.277)
    box(trim,side*(a-.126),.731,d*.486,.047,.037,d-.262)
    box(steel,side*(a-.138),1.697,d-.164,.083,3.236,.109)
  }
  // Glazing channel and breastwork stop inside the existing metal sill.
  box(field,0,hem*.5,d-.081,w-.168,hem-.014,.111)
  box(seal,0,hem-.015,d-.149,w-.217,.033,.058)
  box(ice?nickel:bead,0,3.228,d-.104,w-.186,.129,.16)
  box(soot,0,3.172,d-.143,w-.233,.051,.124)
  for(const z of [d-.963,1.139]){
    box(steelwork,0,3.212,z,w-.152,.152,forge?.213:.136)
    box(forge?coal:ash,0,3.147,z-.007,w-.226,.038,forge?.237:.158)
  }
}

// Short shopfitters' bench on steel trestles. A recessed drawer runs only
// under the tools side. The clear end can accept a chair or a low cart.
export function trestle(r:Room,x:number,z:number,w:number,h:number,top:Coating,deep=.777,drawer=false){
  const {box}=r
  box(top,x,h-.039,z,w,.078,deep)
  box(gun,x,h-.111,z,w-.088,.096,deep-.098)
  for(const s of pair){
    const u=x+s*(w*.5-.136)
    for(const end of pair)box(steel,u,h*.458,z+end*(deep*.5-.105),.077,h*.896,.081)
    box(gun,u,.217,z,.073,.071,deep-.177)
  }
  box(steel,x,.244,z-deep*.5+.133,w-.23,.064,.063)
  if(drawer){
    const y=h-.232
    box(gun,x-w*.206,y,z-.029,w*.418,.198,deep-.166)
    box(r.wall,x-w*.206,y+.004,z+deep*.5-.102,w*.399,.154,.053)
    box(nickel,x-w*.206,y+.021,z+deep*.5-.068,.316,.028,.033)
  }
}

export function taskbar(r:Room,x:number,z:number,w:number,y=2.328,cold=true){
  const {t,at,box}=r
  for(const side of pair){
    const u=x+side*w*.347
    t.pipe(steel,at(u,y+.033,z),at(u,soffit-.043,z),.012,6)
    box(gun,u,y+.064,z,.052,.074,.062)
  }
  box(r.ice?nickel:r.dry?brass:gun,x,y+.031,z,w,.072,.161)
  box(seal,x,y-.016,z+.002,w-.057,.041,.127)
  box(cold?task:opal,x,y-.039,z+.004,w-.108,.024,.08)
  r.light(x,y-.052,z,w*.322+.54,1.216,cold,w*.244)
}

export function stool(r:Room,x:number,z:number,tone:Coating=leather){
  const {t,box,at}=r
  for(const s of pair){
    for(const end of pair)t.beam(steel,at(x+s*.164,.013,z+end*.157),at(x+s*.096,.535,z+end*.103),.032,.033)
    box(gun,x+.14*s,.189,z,.036,.037,.288)
  }
  t.turn(tone,at(x,0,z),[[.491,0],[.492,.186],[.518,.207],[.565,.203],[.579,.178],[.58,0]],12,vertical)
}

export function openRoom(b:Site,trade:Stall,x:number,w:number,name:string,dress:(r:Room)=>void){
  const r=chamber(b,x,w,name,trade)
  indoors(b.g,()=>{
    const start=r.t.pos.length/3
    fabric(r)
    dress(r)
    bounce(r,start)
  })
}
