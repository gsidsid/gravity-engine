import { metal } from '../../port/metalwork'
import { X, Y, Z, type Coating, type V } from '../../vessel/geometry'
import { bronze, frame, gasket, hands, iron, zinc, type Shop } from './servicesKit.ts'
import { serviceChart, serviceCircuits, serviceNames, type Task } from './servicesLight.ts'
import { bezel } from './servicesStamp.ts'

const opal=metal.ceramic(0xd7d5c1)
const nickel=metal.turned(0xacada1)
const weir=metal.enamel(0x46685f),oven=metal.enamel(0x904a2c),polar=metal.ceramic(0xb3bcb2)
const blue=metal.enamel(0x394f60),ochre=metal.satin(0x997454)
const down:V=[0,-1,0],rear:V=[0,0,-1]

// Fold a long extrusion along X. Measure the optic from the lower
// edge of the return. Light leaves its underside and a narrow leading
// bevel. In particular neither end casting is a street emitter.
function fixture(a:Shop,index:number,unit:Task){
  const {t,box,bolt,theme,fine}=a
  const {uv}=t.content()
  const {x,y,z,width,mount,recess}=unit
  const cold=theme==='ice',copper=theme==='badlands'
  const paint=cold?polar:copper?oven:weir
  const rim=cold?blue:copper?ochre:zinc
  const w=.5*width,back=mount-(recess?.018:.012)
  type End=[height:number,depth:number]
  const pt=(s:number,[h,d]:End):V=>[x+s*w,y+h,d]
  function run(b:End,e:End,m:Coating,toward:V){
    const i=uv.length
    t.face([pt(-1,b),pt(1,b),pt(1,e),pt(-1,e)],m,toward)
    if(m===opal)for(let j=i+1;j<uv.length;j+=2)uv[j]=serviceChart(index,true)
  }
  // A smooth triangular shell suffices at distance. The recessed light
  // shares its existing shelf, so only the visible prismatic face remains.
  if(!fine){
    if(recess||unit.header){
      // At street distance the cooling rack and its integrated light
      // share the top header. Retain its folded luminous edge.
      run([.024,back],[.006,z],opal,Z)
      return
    }
    const A:End=[.067,back],B:End=[.019,z],C:End=[.001,back]
    run(A,B,paint,Y)
    run(B,C,opal,down)
    for(const s of hands)t.face([pt(s,A),pt(s,B),pt(s,C)],rim,[s,0,0])
    return
  }
  // A shallow lip clips over the edge of an existing sill. A narrow
  // weather gasket and the replaceable lens are separate contact faces.
  if(recess){
    const A:End=[.039,back],B:End=[.028,z],C:End=[.016,z],D:End=[0,z-.009],E:End=[.006,back]
    run(A,B,rim,Y)
    run(B,C,iron,Z)
    run(C,D,opal,Z)
    run(D,E,gasket,down)
    for(const s of hands){
      t.face([A,B,C,D,E].map(p=>pt(s,p)),frame,[s,0,0])
      box(copper?bronze:frame,x+s*(w-.014),y+.018,z-.012,.022,.039,.031)
    }
    return
  }
  // Copper has a deep caged reflector. Frost uses a ceramic heater pan
  // with an insulated nose, and Range sheds rain off a pitched green cap.
  const A:End=[cold?.074:copper?.063:.079,back]
  const B:End=[cold?.062:copper?.057:.045,z-.008]
  const C:End=[cold?.048:copper?.051:.037,z]
  // Lift the diffuser over the top lip of the retaining clips. The
  // leading bevel is visible even at the shallow angle of a service walk.
  const D:End=[cold?.024:copper?.032:.021,z]
  const E:End=[0,z-.013]
  const F:End=[.003,z-Math.min(.061,(z-back)*.77)]
  const G:End=[.013,back]
  run(A,B,paint,Y)
  run(B,C,rim,Z)
  run(C,D,cold?blue:copper?iron:frame,Z)
  run(D,E,opal,Z)
  run(E,F,opal,down)
  run(F,G,gasket,down)
  run(G,A,frame,rear)
  for(const s of hands){
    t.face([A,B,C,D,E,F,G].map(p=>pt(s,p)),rim,[s,0,0])
    const q=x+s*(w-.023)
    box(copper?bronze:cold?blue:iron,q,y+.028,z-.012,.041,.062,.043)
    bolt(q,y+.031,z+.0095,.0095,copper?zinc:nickel)
  }
  if(copper){
    // Vertical protection over the glass on exposed on-street equipment.
    // Its lower part turns back into the seal below the lamp.
    const count=width>1.14?5:width>.55?3:2
    for(let i=0;i<count;i++){
      const q=x+(i-(count-1)*.5)*width/(count+.5)
      box(bronze,q,y+.023,z+.002,.013,.059,.014)
      box(frame,q,y-.002,z-.015,.016,.011,.037)
    }
  }else if(cold){
    // Heated rail with two insulating collars.
    box(nickel,x,y+.037,z+.002,width-.1,.009,.011)
    for(const s of hands)box(gasket,x+s*(w-.076),y+.038,z+.004,.022,.022,.017)
  }else{
    // Drip return proud of the cover. A separate joint strip at each
    // quarter catches the low light and holds the lens in its bed.
    box(nickel,x,y+.037,z+.001,width-.107,.007,.009)
    for(const s of hands){
      const q=x+s*w*.531
      box(zinc,q,y+.024,z-.008,.015,.05,.029)
      box(gasket,q,y-.001,z-.021,.017,.008,.041)
    }
  }
}

// A tactile reader below the existing thermal display on Frost and
// above the card slot on Range. The ceramic ridges break through the
// rubber, with a rounded shoulder that catches the real lamp above.
function reader(a:Shop,cold:boolean){
  const {t,cover,box}=a
  const x=cold?-.663:-.551,y=cold?1.486:1.531,z=cold?.725:.534
  const w=cold?.264:.181,h=cold?.065:.0586
  cover(cold?blue:gasket,x,y,z,w,h,.014,.012)
  const mark:V=[x-(cold?.021:.019),y,z]
  const white=metal.ceramic(0xe6e0c8)
  for(const r of [.013,.024,.035]){
    t.turn(white,mark,[[-.001,r+.003],[.0013,r+.003],[.0028,r+.0016],
      [.0028,r-.0016],[.0013,r-.003],[-.001,r-.003]],7,[Z,X,Y],-.708,.708)
  }
  t.turn(nickel,mark,[[-.001,0],[-.001,.005],[.0027,.005],[.0038,.003],[.0038,0]],10,[Z,X,Y])
  if(cold){
    // Two serrated lands can be found in gloves. Keep the nine keys
    // below and the indicator directly above free of this new stock.
    for(const s of hands){
      const q=x+s*.088
      box(iron,q,y,z+.001,.058,.043,.006)
      for(let j=-1;j<=1;j++)box(j?zinc:nickel,q+j*.014,y,z+.005,.006,.034,.007)
    }
  }else{
    for(const s of hands){
      box(bronze,x+s*.058,y,z,.021,.042,.005)
      box(nickel,x+s*.058,y,z+.003,.013,.019,.004)
    }
  }
}

// The amber barcode light in Copper is already registered. Leave its
// aperture intact. A folded internal baffle, paired detector wells and
// knurled buttons fit the window and the three actual switch caps.
function scanner(a:Shop){
  const {t,box}=a
  bezel(a,0,1.363,.6435,.271,.087,.017,bronze)
  for(const s of hands){
    box(iron,s*.164,1.363,.647,.041,.094,.011)
    for(let j=-1;j<=1;j++)box(j?nickel:ochre,s*.164,1.363+.024*j,.653,.029,.01,.007)
    box(polar,s*.106,1.363,.647,.009,.032,.012)
    const q=s*.131
    t.face([[q-s*.012,1.077,.6465],[q-s*.012,1.109,.6465],[q+s*.016,1.093,.651]],iron,Z)
  }
  for(const x of [-.131,0,.131])bezel(a,x,1.093,.6195,.112,.092,.022,iron)
  t.turn(nickel,[0,1.093,.6465],[[-.002,.018],[.003,.018],[.005,.015],[.005,.012],
    [.002,.01],[-.002,.01]],10,[Z,X,Y])
}

// Reserve chart bands only on this cabinet's previously uncharted
// solid stock. The untouched optic stock (70) remains the exclusive
// source for the city's lamp survey. The dedicated opal inserts use a
// ceramic substrate and receive their radiance in the local shader.
export function cabinetLights(a:Shop,id:string,begin:number){
  const {uv,finish}=a.t.content(),index=serviceNames.indexOf(id)
  if(index<0)return
  for(const unit of serviceCircuits[id])fixture(a,index,unit)
  if(a.fine){
    if(id==='wharf-parcels'||id==='roller-post')reader(a,id==='roller-post')
    if(id==='dispatch-rack')scanner(a)
  }
  const chart=serviceChart(index)
  for(let j=begin+1;j<uv.length;j+=2){
    const stock=finish[j]
    // usedStock reserves U on the cabinet. Keep the already issued
    // optical circuit and any existing sheets outside this pass.
    if(stock>=64&&stock<=74&&stock!==70&&uv[j-1]<-.5&&uv[j]===-1)uv[j]=chart
  }
}
