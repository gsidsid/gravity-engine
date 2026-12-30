import { type Mast, dark, edge, mill, oxide, salt, steel } from './mastShop'
import { type Coating, type V, Y, X, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'

const alloy=metal.satin(0x95988d),hot=metal.turned(0x9c7555)
const enamel=metal.enamel(0x48555c),spent=metal.satin(0x674e40)
const shield=metal.ceramic(0xc8ceca),rub=metal.carbon(0x212729)
const down:V=[0,-1,0]
const pair=[-1,1] as const
type Unit={
  x:number,y:number,z:number,w:number,d:number,roof:number,
  at:(u:number,v:number,r:number)=>V
}

// These dimensions also drive the lighting and the road reflection
// survey. The lens remains one unrestricted downward optical rectangle.
// The surrounding seal and all fasteners are passive, even after dusk.
export function yoke(a:Mast,s:number,i:number){
  const {h,ice,dry,underpass}=a
  const z=s*[2.48,6.135,9.987][i]
  const x=s*(i===1?-1:1)*(dry?.235:ice?.133:.181)
  const w=(ice?2.322:dry?2.568:2.484)+(i===2?.619:0)
  const d=[1.393,1.69,2.02][i],y=h-(underpass?2.208:2.559)
  const roof=ice?.361:dry?.233:.288
  const at=(u:number,v:number,r:number):V=>[x+u,y+v,z+r]
  const b={x,y,z,w,d,roof,at}
  cassette(a,b)
  if(ice)heater(a,b)
  else if(dry)fork(a,b)
  else rain(a,b)
}

// A broad cast sill catches a highlight above the dark glazing rubber.
// The shallow outer corners protect the clamps without clipping the
// aperture. The top rolls in to leave the load paths above it exposed.
function cassette(a:Mast,b:Unit){
  const {t,ice,dry,lod,lens,near}=a
  const {at,w,d,roof}=b
  const body=ice?shield:dry?spent:enamel
  const hem=ice?salt:dry?hot:edge
  const corners=(u:number,v:number,h:number,k:number):V[]=>k?[
    at(k-u,h,-v),at(u-k,h,-v),at(u,h,k-v),at(u,h,v-k),
    at(u-k,h,v),at(k-u,h,v),at(-u,h,v-k),at(-u,h,k-v),
  ]:[at(-u,h,-v),at(u,h,-v),at(u,h,v),at(-u,h,v)]
  const face=corners(w*.381,d*.362,0,0)
  t.face(face,lens,down)
  const band=(p:V[],q:V[],m:Coating,accent=m)=>{
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length
      const n:V=[p[i][0]+p[j][0]-2*b.x,0,p[i][2]+p[j][2]-2*b.z]
      t.face([p[i],p[j],q[j],q[i]],i%2&&p.length>4?accent:m,n)
    }
  }
  if(!lod){
    const lip=corners(.487*w,.48*d,.038,0)
    const lid=corners(.414*w,.399*d,roof,0)
    band(face,lip,dark)
    band(lip,lid,body)
    t.face(lid,mill,Y)
    return
  }
  const k=ice?.127:dry?.062:.087
  const rim=(u:number,v:number,h:number,g=k)=>corners(u*w,v*d,h,g)
  const lip=rim(.433,.426,-.005,.042)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    t.face([face[i],face[j],lip[2*i+1],lip[2*i]],dark,down)
    t.face([face[j],lip[2*i+1],lip[2*j]],rub,down)
  }
  const roll=rim(.492,.483,.059)
  const shoulder=rim(.478,.467,ice?.193:dry?.114:.142)
  const lid=rim(.415,.406,roof)
  if(!near){
    band(lip,roll,hem)
    band(roll,shoulder,body)
    band(shoulder,lid,ice?salt:mill)
    t.face(lid,rub,Y)
    return
  }
  const bead=rim(.446,.438,.002,.056)
  const catchRail=rim(.47,.452,.017,.069)
  const ledge=rim(.49,.481,.081)
  band(lip,bead,alloy)
  band(bead,catchRail,dark)
  band(catchRail,roll,hem)
  band(roll,ledge,mill)
  band(ledge,shoulder,body,hem)
  const flange=rim(.447,.427,roof-.037)
  band(shoulder,flange,ice?salt:dry?mill:steel)
  band(flange,lid,rub)
  t.face(lid,mill,Y)
  // Spring bars lap both sides of the glazing gasket. Each split
  // keeper is captive in the machined step, never across the optic.
  for(const q of pair){
    const y=d*.414*q
    t.box(mill,at(0,-.002,y),[w*.703,.028,.048])
    for(const hand of pair){
      const u=hand*w*.286
      t.box(hem,at(u,.008,d*.436*q),[.101,.051,.144])
      t.pipe(rub,at(u,-.01,y),at(u,-.036,y),.024,8)
      t.pipe(steel,at(u,-.03,y),at(u,-.047,y),.015,6)
    }
  }
}

// Range. The exposed rain channels bear directly on paired flanges
// of the mast. The black gap between them is open on both ends. Each
// fork narrows towards the sliding upper shoe for drainage and access.
function rain(a:Mast,b:Unit){
  const {t,h,lod,near,p}=a
  const {w,d,x,y,z,roof}=b
  const foot=y+roof,upper=h-1.307
  for(const q of pair){
    const start=x+q*.289*w,end=q*.521
    if(!lod){
      t.loft(p.flank,[[foot-.026,.121,d*.329,0,start],[upper,.13,d*.192,0,end]],[0,0,z],[Y,X,Z])
      continue
    }
    t.box(steel,[start,foot+.024,z],[.328,.088,d*.735])
    t.box(mill,[end,upper-.093,z],[.384,.143,d*.535])
    for(const v of pair){
      const a0=v*d*.273,a1=v*d*.166
      t.loft(enamel,[
        [foot+.041,.106,.124,0,start,a0],[upper-.067,.089,.087,0,end,a1],
      ],[0,0,z],[Y,X,Z])
      if(!near)continue
      // Two upstanding lips and an open drainage groove in the foot.
      t.beam(alloy,[start+q*.102,foot+.055,z+a0],[end+q*.089,upper-.104,z+a1],.04,.089,.008)
      t.box(rub,[start,foot+.072,z+v*d*.353],[.29,.051,.042])
      const pin=(u:number):V=>[end+q*u,upper-.127,z+a1]
      t.pipe(dark,pin(.132),pin(.224),.066,10)
      t.pipe(edge,pin(.206),pin(.246),.038,6)
    }
  }
  if(lod)ballast(a,b)
}

// Frost. The plenum is gasketed to the lamp rather than suspended by
// exposed pivots. A folded upper apron sleeves the central heat duct.
// There is clearance around the lower belt to replace its insulation.
function heater(a:Mast,b:Unit){
  const {t,h,lod,near}=a
  const {x,y,z,d,roof,at}=b
  const bottom=y+roof,top=h-1.348
  const origin:V=[0,0,z]
  if(!lod){
    t.loft(salt,[[bottom-.031,.795,d*.331,0,x],[top,.477,d*.266,0]],origin,[Y,X,Z])
    return
  }
  t.loft(enamel,[[bottom-.026,.817,d*.342,.088,x],[bottom+.117,.75,d*.324,.083,x]],origin,[Y,X,Z])
  t.loft(shield,[
    [bottom+.081,.801,d*.37,.118,x],[bottom+.164,.738,d*.35,.109,x],
    [top-.096,.494,d*.241,.058],[top,.473,d*.227,.058],
  ],origin,[Y,X,Z])
  t.box(mill,[0,top-.102,z],[1.137,.139,d*.557],.039)
  if(!near)return
  // The weather face overhangs the return. The slotted air intake
  // slides out under the two clips without lifting the cast hood.
  for(const q of pair){
    t.box(rub,at(q*.798,.416,0),[.089,.084,d*.439])
    t.box(steel,at(q*.831,.425,0),[.039,.021,d*.403])
    for(const hand of pair){
      const v=hand*d*.243
      t.box(oxide,at(q*.813,.426,v),[.083,.126,.074],.012)
      t.pipe(dark,at(q*.846,.425,v),at(q*.867,.425,v),.02,6)
      const pin=(u:number):V=>[q*u,top-.118,z+hand*d*.172]
      t.pipe(edge,pin(.537),pin(.591),.041,8)
      t.pipe(dark,pin(.575),pin(.604),.023,6)
    }
  }
}

// Copper. Four leading stays carry a sealed lamp bed on paired pivots.
// The centre remains open beneath the Warren chord so grit cannot pack
// behind a solid duct. The bronze end pins are visible from either lane.
function fork(a:Mast,b:Unit){
  const {t,lod,near,h}=a
  const {x,y,z,w,d,roof}=b
  const low=y+roof,top=h-1.343
  for(const q of pair){
    const start=x+q*w*.364,end=q*.293
    if(!lod){
      t.loft(oxide,[[low-.051,.152,d*.248,0,start],[top,.172,d*.174,0,end]],[0,0,z],[Y,X,Z])
      continue
    }
    t.box(spent,[start,low+.029,z],[.24,.151,d*.668],.03)
    for(const v of pair){
      const a0=d*.24*v,a1=d*.132*v
      t.loft(oxide,[
        [low+.026,.113,.089,0,start,a0],[top-.14,.095,.083,0,end,a1],
      ],[0,0,z],[Y,X,Z])
      if(!near)continue
      const pin=(u:number):V=>[start+q*u,low+.04,z+a0]
      t.pipe(rub,pin(.072),pin(.176),.094,12)
      t.pipe(hot,pin(.155),pin(.207),.072,10)
      t.pipe(mill,pin(.199),pin(.221),.036,6)
      // Retaining head stands proud of the 1.019 m wide casting.
      // Keep the shank engaged with the web of the upper fork.
      t.pipe(dark,[end+q*.061,top-.134,z+a1],[q*.547,top-.134,z+a1],.047,8)
    }
  }
  if(!lod)return
  t.box(mill,[0,top-.112,z],[1.019,.201,d*.488],.036)
  ballast(a,b)
}

// Replaceable driver tray and vertical cooling leaves. Leave a clear
// shadow line around the smaller case and its weatherproof terminals.
function ballast(a:Mast,b:Unit){
  const {t,near,dry}=a
  const {roof,d,at}=b
  t.box(rub,at(0,roof+.051,0),[.692,.175,.696],.036)
  if(!near)return
  t.box(dry?spent:steel,at(0,roof+.142,0),[.724,.043,.717],.014)
  for(const q of pair){
    t.box(mill,at(q*.288,roof+.176,0),[.063,.044,.619])
    t.pipe(dark,at(q*.214,roof+.091,.289),at(q*.214,roof+.091,d*.359),.054,10)
    t.pipe(edge,at(q*.214,roof+.091,d*.334),at(q*.214,roof+.091,d*.361),.042,8)
  }
  for(const u of [-.194,-.097,0,.097,.194])
    t.box(alloy,at(u,roof+.187,0),[.028,.079,.573])
}
