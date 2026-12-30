import { type Car, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { press } from '../motor/pressingDie'
import { black } from '../motor/die'
import { atZ, ease, lerp, shoulderCuts, stations } from './gtPlan'
import { coupeRails } from './coupePlan'
import { flint } from './marqueShell'

// Sweep the end of the die around the crash member. Every point on the
// side pressing is carried around the corner. The top row is the edge
// of the bonnet (front) or charging hatch (rear), not a second shell.
function cap(b:Car,q:number,s:number,edge:V[]){
  const front=s>0,n=front?(b.fine?10:b.mid?6:4):b.fine?11:b.mid?6:4
  const roll=shoulderCuts(b)
  const tangent=edge.length-1-roll.length
  const c=edge[tangent][1],shelf=front?.638:.756
  // Carry the bonnet to the back of the folded lamp rail. The underside
  // turns down behind the mask, leaving both projector cells unobstructed.
  const corner=edge.map(([,y],j)=>{
    if(!j)return [q*.278,.145,s*(front?2.108:2.135)] as V
    if(j<=tangent){
      const f=ease((y-.374)/(c-.374))
      const height=y+(shelf-c)*f
      const d=front?2.108+.047*ease((height-.395)/.126)-.025*ease((height-.518)/.091):
        2.081+.018*ease((height-.362)/.167)+.006*ease((height-.546)/.158)
      return [q*(j===1?.405:.436),height,s*d] as V
    }
    const t=roll[j-tangent-1]
    // On the nose the lid sits just above the headlamp frame.
    // At the tail the face is a near-vertical land with a kicked lip.
    // The fender should never inflate into a round tube at either end.
    const h=front?.638+.041*(1-(1-t)**2):
      .756+.128*ease(t/.785)+.021*ease((t-.565)/.435)
    const d=front?2.13+.061*ease(t/.79)-.009*t**4:
      2.105+.071*ease(t/.491)+.026*ease((t-.403)/.284)-.019*ease((t-.778)/.222)
    return [q*lerp(.436,.415,t),h,s*d] as V
  })
  const rings:V[][]=[]
  for(let i=0;i<=n;i++){
    // The liftback uses a near-square outer return to follow the
    // back of the lens. Keep the full-width transverse fold level
    // before it turns into the wing, at every tessellation.
    const u=i/n,angle=(1-u)*Math.PI*.5
    const f=front?Math.cos(angle):1-(1-u)**2.46
    const d=front?Math.sin(angle):1-u**2.54
    const row=edge.map(([x,y,z],j):V=>{
      const [a,h,k]=corner[j]
      if(front){
        const w=ease((y-.415)/.196)
        // The sensor beam and folded leading edge sit on a common
        // transverse line until the last turn into the wing.
        const r=lerp(f,1-(1-u)**2.18,w),v=lerp(d,1-u**2.43,w)
        return [lerp(a,x,r),lerp(h,y,1-v),lerp(z,k,v)]
      }
      // The terminal enters an inclined wing. Match that longitudinal
      // tangent instead of drawing the transverse arc to a hard stop.
      // Rise with depth, keeping the long fold behind the lens level.
      const t=roll[j-tangent-1]??0
      const radius=z-k,flank=(.183-.071*t)*radius*f**6
      const rise=.14*ease((y-.374)/.496)*radius
      return [lerp(a,x,f)-q*flank*d,y-d*(rise+d*(y-h-rise)),lerp(z,k,d)]
    })
    rings.push(row)
  }
  for(const u of (b.fine&&front?[.5,0]:[0]))rings.unshift(corner.map(([x,y,z]):V=>[u*x,y,z]))
  press(b,black,rings,q*s,0,2)
  if(front)press(b,b.ink,rings,q*s,2)
  else{
    // Split the normal at the folded hem. All strips share positions.
    const lip=tangent+(b.fine?4:b.mid?3:2)
    press(b,b.ink,rings,q*s,2,lip)
    press(b,b.ink,rings,q*s,lip)
  }
  const low=rings.map(v=>v[0])
  for(let i=1;i<low.length;i++)b.t.face([[0,.147,edge[0][2]],low[i-1],low[i]],black,[0,-1,0])
  return rings.slice(b.fine&&front?2:1).reverse().map(row=>row.at(-1)!)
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
  if(!front)return bridge(b,q,path)
  const sections=path.map(([w,y,z])=>{
    const x=q*w,p=(u:number,v:number):V=>[q*u,y+v,z]
    const t=(z-z0)/(tip.at(-1)![2]-z0)
    const f=ease(t/.248)*(1-ease((t-.644)/.298))
    const h=.012*f
    const row=[p(0,h),p(.122,h)]
    if(!b.mid)return [...row,p(.665*x,-.003*f),p(.823*x,.009*f),p(x,0)]
    if(b.fine)row.push(p(.45*x,h*.91),p(.56*x,h*.715))
    else row.push(p(.521*x,h*.738))
    row.push(p(.661*x,-.003*f),p(.714*x,-.002*f))
    if(b.fine)row.push(p(.752*x,.003*f),p(.793*x,.004*f))
    row.push(p(.823*x,.009*f))
    if(b.fine)row.push(p(.868*x,.008*f),p(x-.036,.002*f))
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
}

// The trailing lid is a folded pressure rim around a dropped inverter
// plenum. End each strip on the actual quarter-panel edge, even where
// the latter twists into the lip behind the wheel. One opening spans
// the lid rather than two applied grilles above a second painted skin.
function mouth(z:number){
  return .601-.103*ease((z-1.751)/.313)
}

function bridge(b:Car,q:number,path:V[]){
  const rails=path.map(([x,y,z])=>[Math.abs(x),y,-z])
  // Split only the two crossing triangles at the plenum boundary,
  // preserving the exact straight outer edge shared with the quarter.
  for(const depth of [1.762,2.049]){
    const i=rails.findIndex(r=>r[2]>depth)
    const a=rails[i-1],c=rails[i]
    if(!a||!c||Math.min(c[2]-depth,depth-a[2])<.0001)continue
    const u=(depth-a[2])/(c[2]-a[2])
    rails.splice(i,0,[lerp(a[0],c[0],u),lerp(a[1],c[1],u),depth])
  }
  const nose=rails.findIndex(p=>p[2]>=1.762-.0001),heel=rails.findIndex(p=>p[2]>=2.049-.0001)
  const rows=rails.map(([x,y,d],i)=>{
    const depth=i>=nose&&i<=heel
    // Carry each trailing shoulder into the lid. Two low folded
    // strakes guide the air over the heat exchanger, flattening as
    // the rolled trailing edge turns down over the stop lights.
    const swell=ease((d-1.751)/.16)*(1-ease((d-2.036)/.135))
    const crown=.015*ease((d-2.062)/.068)*(1-ease((d-2.132)/.047))
    const a=depth?mouth(d):Math.min(mouth(d),x-.126)
    const p=(w:number,h:number):V=>[q*w,y+h,-d]
    const foot=depth?-.042:crown
    const land=depth?.009:crown
    const k=x-a
    const row=[p(0,foot),p(a-.015,foot),p(a-.008,land-.002),
      p(a,land),p(a+.109*k,land+.009*swell),p(a+.244*k,crown+.044*swell),
      p(a+.339*k,crown+.05*swell),p(a+.431*k,.048*swell+.8*crown),p(a+.774*k,.016*swell),
      p(x-.016,.002*swell),p(x-.011,-.0028),p(x-.007,-.0017),p(x,0)]
    // Keep the pressure ridge even when the narrow hem disappears.
    if(b.fine)return row
    return (b.mid?[0,1,2,3,5,6,9,10,11,12]:[0,1,3,6,9,12]).map(j=>row[j])
  })
  const fore=rows.slice(0,nose+1),aft=rows.slice(heel),well=rows.slice(nose,heel+1)
  const edge=b.mid?3:2,outer=b.mid?rows[0].length-4:rows[0].length-1
  press(b,black,well,-q,0,1)
  press(b,iron,well,-q,1,edge)
  for(const reach of [fore,aft])press(b,b.ink,reach,-q,0,edge)
  press(b,b.ink,rows,-q,edge,outer)
  if(b.mid){
    press(b,black,rows,-q,outer,outer+2)
    press(b,b.ink,rows,-q,outer+2)
  }
  foils(b,q)
}

// Three hollow transverse extrusions. Their root ends drop onto the
// turned edge of the plenum. There is real air between the louvres,
// clear all the way to the shaded heat exchanger, even at distance.
function foils(b:Car,q:number){
  const cuts=b.fine?[0,.42,.723,.881,.967,1.016]:b.mid?[0,.714,.927,1.016]:[0,.852,1.016]
  for(let j=0;j<3;j++){
    const blade=cuts.map(u=>{
      const bow=ease((u-.621)/.401),turn=ease((u-.799)/.214)
      const p=(f:number,k:number):V=>{
        const d=1.781+j*.091+.074*f-.013*bow
        const [,,,,y]=atZ(-d)
        // Each rolled foil is shallower toward the wake. The feet
        // close under the upstand without crossing the painted ridge.
        const lift=1.334-.224*j
        return [q*u*mouth(d),y+k*lift*(1-.579*turn)-.019*turn+.003*(1-u*u),-d]
      }
      const row=[p(0,.003),p(.052,.011),p(.227,.021),p(.859,.051),
        p(.947,.052),p(1,.047),p(1,.029),p(.878,.028),p(.033,-.005)]
      if(b.fine)return row
      return (b.mid?[0,2,3,5,6,8]:[0,3,6,8]).map(k=>row[k])
    })
    const nose=b.fine?3:b.mid?2:1
    const end=blade[0].length-1
    press(b,black,blade,q,0,nose)
    press(b,b.mid?flint:iron,blade,q,nose,nose+1)
    press(b,iron,blade,q,nose+1,end)
    const base=blade.map(row=>[row[end],row[0]])
    press(b,black,base,q)
    // At the last station the blade folds back on itself. Partition
    // the closed flange at the two return bends. A fan across this
    // relief would turn the small triangle under the rolled edge over.
    const cap=blade.at(-1)!
    const fins=b.fine?[[0,1,8],[1,2,8],[2,7,8],[2,3,7],[3,4,7],[4,6,7],[4,5,6]]:
      b.mid?[[0,1,5],[1,2,5],[2,4,5],[2,3,4]]:[[0,1,3],[1,2,3]]
    for(const [i,m,n] of fins)b.t.face([cap[i],cap[m],cap[n]],black,[q,0,0])
  }
}
