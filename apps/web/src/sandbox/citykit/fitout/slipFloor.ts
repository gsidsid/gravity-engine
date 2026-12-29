import type { Site } from '../../urban/fronts/site'
import { mix } from '../../urban/pavement/surface'
import { metal } from '../../port/metalwork'
import { type Coating, type Shell, type V, Y } from '../../vessel/geometry'
import { serviceSump } from './serviceSump'
import { hands } from './supportsKit'

// Twenty millimetres of replaceable topping, feathered at the two
// street exits. The existing ground surface continues under it at y=0.
// All plan areas abut. No dark patch or line sits over a second face.
const datum=.02, aisle=2.746, rim=4.132
const bead=metal.satin(0x8e9187), bright=metal.turned(0xb9b8a6)
const tar=metal.elastic(0x322f2b), boot=metal.carbon(0x454b4a)
const joint=metal.grit(0x484540), oxide=metal.grit(0x855940)
const grate=metal.carbon(0x252c2d), bond=metal.ceramic(0xc8ad78)

function surface(b:Site){
  const t:Shell=Object.create(b.t)
  const dust=b.ice?0xb9c1bb:b.dry?0xbe8658:0x70715c
  const ash=b.dry?0x48403b:0x293337
  // Caster tracks fan out at the collection side, then turn into the
  // dispatch door. Dirt stays at the wall and along the trench edge.
  t.vertex=(p,n,m,u,v)=>{
    const [x,,z]=p
    const y=Math.abs(x)
    const speck=.5+.31*Math.sin(z*26.637+x*83.555)+.19*Math.sin(x*93.147-z*65.33)
    const shift=.083*Math.cos(.648*z)+.369*Math.max(0,z-5.69)
    const path=Math.abs(Math.abs(x-shift+.173)-.563)
    const rub=Math.max(0,1-4.79*path)
    const drag=Math.max(.0,1-2.43*Math.abs(Math.hypot(x-2.015,z-1.96)-1.622))
    const grit=m[2]===74
    const recess=Math.max(.0,(y-3.366)*.465)
    const edge=Math.max(.0,1-3.36*Math.abs(y-2.977))
    const splash=Math.max(0,1-1.379*Math.abs(x+2.418+.243*speck))
    const dirt=grit?(.068+.282*edge+.113*splash+recess)*(.386+speck):.223*speck
    const worn=grit?Math.max(rub,drag*.8)*(.51+.49*speck):0
    const colour=mix(mix(m[0],dust,Math.min(.62,dirt)),ash,Math.min(.54,.136*speck+.264*worn))
    const rough=Math.max(.19,Math.min(.91,m[1]+.089*speck-.291*worn))
    return b.t.vertex(p,n,[colour,rough,m[2]],u,v)
  }
  const quad=(m:Coating,a:V,c:V,d:V,e:V)=>t.face([a,c,d,e],m,Y)
  const tile=(m:Coating,x:number,u:number,z:number,v:number,h=datum,k=h)=>
    quad(m,[x,h,z],[u,k,z],[u,k,v],[x,h,v])
  const ramp=(x:number,u:number,z:number,v:number,h:number,k:number)=>
    quad(boot,[x,h,z],[u,h,z],[u,k,v],[x,k,v])
  return {b,t,tile,quad,ramp}
}
type Lay=ReturnType<typeof surface>

// Hairline splits propagate toward the nearest expansion joint. Keep
// the three old pours independent. The hot corner has been chased out
// and filled, the other two are chipped at isolated points only.
const splits=[
  [[0,.63],[.142,.556],[.167,.563],[.293,.517],[.401,.442],[.557,.385],[.608,.392],
    [.632,.371],[.633,.343],[.831,.259],[.946,.203],[1,.201]],
  [[0,.268],[.069,.273],[.153,.322],[.331,.354],[.381,.397],[.416,.405],[.437,.397],
    [.507,.398],[.629,.49],[.729,.536],[.899,.572],[1,.611]],
  [[0,.503],[.072,.488],[.21,.473],[.391,.481],[.492,.468],[.512,.449],[.597,.433],
    [.639,.436],[.735,.481],[.879,.512],[.901,.548],[1,.579]]
]
function repair({quad}:Lay,stone:Coating,x:number,u:number,z:number,v:number,row:number){
  const points=splits[row===9?0:row===7?1:2]
  const at=(k:number):V[]=>{
    const [a,d]=points[k],r=x+a*(u-x),h=z+(v-z)*d
    const width=.0021+.0054*((k*11+row*2)%7)/7
    const flake=(k+row)%5===0?.026:.002
    return [[r,datum,z],[r,datum,h-flake-width],[r,datum,h-width],[r,datum,h+width],[r,datum,v]]
  }
  let left=at(0)
  for(let i=1;i<points.length;i++){
    const next=at(i)
    const split=[stone,i%3?joint:oxide,row===9?joint:tar,stone]
    for(let k=0;k<4;k++)quad(split[k],left[k],next[k],next[k+1],left[k+1])
    left=next
  }
}

// Casting over the clay trap. The grip bar is let into a shallow
// pocket, with a worn bright face between two dark ends. One quarter
// was replaced in a different heat of steel.
function trap({tile}:Lay,stone:Coating,x:number,u:number,z:number,v:number){
  const a=x+.199,c=u-.16,p=z+.265,q=v-.354
  tile(stone,x,u,z,p)
  tile(stone,x,u,q,v)
  tile(stone,x,a,p,q)
  tile(stone,c,u,p,q)
  tile(bead,a,c,p,p+.037)
  tile(bead,a,c,q-.036,q)
  tile(tar,a,a+.031,p+.037,q-.036)
  tile(tar,c-.031,c,p+.037,q-.036)
  const l=a+.031,h=c-.031
  let prior=p+.037
  const paint=metal.satin(0x626861),second=metal.satin(0x74766a)
  for(const d of [p+.124,q-.247]){
    tile(paint,l,h,prior,d)
    tile(boot,l,l+.197,d,d+.112)
    tile(boot,h-.197,h,d,d+.112)
    tile(grate,l+.197,h-.197,d,d+.039)
    tile(bright,l+.197,h-.197,d+.039,d+.082)
    tile(tar,l+.197,h-.197,d+.082,d+.112)
    prior=d+.112
    if(d<p+.236){
      for(let k=0;k<5;k++){
        const b=prior+.103
        tile(k<3?paint:second,l,h,prior,b)
        tile(boot,l,l+.043,b,b+.027)
        tile(grate,l+.043,h-.046,b,b+.027)
        tile(boot,h-.046,h,b,b+.027)
        prior=b+.027
      }
    }
  }
  tile(second,l,h,prior,q-.036)
}

function course(r:Lay,z:number,v:number,i:number){
  const {b,tile}=r
  const ground=b.dry?0xa09683:b.ice?0x8c9a9c:0x999889
  const clay=b.dry?0x936b56:b.ice?0x526978:0x656558
  const a=-1.667+(i%3)*.263,e=1.313+(i%2)*.394
  const cuts=[-aisle,a-.012,a+.012,-.997,-.811,-.657,.186,.363,.568,e-.011,e+.011,aisle]
  for(let j=1;j<cuts.length;j++){
    const x=cuts[j-1],u=cuts[j]
    if(j===2||j===10){tile(joint,x,u,z,v);continue}
    const k=j<2?3:j>10?0:1
    const shade=.079+.247*((i*23+k*13)%11)/11
    const stone=metal.grit(mix(ground,clay,shade))
    if(i===9&&j===1||i===7&&j===11||i===4&&j===6){
      repair(r,stone,x,u,z,v,i)
    }else if(i===10&&j===1){
      trap(r,stone,x,u,z,v)
    }else if(i===8&&j===11||i===2&&j===1){
      // A previously opened core. A triangular dog-ear of original
      // floor survives alongside the pale edge of the new pour.
      const a=x+.297,c=z+.863
      r.quad(stone,[x,datum,z],[a,datum,z],[u,datum,c],[x,datum,c])
      r.t.face([[a,datum,z],[u,datum,z],[u,datum,c]],metal.grit(0x6d6e68),Y)
      tile(joint,x,u,c,c+.026)
      tile(metal.grit(0x817f70),x,u,c+.026,v)
    }else{
      const d=z+.47*(v-z)
      tile(stone,x,u,z,d)
      tile(stone,x,u,d,v)
    }
  }
}

// Lift-out inspection panels on the dry side. These are genuine cut
// areas of the pavement. The folded pull and the two dark sockets lie
// slightly lower than the ribs and the buffed retaining edges.
function lid(r:Lay,s:number,a:number,d:number,z:number,v:number){
  const {tile}=r
  const l=s*(a+.048),h=s*(d-.048)
  tile(boot,s*a,l,z,v)
  tile(bead,h,s*d,z,v)
  tile(tar,l,h,z,z+.028)
  tile(tar,l,h,v-.028,v)
  let start=z+.028
  for(const q of [z+.26,v-.34]){
    tile(boot,l,h,start,q)
    tile(boot,l,l+s*.098,q,q+.079)
    tile(boot,h-s*.098,h,q,q+.079)
    tile(grate,l+s*.098,h-s*.098,q,q+.024)
    tile(bright,l+s*.098,h-s*.098,q+.024,q+.048)
    tile(grate,l+s*.098,h-s*.098,q+.048,q+.079)
    start=q+.079
  }
  tile(boot,l,h,start,v-.028)
}

function edge(r:Lay,s:number,z:number,v:number,k:number){
  const {b,tile}=r
  const intake=s===(b.ice?1:-1)
  const drain=intake?2.955:3.242
  const end=drain+(intake?.221:.094)
  const age=.15+.061*((k*27+5)%5)
  const rimcoat=metal.grit(mix(b.ice?0x858f97:b.dry?0xa48065:0x8c8a76,0x4c4642,age))
  // Retaining rail and chipped inlaid guide. At the transfer stops
  // the clear unpainted metal bridges the two worn halves.
  tile(tar,s*aisle,s*2.771,z,v)
  tile(bead,s*2.771,s*2.797,z,v)
  const guide=b.ice?metal.enamel(0x699298):b.dry?metal.enamel(0xd09747):bond
  const crossing=k===8||k===11||k===2
  const start=z+(crossing?.063:.22+.069*(k%4)),last=v-(crossing?.059:.388+.042*(k%5))
  tile(rimcoat,s*2.797,s*2.885,z,start)
  tile(k%4===1?boot:guide,s*2.797,s*2.885,start,last)
  tile(rimcoat,s*2.797,s*2.885,last,v)
  tile(rimcoat,s*2.885,s*drain,z,v)
  tile(bright,s*drain,s*(drain+.029),z,v,datum,.014)
  tile(bead,s*(end-.032),s*end,z,v,.014,datum)
  const l=s*(drain+.029),h=s*(end-.032)
  // End returns close the 6 mm recess against each cross joint.
  for(const sign of hands){
    const u=sign<0?z:v
    b.t.face([[l,.014,u],[h,.014,u],[s*end,datum,u],[s*drain,datum,u]],boot,[0,0,-sign])
  }
  if(intake&&k%4!==0){
    const count=crossing?13:7
    const spacing=(v-z)/count
    for(let j=0;j<count;j++){
      const a=z+spacing*j,c=a+spacing*.48
      tile(j%5===0?bead:boot,l,h,a,c,.014)
      tile(grate,l,h,c,z+(j+1)*spacing,.014)
    }
  }else tile(grate,l,h,z,v,.014)
  const gate=s>0?(k===3||k===8):(k===6||k===11)
  if(s<0&&k===8)serviceSump(b,end,z,v,rimcoat)
  else if(gate)lid(r,s,end,rim,z,v)
  else{
    const c=end+.381
    tile(rimcoat,s*end,s*c,z,v)
    tile(k%4===3?oxide:rimcoat,s*c,s*rim,z,v)
  }
}

export function slipFloor(b:Site){
  const r=surface(b)
  const z=b.back+3.019,v=b.front-3.019
  const count=13,pitch=(v-z)/count
  for(let i=0;i<count;i++){
    const a=z+i*pitch,end=z+(i+1)*pitch
    const d=end-(i===count-1?0:.023)
    course(r,a,d,i)
    if(d<end)r.tile(joint,-rim,rim,d,end)
    for(const s of hands)edge(r,s,a,d,i)
  }
  for(const s of hands){
    const u=s<0?z:v
    r.ramp(-rim,rim,u,u+s*.274,datum,0)
    for(const k of hands){
      const x=k*rim
      b.t.face([[x,0,u],[x,datum,u],[x,0,u+s*.274]],boot,[k,0,0])
    }
    // The folded edge reaches grade. Keep the original sill independent
    // so that its hinge threshold and push pad retain their clearance.
    const x=s*rim
    b.t.face([[x,0,z],[x,datum,z],[x,datum,v],[x,0,v]],[0x4d4640,.68,68],[s,0,0])
  }
}
