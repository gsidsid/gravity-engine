import { type Car, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { press } from '../motor/pressingDie'
import { black, mix, sheet } from '../motor/die'
import { atZ, ease, lerp, stations } from './gtPlan'
import { coupeRails } from './coupePlan'
import { flint } from './marqueShell'

// Sweep the end of the die around the crash member. Every point on the
// side pressing is carried around the corner. The top row is the edge
// of the bonnet (front) or charging hatch (rear), not a second shell.
function cap(b:Car,q:number,s:number,edge:V[]){
  const front=s>0,n=b.fine?10:b.mid?6:4
  const roll=b.fine?[.132,.265,.42,.619,.823,1]:b.mid?[.218,.426,.71,1]:[.361,1]
  const tangent=edge.length-1-roll.length
  const c=edge[tangent][1],shelf=front?.638:.805
  // Carry the bonnet to the back of the folded lamp rail. The underside
  // turns down behind the mask, leaving both projector cells unobstructed.
  const corner=edge.map(([,y],j)=>{
    if(!j)return [q*.278,.145,s*(front?2.108:2.135)] as V
    if(j<=tangent){
      const f=ease((y-.374)/(c-.374))
      const height=y+(shelf-c)*f
      const d=front?2.108+.047*ease((height-.395)/.126)-.025*ease((height-.518)/.091):
        2.128+.027*ease((height-.438)/.101)-.024*ease((height-.558)/.12)+.052*ease((height-.687)/.118)
      return [q*(j===1?.405:.436),height,s*d] as V
    }
    const t=roll[j-tangent-1]
    const d=front?2.13+.048*(1-(1-t)**2)+.002*t:
      2.183+.012*Math.sin(t*Math.PI)-.028*t*t
    const h=front?.638+.02*(1-(1-t)**2.35)+.0016*t*(1-t):
      .805+.069*(1-(1-t)**2)+.011*Math.sin(Math.PI*t)
    return [q*lerp(.436,.415,t),h,s*d] as V
  })
  const rings:V[][]=[]
  for(let i=0;i<=n;i++){
    const angle=(1-i/n)*Math.PI*.5,f=Math.cos(angle),d=Math.sin(angle)
    const row=edge.map(([x,y,z],j):V=>{
      const [a,h,k]=corner[j]
      return [lerp(a,x,f),lerp(h,y,f),lerp(z,k,d)]
    })
    rings.push(row)
  }
  for(const u of (b.fine?[.5,0]:[0]))rings.unshift(corner.map(([x,y,z]):V=>[u*x,y,z]))
  press(b,black,rings,q*s,0,2)
  press(b,b.ink,rings,q*s,2)
  const low=rings.map(v=>v[0])
  for(let i=1;i<low.length;i++)b.t.face([[0,.147,edge[0][2]],low[i-1],low[i]],black,[0,-1,0])
  return rings.slice(b.fine?2:1).reverse().map(row=>row.at(-1)!)
}

// The outboard of each lid lands on the fender, without a floating
// or mirrored bonnet decal. Two hot drawn ridges off the cowl pick
// up the sky. Their spacing and strength narrow into the nose.
export function lid(b:Car,q:number,s:number,edge:V[]){
  const front=s>0,z0=coupeRails[front?3:0][0]
  const tip=cap(b,q,s,edge)
  const path=stations(b).filter(z=>s*(z-z0)>=-1e-8).map((z):V=>{
    const [,,,x,y]=atZ(z)
    return [q*x,y,z]
  })
  if(!front)path.reverse()
  path.push(...tip.slice(1))
  const sections=path.map(([w,y,z])=>{
    const x=q*w,p=(u:number,v:number):V=>[q*u,y+v,z]
    const t=(z-z0)/(tip.at(-1)![2]-z0)
    const f=ease(t/.357)*(1-ease((t-.663)/.337))
    const h=front?.023*f:.009*f
    const row=[p(0,h),p(.122,h)]
    if(!b.mid)return [...row,p(.665*x,-.003*f),p(.823*x,.013*f),p(x,0)]
    if(b.fine)row.push(p(.45*x,h*.91),p(.56*x,h*.715))
    else row.push(p(.521*x,h*.738))
    row.push(p(.661*x,-.003*f),p(.714*x,-.002*f))
    if(b.fine)row.push(p(.752*x,.003*f),p(.793*x,.011*f))
    row.push(p(.823*x,.013*f))
    if(b.fine)row.push(p(.868*x,.01*f),p(x-.036,.002*f))
    row.push(p(x-.017,0),p(x-.012,-.0036),p(x-.008,-.0021),p(x,0))
    return row
  })
  // Omit relief at the two header ends. The sealing channel still
  // reaches the edge, but cannot cut across the glass there.
  const k=sections[0].length-4
  for(const v of [sections[0],sections.at(-1)!]){
    for(const p of v)p[1]=v[0][1]
  }
  if(!b.mid)return press(b,b.ink,sections,q*s)
  press(b,b.ink,sections,q*s,0,k)
  press(b,black,sections,q*s,k,k+2)
  press(b,b.ink,sections,q*s,k+2)
  if(!front&&b.mid)exhaust(b,q,sections)
}

// Six shallow folded vanes above the aft inverter each sit down in the
// lid at both ends. They discharge away from the rear screen. No grille
// decal, scaled honeycomb or standing fins on the curved hatch glass.
function exhaust(b:Car,q:number,sections:V[][]){
  const n=b.fine?6:4
  const lower=(z:number,x:number)=>{
    let j=0
    while(j+2<sections.length&&sections[j+1][0][2]>z)j++
    const a=sections[j],c=sections[j+1]
    const r=(z-a[0][2])/(c[0][2]-a[0][2])
    const bed=(row:V[])=>{
      let i=0
      while(i+2<row.length&&q*row[i+1][0]<x)i++
      return mix(row[i],row[i+1],(q*x-row[i][0])/(row[i+1][0]-row[i][0]))
    }
    return mix(bed(a),bed(c),r)
  }
  const make=(f:number,u:number,d:number):V=>{
    const z=-1.784-.227*f-.018*u
    const x=lerp(.141+.046*f,.537-.077*f,u)
    const [,y]=lower(z,x)
    return [q*x,y+d,z]
  }
  const border=[0,.356,.566,.718,.903,1].map(u=>{
    return [make(.001,u,-.019),make(.001,u,.009),make(.998,u,.01),make(.998,u,-.024)]
  })
  for(const j of [0,1,2])press(b,black,border,q,j,j+1)
  for(let i=0;i<n;i++){
    const f=i/n
    const row=(u:number)=>{
      const a=(k:number,v:number)=>make(f+k/n,u,v)
      return [a(.065,-.026),a(.271,.017),a(.33,.018),a(.861,.013),a(.855,-.012)]
    }
    const blade=[row(0),row(.46),row(1)]
    press(b,iron,blade,q,0,1)
    press(b,flint,blade,q,1,2)
    press(b,black,blade,q,2,3)
    press(b,iron,blade,q,3,4)
    for(const j of [0,2]){
      const a=blade[j],v:V=[j?q:-q,0,0]
      sheet(b,black,a[0],a[1],a[2],a[4],v)
      b.t.face([a[4],a[2],a[3]],black,v)
    }
  }
}
