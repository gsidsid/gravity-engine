import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Coating,V } from '../../vessel/geometry'
import { X,Y,Z } from '../../vessel/geometry'
import { formedTube, metal } from '../../port/metalwork'
import { finderDrop, iceHeel, oreTruss, rainHeel, walkSocket } from './kerbResident'
import { sweep } from '../../urban/terminal/profiles'

const sides=[-1,1]
const seal=metal.elastic(0x22272a),iron=metal.carbon(0x3c4142),steel=metal.satin(0x798081)
const pin=metal.turned(0xaaa89b),lead=metal.cord(0x1b2226)
const copper=metal.satin(0xa77750),scale=metal.enamel(0x713f32),box=metal.carbon(0x4b423c)
const ocean=metal.enamel(0x344e54),pewter=metal.satin(0x92a29e),strip=metal.enamel(0x456960)
const nickel=metal.satin(0x848e93),shell=metal.ceramic(0xb9c2c3),blue=metal.carbon(0x465463)
const orange=metal.enamel(0xaa6935)
type Ring=[height:number,reach:number,angle:number,radius:number,thickness:number]
const right=Math.PI*.5

function machine(g:Works,lod:number,h:number,walk:number){
  const t=g.g,near=lod===2
  // The underside is also the datum for the removable lighting rails.
  // Keep the profile right through the corner, including the low mesh.
  function section(paint:Coating,flange:Coating,rows:Ring[],direction=1){
    const outline=lod?
      [[-.71,1],[.71,1],[1,.63],[1,-.36],[.69,-1],[-.69,-1],[-1,-.36],[-1,.63]]:
      [[-1,1],[1,1],[1,-1],[-1,-1]]
    sweep(g,rows.map(([y,z,a,u,v])=>outline.map(([x,r]):V=>
      [x*u,y-v*r*Math.sin(a),direction*(z+v*r*Math.cos(a))])),
      lod?[iron,flange,paint,flange,paint,flange,paint,flange]:
        [iron,paint,flange,paint],iron)
  }
  function key(m:Coating,half:number,y:number,z:number,r:number){
    if(!lod)return
    t.pipe(m,[-half,y,z],[half,y,z],r,near?16:7)
    if(near)for(const s of sides){
      const point=(d:number):V=>[s*(half+d),y,z]
      t.pipe(seal,point(-.002),point(.009),r*.693,12)
      t.pipe(pin,point(.006),point(.023),r*.478,6)
      t.pipe(iron,point(.022),point(.026),r*.229,6)
    }
  }
  function clamp(m:Coating,y:number,z:number,w:number,v:number,d:number){
    const k=lod?Math.min(w,d)*.248:0
    t.loft(m,[[y-v,w,d,k,0,z],[y+v,w,d,k,0,z]],[0,0,0],[Y,X,Z])
  }
  return {g,t,h,walk,lod,near,section,key,clamp}
}
type Mill=ReturnType<typeof machine>

// Copper. A pinned, preloaded steel tie above a compression knee.
// The frame can lift complete with both boxes. The narrow cheek of
// the post continues up through the joint to carry the top eye.
function stayed(b:Mill){
  const {t,h,lod,near,section,key,clamp}=b
  section(box,copper,[
    [1.069,0,0,.161,.169],[h-.769,0,0,.132,.143],
    [h+.086,0,0,.145,.157],[h+1.167,0,0,.109,.112],
  ])
  if(lod)clamp(iron,h+.095,.061,.197,.302,.292)
  section(box,scale,[
    [h+.104,.167,right,.166,.145],[h+.113,1.438,right,.16,.136],
    [h+.116,4.465,right,.103,.084],
  ])
  t.beam(iron,[0,h-1.397,.047],[0,h+.056,1.492],.175,.186,lod?.024:0)
  clamp(scale,h-1.354,.023,.176,.151,.176)
  // Drop-forged root and raised saddle at the cable foot.
  clamp(copper,h+1.093,.061,.144,.119,.158)
  clamp(iron,h+.237,3.578,.151,.134,.134)
  const a:V=[0,h+1.111,.136],c:V=[0,h+.292,3.58]
  if(!lod){
    oreTruss(b.g,h)
    return
  }
  key(steel,.226,h+.079,.189,.116)
  key(copper,.204,h-1.351,.091,.085)
  key(steel,.179,h+1.129,.119,.076)
  key(copper,.177,h+.295,3.574,.053)
  const line=(v:number):V=>[0,a[1]+(c[1]-a[1])*v,a[2]+(c[2]-a[2])*v]
  t.pipe(steel,line(.014),line(.984),.041,near?12:6)
  t.pipe(box,line(.612),line(.758),.073,6)
  for(const s of sides){
    // Paired skins return into the deep elbow. Their lower lip stays
    // proud of the parallel underside of the channel.
    const form:V=[s,0,0]
    t.loft(scale,[
      [.247,.041,.115,.015,.156,.096],
      [1.37,.041,.119,.016,.15,.109],
      [3.555,.032,.067,.012,.115,.122],
      [4.421,.027,.064,.012,.098,.12],
    ],[0,h,0],[Z,form,Y])
    t.beam(copper,[s*.086,h-1.357,.154],[s*.086,h-.053,1.469],.066,.046)
    if(!near)continue
    // Tensioning sleeve and square clevises. Both tiny safety pins
    // have shoulders wider than the rod, on opposite sides of the eye.
    t.box(steel,[s*.144,h+.119,.074],[.125,.448,.431],.018)
    t.pipe(pin,[s*.184,h-.013,.011],[s*.227,h-.013,.011],.035,6)
    for(const z of [.614,1.524,3.188,4.13]){
      const x=.18-.019*(z-.49)
      t.pipe(pin,[s*(x-.065),h+.119,z],[s*(x+.029),h+.119,z],.022,6)
    }
  }
  if(!near)return
  for(const u of [.119,.586,.749,.891]){
    t.pipe(copper,line(u),line(u+.023),.079,10)
    t.pipe(iron,line(u+.012),line(u+.017),.084,10)
  }
  formedTube(t,lead,[[0,h-.487,-.082],[0,h-.327,-.242],[0,h+.339,-.242],
    [0,h+.374,.159],[0,h+.234,.479]],.025,.104,9)
}

// Range. The rolled neck and its secondary lower chord turn at
// different radii. Open sky remains between the two load paths.
function flume(b:Mill){
  const {g,t,h,lod,near,section,key,clamp}=b
  const r=1.436,start=h+.098-r,n=near?12:lod?7:4
  const rings:Ring[]=[[1.066,0,0,.157,.177]]
  for(let j=0;j<=n;j++){
    const p=j/n,a=right*p
    rings.push([start+r*Math.sin(a),r*(1-Math.cos(a)),a,.121-.013*p,.145-.031*p])
  }
  rings.push([h+.098,4.479,right,.096,.073])
  section(ocean,pewter,rings)
  if(lod)clamp(strip,start-.738,0,.167,.147,.191)
  else rainHeel(g,h,start)
  section(iron,steel,[
    [start-.821,.055,.49,.108,.091],[start-.46,.361,.69,.092,.069],
    [h-.313,1.632,.781,.069,.066],[h+.033,2.018,1.061,.087,.083]
  ])
  clamp(steel,h+.051,1.984,.142,.151,.152)
  if(!lod)return
  key(pewter,.186,start-.738,.088,.078)
  key(ocean,.182,h+.073,1.991,.089)
  for(const s of sides){
    // Hollow half-round gutter follows the rolled cheek. A hem and
    // lower channel run parallel until the bolted discharge fitting.
    // Leave a short nose on the spine beyond the zinc gutter ends.
    // The two folded returns close separately at their drain outlets.
    const hem=rings.slice(1)
    hem[hem.length-1]=[h+.098,4.438,right,.097,.074]
    const path:V[][]=[]
    for(const [y,z,a,u,v] of hem){
      const p=(x:number,q:number):V=>[s*(x+u),y-q*v*Math.sin(a),z+q*v*Math.cos(a)]
      path.push([p(-.018,.39),p(.047,.41),p(.061,.079),p(.019,-.36),p(-.018,-.36)])
    }
    sweep(g,path,[iron,pewter,strip,steel,iron],seal)
    if(!near)continue
    const feed=hem.map(([y,z,a,u,v]):V=>
      [s*(u+.026),y+.274*v*Math.sin(a),z-.274*v*Math.cos(a)])
    feed[feed.length-1][2]-=.044
    for(let i=1;i<feed.length;i++)t.pipe(pewter,feed[i-1],feed[i],.019,7)
    for(const z of [2.768,3.044,4.275]){
      t.box(strip,[s*.127,h+.123,z],[.091,.151,.072],.012)
      t.pipe(pin,[s*.16,h+.128,z],[s*.187,h+.128,z],.027,6)
    }
  }
  if(near){
    clamp(pewter,start-.18,-.041,.148,.061,.148)
    t.pipe(seal,[0,start-.179,-.203],[0,start-.179,-.153],.049,8)
    t.box(iron,[0,start-.23,-.189],[.135,.057,.056],.009)
  }
}

// Frost. A deeply gusseted cantilever carries the insulated duct.
// The zinc hood projects over the cable tray but leaves open space
// above each heated cassette for air to pass and water to escape.
function covered(b:Mill){
  const {g,t,h,lod,near,section,key,clamp}=b
  section(blue,nickel,[
    [1.057,0,0,.159,.177],[h-.864,0,0,.147,.171],
    [h+.244,-.017,0,.186,.224],
  ])
  if(lod)clamp(iron,h-.773,.119,.22,.607,.234)
  else iceHeel(g,h)
  section(blue,shell,[
    [h+.086,-.247,right,.254,.188],[h+.118,1.458,right,.238,.199],
    [h+.111,4.392,right,.148,.111],
  ])
  t.loft(nickel,[
    [.124,.181,.221,lod?.063:0,0,-1.104],
    [.929,.149,.189,lod?.049:0,0,-.352],
    [1.513,.137,.158,lod?.052:0,0,.051],
  ],[0,h,0],[Z,X,Y])
  // Integral raised ridge and upturned two-piece eave.
  const ridge=(z:number,r:number,y:number,k:number):V[]=>[
    [-r,h+y,z],[0,h+y+k,z],[r,h+y,z],[r*.793,h+y-.042,z],[-r*.793,h+y-.042,z]]
  sweep(g,[ridge(-.296,.297,.209,.211),ridge(1.432,.359,.259,.213),
    ridge(4.491,.301,.162,.159)],[shell,shell,nickel,iron,nickel],blue)
  if(!lod)return
  key(steel,.268,h-.953,.137,.121)
  // Placed on the flat bearing face with the complete pin diameter
  // inside the 16 mm bevel, just clear of the heater band below it.
  key(nickel,.269,h-.328,.158,.091)
  for(const s of sides){
    const side:V=[s,0,0]
    t.loft(blue,[
      [-.267,.021,.051,.008,.294,.192],
      [1.396,.024,.056,.011,.353,.237],
      [4.477,.023,.044,.009,.294,.153],
    ],[0,h,0],[Z,side,Y])
    t.box(iron,[s*.216,h-.605,.113],[.079,.779,.397],.016)
    t.box(orange,[s*.253,h-.491,.092],[.031,.117,.358])
    if(!near)continue
    for(const u of [-.034,.218]){
      t.pipe(steel,[s*.218,h-.757,u],[s*.287,h-.757,u],.034,6)
      t.pipe(pin,[s*.258,h-.49,u],[s*.28,h-.49,u],.02,6)
    }
    // Sheathed power lead rises in a narrow side gallery inside
    // the snow skirt. The saddle joints are aligned with the arms.
    formedTube(t,lead,[[s*.183,h-.691,.239],[s*.193,h-.363,.388],
      [s*.201,h-.129,.721],[s*.184,h+.059,1.352],[s*.142,h+.096,4.28]],.036,.108,8)
    for(const z of [1.294,2.895,4.162]){
      const u=.349-.0197*(z-1.36),v=h+.237-.027*(z-1.396)
      t.box(nickel,[s*u,v,z],[.068,.123,.052],.008)
      t.pipe(pin,[s*(u+.032),v,z],[s*(u+.048),v,z],.016,6)
    }
  }
}

// Backlights retain the pedestrian throw and are supported separately
// below the street arm. Fit the cable gland over the footway stem.
function promenade(b:Mill,theme:PortTheme){
  const {t,walk:y,lod,near,clamp,key,section}=b
  const cold=theme==='ice',sand=theme==='badlands'
  const body=cold?nickel:sand?box:ocean,clip=cold?blue:sand?copper:pewter
  if(lod)clamp(body,y-.187,-.047,.191,.279,.199)
  else walkSocket(b.g,theme,y)
  if(sand){
    section(iron,scale,[[y+.064,.083,right,.122,.112],[y+.076,1.587,right,.071,.057]],-1)
    t.beam(copper,[0,y-.487,-.067],[0,y+.041,-.923],.101,.117)
  }else if(cold){
    section(blue,shell,[[y-.179,.065,.76,.164,.155],[y+.039,.57,right,.143,.115],
       [y+.087,1.583,right,.111,.083]],-1)
    t.loft(shell,[[-1.629,.23,.039,0,0,.147],[-.643,.264,.06,0,0,.146],
      [-.173,.191,.049,0,0,.091]],[0,y,0],[Z,X,Y])
  }else{
    section(ocean,pewter,[[y-.529,.028,.32,.121,.142],[y-.218,.229,.795,.123,.118],
      [y+.012,.638,1.294,.114,.095],[y+.078,1.627,right,.073,.065]],-1)
  }
  if(!lod)return
  key(clip,.222,y-.241,-.101,.082)
  clamp(iron,y+.044,-.793,.117,.103,.065)
  if(!near)return
  for(const s of sides){
    formedTube(t,lead,[[s*.073,y-.231,-.18],[s*.077,y+.078,-.318],
      [s*.079,y+.153,-.55],[s*.082,y+.136,-.828],[s*.051,y+.061,-1.082]],.019,.08,8)
    t.box(clip,[s*.079,y+.141,-.783],[.065,.074,.113],.007)
    t.pipe(pin,[s*.108,y+.142,-.782],[s*.129,y+.142,-.782],.019,6)
  }
}

export function kerbArm(g:Works,theme:PortTheme,lod:number,h:number,y:number){
  const b=machine(g,lod,h,y)
  if(theme==='badlands')stayed(b)
  else if(theme==='ice')covered(b)
  else flume(b)
  promenade(b,theme)
  finderDrop(g,theme,lod,y)
}
