import { formedTube, metal } from '../../port/metalwork'
import { add, type V, unit, mul } from '../../vessel/geometry'
import { type Job, forward, signs, vertical } from './fabrication.ts'
import { blackened, bolt, cable, cord, fold, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { noise, rust, scar, seep } from './wear.ts'

const brass=metal.turned(0xac794c)
const hide=metal.elastic(0x603b2c)
const linen=metal.grit(0xb19673)
const clay=metal.grit(0xa2543b)
const blue=metal.enamel(0x327573)
const night=metal.cord(0x384557)
const salt=metal.grit(0xc0b090)

// A roll screen between the leeward masts. The cable and split brass
// roller are separate so each worn panel can come out independently.
function windbreak(job:Job) {
  const {g,m,fine}=job
  const p=(x:number,y:number,z:number):V=>[-3.661+x,y,z]
  const n=fine?14:8
  for(const d of signs) {
    const y=2.614+.133*d
    g.beam(m.frame,p(-.064,y,d*1.709),p(.126,y,d*1.739),.133,.156)
    g.pipe(brass,p(0,2.629,.959*d),p(0,2.629,d*1.807),.044,8)
    g.beam(m.trim,p(0,2.629,d*1.682),p(-.017,y,d*1.677),.089)
  }
  g.band(brass,p(0,2.629,0),-1.569,1.207,.112,0,.011,n,forward)
  g.band(night,p(0,2.629,0),-1.453,.612,.151,0,.014,n,forward)
  g.band(clay,p(0,2.629,0),.643,1.11,.198,0,.019,n,forward)
  for(let i=0;i<6;i++) {
    const z0=-1.439+i*.343,depth=[1.71,1.748,1.668,1.731,1.497,1.151][i]
    const cloth=i===4?blue:i%3===0?clay:linen
    const edges=fine?10:4
    const point=(t:number,s:number,h=0):V=>p(-.101-.225*Math.sin(Math.PI*t)+.046*Math.sin(s*2.913+i*1.321)+h,
      2.623-t*(depth+.08*s),z0+.341*s+.026*t)
    const panel=(d:number,b:number,stock:typeof linen,off=0,steps=edges)=>{
      const rows=Array.from({length:steps+1},(_,j)=>{
        const t=d+(b-d)*j/steps
        return {a:point(t,.012,off),b:point(t,.988,off),n:unit([-1,.704*Math.cos(t*Math.PI)/depth,0])}
      })
      fold(g,stock,tint(stock,.754),rows,.024)
    }
    panel(0,1,cloth)
    g.pipe(hide,point(.988,0),point(.988,1),.025,6)
    if(!fine)continue
    panel(.733,.826,i%2?night:clay,-.008,2)
    panel(.838,.855,brass,-.012,1)
    g.pipe(zinc,point(.002,.5,.046),point(.002,.5,-.073),.031,7)
    for(let k=0;k<6;k++) {
      const f=.137+.126*k,t=noise(i+k*1.933)
      const a=add(mul(point(.988,0),1-f),mul(point(.988,1),f))
      const b=add(a,[-.019-.068*t,-.047-.148*t,.038*t])
      g.beam(k%3===0?hide:cloth,a,b,.018,.027)
    }
  }
  if(fine) {
    const hub=p(0,2.629,1.109)
    g.band(brass,hub,-.016,.057,.206,.163,.012,18,forward)
    for(const s of signs) {
      const a=add(hub,[s*.165,0,.031]),b=p(s*.109,1.033,1.11)
      cord(g,hide,a,add(a,[s*.074,-.276,0]),add(b,[-.146,.346,.031]),b,.011,9,5)
      g.pipe(oxide,b,p(0,.961,1.127),.023,6)
    }
    g.band(m.inlay,p(0,.947,1.127),-.043,.038,.076,.041,0,9,forward)
    stamp(g,'C1',add(hub,[0,-.109,-.001]),.061,linen)
  }
}

// Ceramic evaporator jar behind the rope seat, with a bail, replaceable
// filter cartridges and a wet-level window clear of the hot pump motor.
function cistern(job:Job) {
  const {g,m,fine}=job
  const base:V=[1.282,0,-1.67],n=fine?18:9
  const p=(x:number,y:number,z:number)=>add(base,[x,y,z])
  g.band(blackened,base,.033,.198,.389,0,.022,n,vertical)
  g.turn(clay,base,[[.156,0],[.156,.286],[.384,.361],[1.178,.396],[1.44,.337],[1.563,.172],[1.563,0]],n,vertical)
  g.band(blue,base,1.532,1.687,.234,0,.024,n,vertical)
  g.band(brass,base,1.656,1.732,.208,.071,.009,n,vertical)
  for(const y of [.392,1.193]) {
    const r=y<1?.389:.413
    g.band(blue,base,y-.067,y+.062,r,r-.059,.009,n,vertical)
    g.box(brass,p(0,y,r),[.238,.147,.082],.017)
    if(fine) {
      for(const s of signs)g.pipe(bolt,p(.086*s,y,r+.023),p(.086*s,y,r+.056),.02,6)
      g.band(oxide,base,y-.013,y+.022,r+.017,r-.044,0,n,vertical)
    }
  }
  g.pipe(m.glass,p(0,.407,.421),p(0,1.218,.439),.047,8)
  g.pipe(m.signal,p(0,.454,.457),p(0,.873,.468),.011,7)
  g.pipe(brass,p(0,1.649,0),p(0,2.489,0),.052,8)
  for(const s of signs) {
    const u=.497*s
    g.beam(blackened,p(.25*s,.917,0),p(u,.879,0),.108,.104)
    g.band(s===1?brass:blue,p(u,0,0),.614,1.292,.096,0,.023,fine?12:7,vertical)
    if(!fine)continue
    for(const y of [.671,1.223])g.band(rubber,p(u,0,0),y,y+.036,.114,.078,0,9,vertical)
    formedTube(g,brass,[p(u,1.241,0),p(u,1.931,0),p(.026*s,1.93,0)],.027,.121,7)
    cord(g,cable,p(u,.64,0),p(u,.19,.227),p(.279*s,.319,.295),p(.22*s,.388,.271),.021,8)
    const angle=Math.PI*s/6
    const v=unit([-.0434*Math.sin(angle),-1,-.0434*Math.cos(angle)])
    scar(job,p(.3873*Math.sin(angle),1.121,.3873*Math.cos(angle)),[Math.cos(angle),0,-Math.sin(angle)],v,.086,.559,u,salt)
  }
  if(fine) {
    g.box(m.inlay,p(0,2.016,.041),[.24,.249,.183],.021)
    g.band(blackened,p(0,2.016,.119),-.012,.061,.099,0,.007,12,forward)
    g.band(salt,p(0,2.016,.119),.058,.074,.074,0,0,10,forward)
    g.beam(rubber,p(0,2.016,.195),p(.037,2.057,.195),.011,.014)
    seep(job,p(0,.431,.429),.147,.052,1.41,rust)
  }
}

// Low-pressure mist taps above the rear perimeter, fed from the vessel
// through the metering head. The loose cable reaches each ceiling fan.
function header({g,m,fine}:Job) {
  g.pipe(oxide,[-3.563,2.453,-1.67],[3.559,2.453,-1.67],.051,9)
  for(const s of signs) {
    const u=3.594*s
    g.beam(m.frame,[u,2.454,-1.756],[u*.951,2.456,-1.628],.108)
    g.pipe(brass,[3.412*s,2.453,-1.67],[u,2.453,-1.67],.086,7)
    const x=2.49*s
    cord(g,cable,[x,2.459,-1.67],[x-.172,2.301,-.886],[x-.138,2.737,.189],[x,2.636,1.083],.02,fine?10:5)
    if(fine) {
      const clamp:V=[x,2.46,-1.67]
      g.box(blue,clamp,[.141,.182,.162],.026)
      g.pipe(zinc,add(clamp,[0,0,.073]),add(clamp,[0,0,.135]),.042,8)
    }
  }
  for(const [i,x] of [-2.79,-1.68,-.566,.547,1.902,2.912].entries()) {
    const p:V=[x,2.453,-1.67]
    g.band(m.inlay,p,-.129,.073,.075,0,0,7,vertical)
    g.band(i===1?m.accent:brass,p,-.173,-.094,.047,0,0,7,vertical)
    if(fine) {
      g.pipe(m.trim,[x,2.319,-1.69],[x,2.271,-1.582],.029,7,.053)
      g.pipe(blackened,[x,2.283,-1.602],[x,2.265,-1.572],.029,7)
    }
  }
}

// The front edge is hung on a lower independent line. Repaired strips are
// shorter than the originals and the near corner has been gathered up.
function valance({g,m,fine}:Job) {
  const v=(t:number):V=>[3.694*t,2.87+.467*t+.506*t*t,1.692+.133*t*t]
  const strips=18
  for(let i=0;i<strips;i++) {
    const t=i/strips*2-1,u=t+2/strips
    const a=v(t),b=v(u)
    g.pipe(hide,a,b,.037,6)
    const stock=i%5===2?blue:i%5===1?clay:i%4?night:linen
    const h=i<3?.127:.191+.214*noise(i)+.373*Math.max(0,t)
    const n=fine?6:3
    const rows=Array.from({length:n+1},(_,j)=>{
      const f=j/n
      const point=(s:number)=>add(v(s),[.072*f,-h*f,.046+.079*Math.sin(f*2.45+i*.62)*f])
      return {a:point(t+.001),b:point(u-.003-.017*f),n:unit([0,.263*Math.sin(f*2.41+i*.622),1])}
    })
    fold(g,stock,tint(stock,.764),rows,.022)
    if(i%4!==1&&i!==7)g.beam(m.signal,add(a,[0,0,.034]),add(b,[0,0,.034]),.026,.029)
    if(!fine)continue
    const tail=rows[n]
    g.pipe(i%3===0?oxide:brass,tail.a,tail.b,.016,6)
    g.pipe(zinc,add(a,[.047,.031,-.042]),add(a,[.047,-.064,.076]),.015,6)
    if(i%3===0) {
      // Tie a tag down to stop it flapping into the fan guard.
      const end=add(tail.b,[.062,-.047,.056])
      g.beam(hide,tail.b,end,.019)
      g.band(brass,end,-.011,.016,.039,.022,0,8,forward)
    }
  }
  for(const s of signs) {
    const top:V=[3.731*s,s<0?3.29:4.074,1.849]
    g.pipe(brass,v(s),top,.054,7)
    if(fine)g.pipe(oxide,add(v(s),[-.137*s,-.028,0]),add(top,[-.035*s,-.103,0]),.019,6)
  }
}

export function dustStation(job:Job) {
  windbreak(job)
  cistern(job)
  header(job)
  valance(job)
}
