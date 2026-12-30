import { type Car, iron, seal } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Landing, press } from '../motor/pressingDie'
import { sheet, black } from '../motor/die'
import { doorStock } from './gtJoint'
import { atZ, archRadius, ease, footing, fluteLand, lowerX, sideRow, sillCrown, spring, stations, toe } from './gtPlan'

const wellX=(b:Car)=>b.track-b.halfTyre-.53*b.r
// The first row sits under the folded sill. Spend the intervening
// station on the brake channel rather than another hidden sill pleat.
const lowerLevels=(b:Car)=>b.fine?[.143,.188,.264,.31,.343]:b.mid?[.143,.265,.343]:[.143,.343]
const liner=metal.elastic(0x080b0d),turn=metal.elastic(0x171c1d)
const archFelt=metal.cord(0x242728), edgeBand=metal.elastic(0x333331)

// Tangent at the axle height and tucked in below. Die, rolled return
// and tub all use this offset so the arch never has a vertical heel or
// an isolated mudguard at its lower end.
function heel(b:Car,z:number,y:number){
  if(y>=spring)return z
  const a=z<0?b.axles[0]:b.axles[1]
  const k=ease(1-(Math.abs(z-a)-archRadius)/.132)
  return z-.8*(spring-y)**2*Math.sign(z-a)*k
}
function bottom(b:Car,p:Landing,s:number){
  const z=p[0],body=lowerLevels(b)
  const weight=fluteLand(z)
  // A low, hemmed step under the shut line feeds the rear brake inlet.
  // The outer land returns through the kick at 265 mm. Its top touches
  // the upper stamping exactly at the spring-line station.
  const land=b.fine?[0,.852,sillCrown,.8575,toe]:b.mid?[0,sillCrown,toe]:[0,toe]
  const row=body.map((y,i)=>{
    const pt=footing(atZ(heel(b,z,y)),y,s)
    if(i>0&&weight)pt[0]+=weight*(s*(land[i]+.47*(p[1]-.89))-pt[0])
    return pt
  })
  // Hem the sill back into the tray rather than stitch a square strip
  // over the bottom of the door. The outer return carries the curb shoe.
  const x=s*row[0][0],u=row[0][2]
  row.unshift([s*(x-.026),.14,u])
  const a:V=[s*wellX(b),.147,u]
  row.unshift(a)
  return row
}

// The tyre sees a rolled hem, then a dark liner. The arch and the
// tangent flanks share a silhouette in every view. The lower ends are
// formed on the same die, with a short return at the foot of each lip.
function wing(b:Car,s:number,z:number,stops:number[],panelsOnly:boolean){
  const {mid,fine}=b
  const levels=lowerLevels(b).slice(0,-1)
  const cuts:[number,number,number][]=[]
  for(const y of levels)cuts.push([-1,0,y])
  for(const u of stops){
    if(Math.abs(u-z)>archRadius+1e-8)continue
    const a=Math.abs(u-z)>=archRadius-1e-8?Math.sign(u-z):(u-z)/archRadius
    cuts.push([a,Math.sqrt(Math.max(0,1-a*a)),spring])
  }
  for(const y of [...levels].reverse())cuts.push([1,0,y])
  const rows=cuts.map(([a,c,k])=>{
    const j=z+a*archRadius,y=k+c*archRadius
    const p=footing(atZ(heel(b,j,y)),y,s)
    const bias=p[2]-j,x=s*p[0],f=ease((y-.147)/.18)
    const at=(r:number,w:number):V=>[s*(x+w),k+r*c,z+r*a+bias]
    // On the spring line the outside skin stands 45–90 mm beyond
    // the tyre shoulder. Turn the last lip in towards the tyre, then
    // take the water flange back up into the casting. The reveal and
    // the underside move together through the kick at the lower heel.
    const crown=c*c,heelLift=ease((spring-k)/.165)
    const rim=Math.min(x-.009,.824+.033*crown-.007*heelLift)
    const edge=Math.min(x+.003*f,rim+.017+.008*crown)
    const felt=.369+.004*crown+.009*heelLift
    const bed=Math.min(rim-.039,.778+.006*crown)
    const row=[p]
    if(fine)row.push(at(.398,.0023+.0018*f),at(.39,.0025+.001*f))
    if(mid){
      row.push(at(.383,edge-x),at(.381,rim-x),at(.393,rim-.027-x))
    }
    row.push(at(felt,(mid?bed:rim)-x))
    if(fine){
      // The pressed fibre tub turns under the water flange. Its return
      // closes on a reinforced piping, with the drain open at each toe.
      // Only the inner stock moves. The surveyed wheel lip, return and
      // felt gauge are all left on their original stations.
      const toe=.008*heelLift
      row.push(at(.383+.004*crown+toe,bed-.017-x))
      row.push(at(.376+.003*crown+toe,bed-.029-x))
    }
    row.push([s*wellX(b),k+.381*c,z+.381*a+bias])
    return row
  })
  // The 27 mm mounting return is continuous. A smaller formed fibre
  // edge rolls into the cavity just behind the tread shoulder and
  // prevents a direct view into the tub at approaching angles.
  const last=rows[0].length-1
  const hem=fine?last-5:mid?last-3:last-1
  press(b,b.ink,rows,s,0,hem)
  if(mid){
    press(b,turn,rows,s,hem,hem+1)
    press(b,fine?archFelt:liner,rows,s,hem+1,hem+2)
    if(fine){
      press(b,liner,rows,s,hem+2,hem+3)
      press(b,edgeBand,rows,s,hem+3,hem+4)
    }
  }
  press(b,liner,rows,s,last-1,last)
  // A fuel/traction pack separates the two deep tubs. Leave the inside
  // bearing face on the fixed chassis, not on the interchangeable skin.
  if(!panelsOnly){
    const wall=rows.map(r=>r[last])
    b.t.face(wall,liner,[s,0,0])
  }
  for(const i of [0,rows.length-1]){
    const row=rows[i],r=row[0]
    const j:V=[s*(s*r[0]-.026),.14,r[2]]
    for(let k=1;k<=last;k++)b.t.face([j,row[k-1],row[k]],black,[0,-1,0])
    b.t.face([j,row[last],[s*wellX(b),.147,r[2]]],black,[0,-1,0])
  }
}

function floor(b:Car,s:number,stops:number[]){
  const w=s*wellX(b),start=stops[0],end=stops.at(-1)!
  sheet(b,black,[0,.147,start],[w,.147,start],[w,.147,end],[0,.147,end],[0,-1,0])
}

export function flanks(b:Car,s:number,panelsOnly:boolean){
  // Give the undercut its own draw at the exit from the wheel tube.
  // Both jambs stay on their existing stations. Shift the almost
  // coincident sample next to the forward jamb rather than double it.
  const stops=stations(b).filter(z=>!b.mid||z<.862||z>1.067)
  if(b.mid)stops.push(-.640,.884,.953,1.004)
  // Back the leading shear of the lid at the same station as the
  // production stamping. The wide profile carries no separate lid.
  if(s<0&&b.mid&&!b.fine)stops.push(-.793)
  stops.sort((a,c)=>a-c)
  const rows=stops.map(z=>{
    const d=Math.min(...b.axles.map(a=>Math.abs(z-a)))
    const y=spring+(d>=archRadius-1e-8?0:Math.sqrt(archRadius*archRadius-d*d))
    const rail=atZ(z),row=sideRow(b,rail,s,y)
    if(s<0&&b.mid&&z> -1.08&&z<-.68){
      // Terminate the door crease on the hinge shoulder. A straight
      // generator through the wing lets a flush cover lift away from
      // its seat without having to flex across the character line.
      // The matched rocker, quarterlight rail and wheel stay untouched.
      const u=ease((z+1.08)/.086)*ease((-.68-z)/.111)
      const a=footing(rail,.529,s)[0],c=footing(rail,.679,s)[0]
      for(const v of row){
        const h=v[1],w=u*ease((h-.397)/.128)*ease((.766-h)/.074)
        if(w>0)v[0]+=(a+(c-a)*(h-.529)/.15-v[0])*w
      }
    }
    // Form the pocket in the actual steel before the seals, handle and
    // outlet are seated on its triangles. Leave the sill and shoulder
    // alone so both toe and header still finish flush with the wing.
    if(b.mid&&z===1.004)for(const p of row)
      p[0]-=s*.026*ease((p[1]-spring)/.069)*ease((.644-p[1])/.096)
    return row
  })
  const stock=doorStock(b,s)
  if(b.mid)stock.stamp(rows)
  else{
    // Keep the exit of the return above the crease even at distance.
    // Use one extra longitudinal strip only between the wheel flanges.
    // At each end the new point divides the original straight edge.
    const first=stops.findIndex(z=>z>=b.axles[0]+archRadius-1e-8)
    const last=stops.findIndex(z=>z>=b.axles[1]-archRadius-1e-8)
    const middle=rows.slice(first,last+1).map(r=>{
      const a=r[1],c=r[2],z=a[2],w=fluteLand(z)
      const h=.642*w+(a[1]+.31*(c[1]-a[1]))*(1-w)
      const k=(h-a[1])/(c[1]-a[1])
      const x=a[0]+k*(c[0]-a[0])
      const step:V=[x+w*(s*(.88+.47*(atZ(z)[1]-.89))-x),h,z]
      return [r[0],a,step,...r.slice(2)]
    })
    stock.stamp(rows.slice(0,first+1))
    stock.stamp(middle)
    stock.stamp(rows.slice(last))
  }
  for(const z of b.axles)wing(b,s,z,stops,panelsOnly)
  const [a,c]=b.axles
  const runs=[[stops[0],a-archRadius],[a+archRadius,c-archRadius],[c+archRadius,stops.at(-1)!]]
  for(const [left,right] of runs){
    const cut=stops.filter(z=>z>=left-1e-8&&z<=right+1e-8)
    const section=cut.map(z=>{
      const p=atZ(z),section=bottom(b,p,s)
      if(!b.mid&&left<0&&right>0){
        const a=section[2],c=section[3],w=fluteLand(z)
        const u=(.265-a[1])/(c[1]-a[1])
        const x=a[0]+u*(c[0]-a[0])
        section.splice(3,0,[x+w*(s*(sillCrown+.47*(p[1]-.89))-x),.265,a[2]+u*(c[2]-a[2])])
      }
      return section
    })
    press(b,black,section,-s,0,2)
    stock.stamp(section,2)
    if(b.mid&&left<0&&right>0){
      // A replaceable carbon runner between the two wheel lips. The
      // ground edge, the brushed return and the drilled door threshold
      // have independent longitudinal folds. Keep the height of all
      // three fixed and tuck only the ends into the fender pressings.
      // The middle of the outer runner is straight between the end
      // presses. Avoid a hidden return under every medium door rib.
      const points=cut.filter((z,i)=>Math.abs(z)>.69||b.fine&&i%2===0)
      const land=points.map(z=>{
        const p=atZ(z),x=lowerX(p,.147)
        const end=ease(Math.min(z-left,right-z)/.178)
        const ledge=Math.max(x+.016,.896)*end+(x+.016)*(1-end)
        const point=(u:number,y:number):V=>[s*u,y,heel(b,z,y)]
        return [
          point(x-.029,.15),point(ledge-.01,.139),point(ledge,.149),
          point(ledge-.001,.166),point(ledge-.007,.172),
          point(ledge-.01,.194),point(ledge-.019,.2),point(x-.016,.2),
        ]
      })
      press(b,black,land,-s,0,2)
      press(b,iron,land,-s,2,3)
      press(b,seal,land,-s,3,4)
      press(b,b.ink,land,-s,4,6)
      press(b,seal,land,-s,6)
      for(const i of [0,land.length-1]){
        const v=land[i]
        for(let k=2;k<v.length;k++)b.t.face([v[0],v[k-1],v[k]],black,[0,0,i?1:-1])
      }
    }
  }
  if(!panelsOnly)floor(b,s,stops)
  return {
    seat:stock.seat,
    back:[...bottom(b,atZ(stops[0]),s).slice(0,-1),...rows[0]],
    front:[...bottom(b,atZ(stops.at(-1)!),s).slice(0,-1),...rows.at(-1)!],
  }
}
