import type { Yard } from '../../urban/admiralty/works'
import { hands, tar, ash, ochre, rubber } from '../interline/section'
import { course, lay } from '../../urban/pavement/finish'
import { finish } from '../../frontage/stock'
import { Inlay, octagon, type Plan } from '../../frontage/inlay'
import { type Arm, type Gate, shoulder, sill } from './interlock.ts'
import { head } from './interlockDeck.ts'

// The level part of the approach is a single 44 m draw plate. Machine
// all markings into it before it is seated. A1's centreline is x, the
// outbound traffic drives at +z, so the inside lane is always 4.5 m.
const iron=0x454b50,cut=0x23272b,across=0xc5bdaa
const drain=0x677177
function shaft(d:Inlay,x:number,z:number,s:number){
  d.stroke([x-2.29*s,z],[x+.83*s,z],.415,ash[0])
  d.cut([[x+2.616*s,z],[x+.774*s,z-.903],[x+.774*s,z+.903]],ash[0])
}
// An open triangular branch under the through arrow. The return arm
// on the outside of the last belt has no legal through movement.
function turning(d:Inlay,x:number,z:number,hand:number,end:boolean){
  const p=(u:number,v:number):Plan=>[x-u,z+v*hand]
  if(!end)shaft(d,x,z,-1)
  else d.stroke(p(-2.355,0),p(-.613,0),.42,ash[0])
  d.cut([p(-.929,-.19),p(-.716,.201),p(.16,1.047),p(.16,.492)],ash[0])
  d.cut([p(.16,.19),p(.88,.92),p(.16,1.647)],ash[0])
}

function tread(d:Inlay,start:number,z:number,side:number,outer:boolean,seed:number){
  // Wheels converge toward their nominal path as they enter a level lift
  // bay. Interrupt the burnish at the splice and the re-laid wheel patch.
  const salt=.041*seed,drift=side*(outer?.201:-.136)
  const points=[start,head-7.21+salt,head+2.896+salt,sill-11.748,sill]
  for(const hand of hands){
    const q=z+hand*.867
    let l=q-.237,r=q+.237
    for(let j=0;j<4;j++){
      const a=points[j],b=points[j+1]
      if(b<=a)continue
      const m=q+(j===3?0:j===2?.39*drift:drift)
      const spread=j===3?.237:j===1?.148+salt*.13:.26+salt*.12
      const lost=j===1&&(seed+hand)%2===0
      if(!lost)d.cut([[Math.max(a,start),l],[b,m-spread],[b,m+spread],[Math.max(a,start),r]],
        j===1?0x38393a:j===2?0x303338:rubber[0],course.polish)
      l=m-spread
      r=m+spread
    }
  }
}

function scuff(d:Inlay,x:number,z:number,drift:number){
  // Exit of a sharp turn, with a locked outside tyre. The second track
  // recovers sooner. The black comb stops before the bridge nosing.
  for(const side of hands){
    const n=side===1?9:6
    const centre=(t:number)=>z+side*.846+drift*t*t
    for(let k=0;k<n;k++){
      const a=k/9,b=(k+1)/9
      const u=x+a*9.55,v=x+b*9.55
      const l=centre(a),r=centre(b)
      const w=.171*(1-.64*a),h=.171*(1-.64*b)
      d.cut([[u,l-w],[v,r-h],[v,r+h],[u,l+w]],
        k<3?0x1f2124:k<6?0x292a2b:0x323435,course.polish)
      if(k===1||k===4)d.stroke([u,l],[v,r],.046,0x404344,course.traffic)
    }
  }
}

export function threshold(d:Yard,gate:Gate,arm:Arm,start:number){
  const span=sill-start
  if(span<1e-5)return
  const p=new Inlay([[start,-shoulder],[sill,-shoulder],[sill,shoulder],[start,shoulder]],tar[0])
  p.cells[0].treatment=course.traffic
  const id=(Math.floor(gate.distance)*71+17*gate.loop+arm.s*11)>>>0
  const hand=Math.sign(gate.tz)*arm.s
  const end=gate.arms.length===1
  for(const s of hands){
    const z=12.64*s
    if(d.mid)for(const lane of [4.5,9.9])
      tread(p,start,lane*s,s,lane>6,(id+Math.round(lane*2)+s)%10)

    // Service hatch for the snowmelt header, grit hopper or wet-weather
    // gully. Keep a complete drainage run behind the shoulder line.
    p.stroke([start,s*13.514],[sill,s*13.514],.178,cut,course.traffic)
    p.stroke([start,s*.1625],[sill,s*.1625],.167,ochre[0])
    p.stroke([start,z],[sill,z],.2,ash[0])
    for(let i=0;i<4;i++){
      const x=53.21+i*11.013
      p.stroke([x-1.971,s*7.2],[x+1.971,s*7.2],.168,ash[0])
      if(!d.mid)continue
      const h=d.ice?.93:d.dry?1.296:1.625
      p.cut(octagon(x,s*13.151,h,.219,.081),drain,d.ice?finish.extrusion:finish.drainage)
      if(d.fine){
        for(const k of hands)p.stroke([x+k*(h-.137),13.004*s],
          [x+k*(h-.137),13.297*s],.056,iron,finish.machined)
        p.stroke([x+3.077,s*7.17],[x+3.328,s*7.17],.164,across,course.stud)
      }
    }
    if(d.mid){
      for(const lane of [4.5,9.9]){
        const centre=(s===1?59.631:76.736)
        if(s>0)shaft(p,centre,lane,s)
        else if(end||(hand<0)===(lane>7))turning(p,centre,-lane,hand,end)
        else shaft(p,centre,-lane,s)
      }
      // Short pairs alongside the fast lane mark the gate's deceleration
      // zone. They become tighter in the direction of travel.
      for(const x of [92.644,88.237,84.338,81.104]){
        p.stroke([x,-11.713],[x,-12.483],.226,across)
        p.stroke([x,-7.379],[x,-8.117],.226,across)
      }
    }
  }
  if(d.fine){
    if(id%3===1)scuff(p,54.771,-9.974,hand*.898)
    else if(id%3===0){
      p.cut(octagon(82.614,4.69,4.162,1.681,.488),cut,course.traffic)
      p.cut(octagon(82.614,4.69,4.047,1.565,.412),0x2e3336,course.traffic)
      p.stroke([79.313,5.343],[86.53,5.291],.42,0x2c3031,course.polish)
    }
    const amber=d.ice?0xe68842:d.dry?0xead9b7:0xccae60
    for(let i=0;i<5;i++){
      const x=86.712+i*1.289
      p.stroke([x-.472,-1.837],[x+.212,-.482],.208,amber)
    }
    const loop=d.ice?drain:cut
    for(const s of hands)for(const k of [4.5,9.9]){
      // Clear the last tread trapezoid end at x=69.265 by a metre.
      // An induction loop straddling its crease creates a sliver.
      const x=s>0?66.891:71.274,z=k*s
      p.cut(octagon(x,z,.94,1.037,.116),loop,course.traffic)
      p.cut(octagon(x,z,.872,.969,.078),tar[0],course.traffic)
    }
  }
  for(const x of [sill-1.412,head-3.541]){
    p.stroke([x,-shoulder],[x,shoulder],.184,cut,course.traffic)
    if(d.mid)for(const j of hands){
      const u=x+j*.113
      p.stroke([u,-shoulder],[u,shoulder],.051,iron,finish.extrusion)
    }
  }
  lay(d.g,p,arm.s,arm.s)
}
