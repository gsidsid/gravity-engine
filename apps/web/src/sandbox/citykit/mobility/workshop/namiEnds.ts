import { type Car, seal, iron, sides } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import type { V, Coating } from '../../../vessel/geometry'
import { mix, sheet, rubber, black } from '../motor/die'
import type { Frame, Rib } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { end, insert, pin, top } from '../heavy/form'
import { cast, flint, fog, orbit } from './marqueShell'
import { coal, edge, garnet, scrub } from './shop'
import { shoulder } from './namiWell'

// At the front the first bend forms a deep negative inlet. Rear outer
// skin turns over a ledge wide enough to load a flight case. Dimensions
// in the third column are the draw behind the leading return in metres.
// A lined floor drops away behind the rolled lip. The last dimension
// is its change in height at full draw, tapering to zero at the jambs.
const liner=metal.elastic(0x0a0f13),mat=metal.elastic(0x080b0e)
const hem=metal.carbon(0x374249)
type Fold=[height:number,z:number,draw:number,stock:Coating|null,detail?:number,drop?:number]
const nose:Fold[]=[
  [.207,2.343,0,black],[.214,2.401,0,black,1],
  [.224,2.433,0,cast],[.237,2.438,0,coal,1],
  [.247,2.436,0,liner,0,-.011],[.257,2.433,.003,liner,1,-.005],
  [.279,2.407,.077,mat,0,.044],[.294,2.405,.096,mat,1],
  [.403,2.415,.104,liner],[.415,2.422,.089,liner,1],
  [.432,2.43,.018,null],[.438,2.432,.003,null,1],
  [.446,2.432,0,null],[.461,2.435,0,null,1],
  [.515,2.439,0,null],[.526,2.434,0,cast,1],
  [.536,2.422,0,seal],[.543,2.422,0,orbit,1],
  [.649,2.422,0,orbit],[.65,2.412,0,orbit],
  [.677,2.412,0,seal],[.687,2.412,0,null],
  [.739,2.412,0,seal],[.747,2.428,0,null,1],
  [.757,2.438,0,null],[.764,2.435,0,null,1],[.772,2.422,0,null],
]
// Recess the plate and both number lamps into the centre of the hatch.
// The lower skirt is separate from the crush cassette and scuff plate.
const stern:Fold[]=[
  [.211,2.296,0,black],[.222,2.345,0,black,1],
  [.251,2.374,.03,iron],[.285,2.385,.027,iron,1],
  [.304,2.407,.02,cast],[.313,2.416,.012,cast,1],
  [.326,2.421,0,coal],[.337,2.412,0,coal,1],
  [.351,2.415,0,null],[.385,2.43,0,null],
  [.404,2.432,0,null,1],[.417,2.43,0,flint],
  [.427,2.415,.004,cast,1],[.437,2.4,.012,seal],
  [.446,2.407,.02,null],[.479,2.426,.039,null,1],
  [.508,2.432,.045,null],[.523,2.435,.048,seal,1],
  [.533,2.424,.037,orbit],[.659,2.424,.037,orbit],
  [.67,2.432,.045,seal],[.676,2.436,.043,null,1],
  [.691,2.423,.015,null],[.709,2.412,0,null,1],
  [.721,2.412,0,null],[.814,2.412,0,null],
  [.835,2.403,0,null,1],[.863,2.381,0,null],
  [.891,2.384,0,null,1],[.9,2.4,0,seal],
  [.91,2.412,0,null],[.921,2.411,0,null,1],
  [.933,2.389,0,null],
]

type Column={x:number,depth:number,seat:number,edge:number}
function pattern(b:Car,front:boolean,join:Rib):Column[]{
  // Sample the metal either side of the two pressure lines. The inner
  // coordinates correspond to the deck. The last stations turn round
  // the corners on the very same folds used by the door and wheel dies.
  const xs=b.fine?[0,.187,.239,.269,.31,.41,.558,.582,.599,.615,.647,.695,.733]:
    b.mid?[0,.188,.262,.308,.448,.568,.607,.644,.696,.733]:
    [0,.188,.265,.316,.546,.626,.733]
  const line:Column[]=xs.map(x=>({
    x,depth:1,
    seat:front?Math.min(1,Math.max(0,(.645-x)/.078)):Math.min(1,Math.max(0,(.312-x)/.049)),
    edge:Math.max(0,(x-.641)/.092)*.004,
  }))
  const w=join[3]
  const tail=b.fine?[[.764,.997],[.811,.968],[.872,.762],[.896,.535],[.902,.282],[.904,0]]:
    b.mid?[[.784,.99],[.868,.748],[.903,.43],[.904,0]]:[[.805,.954],[.904,0]]
  for(const [x,depth] of tail)line.push({x:x*w/.904,depth,edge:.007,seat:0})
  return line
}

function pressEnd(b:Car,front:boolean,s:number,join:Rib,cols:Column[]){
  const [z,heel,toe,w,y]=join
  const die=(front?nose:stern).filter(t=>!t[4]||b.mid)
  const sign=front?1:-1
  const first=die[0][0],last=die.at(-1)![0]
  const rows=cols.map(({x,depth,seat,edge})=>die.map(([h,d,draw,,,drop=0]):V=>{
    const k=(h-first)/(last-first)
    const side=heel+(y-heel)*k
    const hip=toe+Math.max(0,(side-b.r)/(y-b.r))*(w-toe)
    const taper=(w-hip)*Math.max(0,(x-.663)/(w-.663))
    // A level lamp datum and hard badge lands. The raised leading edge
    // of the bumper protects the lighting cassettes in a parking knock.
    const lip=front&&h>=.65&&h<=.747?
      Math.min(1,Math.max(0,(x-.188)/.073))*(h<.68?.01:h>.74?.01:.024):0
    const corner=front&&h<.44?Math.max(0,1-Math.abs(x-.66)/.109)*Math.min(1,(h-first)/.095):0
    return [s*(x-taper),side+(h-drop*seat+(h-.44)*corner*.099-side)*depth,
      z+sign*depth*(d-Math.abs(z)-draw*seat-edge+lip)]
  }))
  // End the light band on the round of the wing. Carry paint right
  // down the outside of the duct rather than a black belt round the car.
  const tip=cols.findIndex(c=>c.x>=.79)
  const duct=cols.findIndex(c=>c.x>=.645)
  // Keep uninterrupted highlights across the broad pressings. Split
  // the tangent field only at an actual change of material.
  const stop=(i:number)=>{
    const [h,,,m]=die[i]
    if(m&&front&&h>=.247&&h<.432)return duct
    if(m&&h>=.414&&h<.739)return tip
    return rows.length-1
  }
  let start=0
  for(let i=1;i<die.length;i++){
    const last=stop(start)
    if(i<die.length-1&&die[i][3]===die[start][3]&&stop(i)===last)continue
    const metal=die[start][3]??b.ink
    if(last===rows.length-1)press(b,metal,rows,s*sign,start,i)
    else{
      press(b,metal,rows.slice(0,last+1),s*sign,start,i)
      press(b,b.ink,rows.slice(last),s*sign,start,i)
    }
    start=i
  }
  // Fold the stone guard back to the pack. Its outer crease is shared
  // with the lower toe of the pressed wing.
  const lip=rows.map(r=>r[0])
  for(let j=1;j<lip.length;j++){
    const a=lip[j-1],c=lip[j]
    const point=(p:V):V=>[p[0],heel,z]
    if(j===lip.length-1)b.t.face([a,c,point(a)],iron,[0,-1,0])
    else sheet(b,black,a,c,point(c),point(a),[0,-1,0])
  }
  return rows.map(r=>r.at(-1)!)
}

function lid(b:Car,front:boolean,s:number,frame:Frame){
  const dir=front?1:-1
  const ribs=frame.ribs.filter(q=>front?q[0]>=frame.front:q[0]<=frame.rear)
  if(!front)ribs.reverse()
  const joint=ribs.at(-1)!
  const cols=pattern(b,front,joint)
  const leading=pressEnd(b,front,s,joint,cols)
  const land=shoulder(b,s,joint).reverse()
  const n=cols.length-land.length
  const line=ribs.map(([z,,,,,w,y])=>cols.slice(0,n+1).map(({x}):V=>{
    const t=x/.733,rise=front?.018+.008*(1-Math.min(1,(z-1.062)/1.08)):.012
    // A shallow stamped power ridge on either side of the broad centre.
    const crease=front?Math.max(0,1-Math.abs(x-.558)/.108):0
    return [s*w*t,y+rise*(1-t*t)+crease*.013,z]
  }))
  const body=line.at(-1)!.concat(land.slice(1))
  const edge=body.pop()!
  leading.pop()
  press(b,b.ink,line,dir*s)
  const turns=[body]
  // The hinge is a wide, almost flat panel. Concentrate samples close
  // to the wipe, where the skin turns down to the brow of the light.
  for(const u of (b.fine?[.25,.52,.71,.84,.931]:b.mid?[.43,.74,.91]:[.64])){
    turns.push(body.map((p,j)=>{
      const q=leading[j],r=mix(p,q,u)
      const height=front?.066:.017
      r[1]+=u*(1-u)*height*cols[j].depth
      return r
    }))
  }
  turns.push(leading)
  press(b,b.ink,turns,dir*s)
  for(let i=1;i<turns.length;i++)b.t.face([turns[i-1].at(-1)!,turns[i].at(-1)!,edge],b.ink,[s*.3,1,dir*.34])
  if(!b.mid)return
  // Interrupted only at the rolled leading edge. The inlet for the
  // screen wash sits on the return of the scuttle, away from the glass.
  const seam=front?(b.fine?8:6):n-1
  let prev:V[]|undefined
  for(const band of [...line,...turns.slice(1)]){
    const [x,y,z]=band[seam]
    const rail:V[]=[[x-s*.004,y-.006,z],[x-s*.0022,y+.0019,z],[x+s*.0022,y+.0019,z],[x+s*.004,y-.006,z]]
    if(prev)press(b,rubber,[prev,rail],dir*s)
    prev=rail
  }
}

function intake(b:Car){
  const {t,mid,fine}=b
  const f=end(1)
  // The blades turn air down to the cooling pack. Keep the deep faces
  // in the lee of the narrow leading hem, with the tail of each blade
  // seated in the vertical carrier. Both ends key into the return.
  for(const y of [.321,.381]){
    const rail:V[][]=[]
    for(const x of [-.606,-.53,0,.53,.606]){
      const k=x*x
      const z=2.379-.074*k
      rail.push([[x,y-.026,z-.061],[x,y-.011,z-.006],
        [x,y-.006,z],[x,y-.001,z],[x,y+.001,z-.004],[x,y-.019,z-.061]])
    }
    press(b,liner,rail,1,0,2)
    press(b,hem,rail,1,2,3)
    press(b,mat,rail,1,3)
    if(mid)press(b,mat,rail.map(r=>[r[5],r[0]]),1)
  }
  if(!mid)return
  // Vertical anti-intrusion bars and the ranging module
  // behind the vanes, set back from the leading gravel shield.
  const count=fine?8:4
  for(let j=-count;j<=count;j++){
    const x=.531*j/count
    t.box(liner,[x,.34,2.313],[.007,.154,.025])
  }
  insert(b,black,[0,.359,2.398],f,.167,.082,.021,.116,.008)
  insert(b,orbit,[0,.36,2.403],f,.139,.06,.013,.016,.004)
  for(const s of sides){
    // Wheel-air curtains flare under the unpainted outer return.
    const at=(x:number,y:number,z:number):V=>[s*x,y,z]
    const inlet=[
      at(.655,.266,2.425),at(.702,.268,2.423),at(.80,.412,2.432),at(.748,.417,2.434),
    ]
    const inside=inlet.map(([x,y,z]):V=>[x,y,z-.048])
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      const [x,y]=inlet[i],[u,v]=inlet[j]
      sheet(b,i===1?flint:coal,inlet[i],inlet[j],inside[j],inside[i],[s*(v-y),s*(x-u),0])
    }
    t.face(inlet,liner,[s*.18,0,1])
    if(!fine)continue
    const eye=at(.038,.36,2.405)
    t.turn(hem,eye,[[-.01,.021],[.003,.021],[.004,.019],[.004,.017]],16,f)
    t.turn(fog,eye,[[-.006,.018],[.003,.018],[.005,.014],[.007,0]],16,f)
    pin(b,at(.349,.482,2.436),f,.009,cast)
    // Register chips on the raked leading face of the splitter.
    scrub(b,at(.363,.231,2.43569),[[0,-.359,.933],f[1],[0,.933,.359]],.211,.007,31+2*s)
  }
}

function hatch(b:Car){
  const {t,mid,fine}=b
  const f=end(-1)
  if(mid){
    insert(b,coal,[0,.86,-2.393],f,.284,.032,.012,.04,.003)
    edge(b,[0,.868,-2.398],f,cast,.263,.011,.025,.004)
    // Reversing camera under the release bar.
    if(fine)t.turn(fog,[.092,.853,-2.392],[[-.011,.009],[.005,.009],[.008,.007],[.01,0]],14,f)
  }
  for(const s of sides){
    const p=(x:number,y:number,z:number):V=>[s*x,y,-z]
    // Shut line from valance to the lip. The lower part terminates
    // behind the outer bezel of the two-piece stop light.
    if(mid){
      const seam=[p(.558,.439,2.402),p(.574,.50,2.432),
        p(.579,.719,2.413),p(.586,.813,2.413),p(.597,.867,2.384),p(.602,.901,2.402)]
      for(let j=1;j<seam.length;j++){
        if(j===2)continue
        t.beam(seal,seam[j-1],seam[j],.005,.005)
      }
      const mount=p(.655,.311,2.417)
      insert(b,seal,mount,f,.292,.034,.011,.069,.004)
      insert(b,garnet,p(.655,.311,2.421),f,.258,.021,.007,.019,.003)
      t.beam(black,p(.783,.269,2.38),p(.837,.248,2.265),.027,.057)
      for(let j=0;j<(fine?3:1);j++){
        const x=.239+j*.099
        const a=p(x,.212,2.199),c=p(x,.223,2.372),d=p(x,.268,2.366),e=p(x,.254,2.199)
        const face=[a,c,d,e]
        const other=face.map(([u,y,z]):V=>[u+s*.011,y,z])
        t.face(face,iron,[-s,0,0])
        t.face(other,coal,[s,0,0])
        t.face([a,c,other[1],other[0]],black,[0,-1,0])
        t.face([c,d,other[2],other[1]],flint,f[0])
      }
    }
    if(!fine)continue
    for(let i=1;i<=5;i++){
      const x=.088*i
      edge(b,p(x,.427,2.418),top,iron,.059,.021,.031,.005)
    }
    pin(b,p(.372,.391,2.432),f,.012,cast)
    scrub(b,p(.413,.399,2.431),f,.261,.009,s*591)
  }
}

export function namiEnds(b:Car,frame:Frame){
  for(const s of sides){
    lid(b,true,s,frame)
    lid(b,false,s,frame)
  }
  intake(b)
  hatch(b)
}
