import { type V, add } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, iron, seal, steel } from '../../../urban/fleet/schedule'
import { press } from '../motor/pressingDie'
import { mix, black } from '../motor/die'
import { flint, orbit } from './marqueShell'
import { nickel, signal } from './shop'
import { atZ, tangent, spring, lerp } from './gtPlan'
import type { Seat } from './gtJoint'

// The inclined casting picks up the door hinge below the inner rail.
// The glass aims slightly inboard. The cap carries a real wraparound
// indicator in its outer seam, with a pivot recessed under the base.
const silvered = metal.glass(0x7a909b)
const cap = [
  [1,.064],[.991,.355],[.925,.654],[.795,.853],[.599,.964],
  [.323,.999],[-.396,.971],[-.646,.914],[-.846,.779],[-.961,.569],
  [-1,.274],[-.993,-.043],[-.916,-.392],[-.711,-.722],[-.425,-.936],
  [.245,-.996],[.589,-.959],[.813,-.846],[.954,-.63],[.997,-.123],
]
const capMid = [0,2,4,6,8,10,12,14,16,18,19].map(i=>cap[i])
const capFar = [0,4,8,11,14,17].map(i=>cap[i])
function mirror(b:Car,q:number){
  const {fine,mid,t}=b
  const base:V=[q*.775,.759,.928]
  const arm:V=[q*.867,.883,.841]
  const section=fine?cap:mid?capMid:capFar
  const n=section.length
  // A left driving position means the far-side lens has a greater
  // yaw and shallower vertical tilt to see back down the next lane.
  const yaw=q<0?.31:.54, rise=q<0?.128:.086
  const ring=(x:number,y:number,z:number,w:number,h:number,sweep:number,pitch=0)=>{
    const row:V[]=section.map(([u,v])=>[q*(x+w*u),y+h*v+.003*u,z+sweep*u+pitch*(h*v+.003*u)])
    row.push(row[0])
    return row
  }
  const rows=[
    ring(.87,.914,.774,.087,.053,-.087*yaw),ring(.87,.914,.781,.094,.059,-.094*yaw),
    ring(.87,.914,.813,.095,.061,-.069*yaw),ring(.87,.914,.872,.095,.058,-.008),
    ring(.864,.911,.924,.074,.039,.008),ring(.855,.907,.943,.047,.017,.009),
  ]
  if(!mid)rows.splice(1,2)
  const seam=fine?11:mid?6:3
  press(b,b.ink,rows,-q,0,seam)
  press(b,black,rows,-q,seam,n-1)
  press(b,mid?signal:flint,rows,-q,n-1,n)
  t.face(rows.at(-1)!.slice(0,n),flint,[0,0,1])
  const band=ring(.87,.914,.786,.078,.044,-.078*yaw,rise)
  press(b,seal,[rows[0],band],q)
  t.face(band.slice(0,n),silvered,[-q*yaw,rise,-1])
  t.beam(black,base,arm,.041,.058,mid?.009:0)
  if(!mid)return
  const root:V=[q*.812,.799,.896]
  t.beam(iron,[q*.778,.766,.958],root,.076,.051,.008)
  t.beam(flint,mix(base,arm,.38),add(arm,[q*.017,0,-.004]),.028,.061,.006)
  if(fine){
    const edge=rows.slice(1,5).map(v=>[v[0],v[n-1]])
    const crimp=edge.map(([a,c])=>[mix(a,c,.39),add(mix(a,c,.6),[q*.00082,0,0]),mix(a,c,.81)])
    press(b,nickel,crimp,q)
    t.pipe(iron,[q*.92,.872,.847],[q*.92,.847,.847],.014,12)
    t.pipe(orbit,[q*.92,.85,.847],[q*.92,.845,.847],.01,10)
  }
}

// No bolt-on grab bar: the dark strip is a shadow return around a
// low pull which sits just out of the metal when unlocked.
function handle(b:Car,q:number,fit:Seat){
  const cuts=[[-.519,.016],[-.514,.023],[-.507,.026],[-.298,.026],[-.291,.023],[-.286,.016]]
  const rows=cuts.map(([z,r])=>{
    const h=.692
    const pt=(u:number,d:number)=>fit(z,h+u*r,d)
    return [pt(-1,-.008),pt(-.915,.005),pt(-.236,.004),pt(.045,.011),
      pt(.71,.009),pt(.811,.005),pt(1,.004),pt(1,-.01)]
  })
  press(b,black,rows,-q,0,2)
  press(b,flint,rows,-q,2,3)
  press(b,b.ink,rows,-q,3,4)
  press(b,nickel,rows,-q,4,5)
  press(b,black,rows,-q,5,7)
  for(const j of [0,5]){
    const v=rows[j],hint:V=[0,0,j?1:-1]
    for(const [a,c,d] of [[0,1,2],[2,3,4],[2,4,5],[2,5,6],[2,6,7],[0,2,7]])b.t.face([v[a],v[c],v[d]],black,hint)
  }
  if(b.fine){
    const v=fit(-.45,.699,.015)
    b.t.pipe(iron,add(v,[-q*.023,0,0]),v,.006,12)
  }
}

// The opening follows the die both over the 26 mm draw and around
// its trailing return. One narrow turned leading edge, exposed steel
// on the lip and three swept, closed airfoils in the dark exit.
const duct=metal.elastic(0x090d11)
const vane=metal.satin(0x444e53)
function gill(b:Car,q:number,fit:Seat){
  const rise=tangent(atZ(1.004))-spring
  const cuts=b.fine?[
    [.048,.97,1.036],[.058,.956,1.051],[.089,.949,1.058],
    [.327,.949,1.066],[.494,.949,1.069],[.594,.951,1.066],
    [.641,.963,1.052],[.652,.971,1.042],
  ]:[
    [.048,.97,1.038],[.081,.949,1.054],[.357,.949,1.066],
    [.49,.949,1.068],[.59,.951,1.062],[.652,.969,1.041],
  ]
  // Support the flexible lining on both diagonals of the lower
  // stamping. A single chord from the side wall to the centreline
  // crosses the steel on the steep toe, even with both ends seated.
  const rows=cuts.map(([u,a,c],i)=>{
    const h=spring+rise*u,end=i===0||i===cuts.length-1
    const lift=.0046*Math.max(0,Math.min(1,(.494-u)/.27))
    const at=(z:number,d:number)=>fit(z,h,d)
    return [at(a-.005,-.006),at(a,.004+lift),at((a+1.004)*.5,.0058+lift),
      at(1.004,.0042),at((c+.986)*.5,.0053+lift),at(c-.018,.004+lift),
      at(c-.011,end?.009:.013),at(c-.006,end?.011:.0145),
      at(c+.002,.009),at(c+.011,-.006)]
  })
  press(b,black,rows,q,0,1)
  press(b,duct,rows,q,1,5)
  press(b,flint,rows,q,5,6)
  press(b,steel,rows,q,6,7)
  press(b,b.ink,rows,q,7,9)
  for(const i of [0,rows.length-1]){
    const rim=rows[i],sgn=i?1:-1
    const lower=rim.map(([,,z])=>fit(z,rim[0][1]+sgn*.006,-.009))
    press(b,black,[rim,lower],q*sgn)
  }

  for(const [h,z] of (b.fine?[[.401,.958],[.459,.956],[.524,.965]]:[[.422,.957],[.504,.963]])){
    const blade=[z,1.004,1.052].map((v,i)=>{
      // Both roots disappear into the offset wall. The two turned
      // edges leave a thin catchlight even in the showroom shade.
      // The lower blade crosses the lower door crease. Stand its
      // inboard end higher on the root to clear the lining here.
      const y=h+(v-z)*.064,depth=i===1?.021:i||h<.41?.013:.007
      return [fit(v,y-.009,-.005),fit(v,y,depth-.002),
        fit(v,y+.0035,depth),fit(v,y+.008,-.005)]
    })
    press(b,black,blade,-q,0,1)
    press(b,flint,blade,-q,1,2)
    press(b,vane,blade,-q,2,3)
    for(const i of [0,2])b.t.face(blade[i],iron,[0,0,i?1:-1])
  }
}

// A shallow fast-charge socket cover sits on the least curved area
// ahead of the rear tyre. The squared hinge turns into two short rolled
// corners and a small finger notch, all on the local side pressing.
function inlet(b:Car,at:Seat){
  const points:number[][]=[]
  const stations=b.fine?4:2
  // Straight shear paths between matching 19 mm tool radii. Sample
  // the shoulders through the wing break as well as on the flats.
  for(let i=0;i<4;i++){
    const x=i<2?1:-1,y=i===0||i===3?-1:1
    for(let j=0;j<=stations;j++){
      const a=(i-1+j/stations)*Math.PI/2
      points.push([-.887+x*.0645+.019*Math.cos(a),.602+y*.04+.019*Math.sin(a)])
    }
    if(i===1||i===3)points.push([-.887,.602+y*.059])
  }
  // The wing changes draw twice through the long sides of the lid.
  // Support those gasket spans on the actual skin so the seal does
  // not bridge the shoulder and disappear in the painted face.
  const land:number[][]=[]
  for(let i=0;i<points.length;i++){
    const [z,y]=points[i],[x,h]=points[(i+1)%points.length]
    const run=Math.abs(h-y)
    const count=run<.024?1:Math.ceil(run/(b.fine?.0088:.0134))
    for(let j=0;j<count;j++)land.push([lerp(z,x,j/count),lerp(y,h,j/count)])
  }
  const shape=land.map(([z,y])=>{
    const p=(t:number,h:number)=>at(lerp(-.887,z,t),lerp(.602,y,t),h)
    return [p(1.035,-.005),p(1.008,.0033),p(.955,.0036),p(.932,.0031),p(.904,-.004)]
  })
  shape.push(shape[0])
  press(b,seal,shape,1,0,3)
  press(b,b.ink,shape,1,3,4)
  if(!b.fine)return
  // Finger relief in the cover. The small pull rolls away under a
  // narrow satin return. Both ends die into the same pressed skin.
  const recess=[[-.878,.003],[-.875,.008],[-.871,.009],[-.832,.009],
    [-.828,.008],[-.825,.003]].map(([z,r],i)=>{
      const h=i===0||i===5?-.002:i===1||i===4?.003:.005
      return [at(z,.602-r,-.003),at(z,.602-.77*r,h),at(z,.602+.43*r,h-.0023),
        at(z,.602+.758*r,h+.001),at(z,.602+r,-.003)]
    })
  press(b,iron,recess,1,0,1)
  press(b,duct,recess,1,1,2)
  press(b,flint,recess,1,2,3)
  press(b,b.ink,recess,1,3,4)
}

export function closures(b:Car,q:number,seat:Seat){
  mirror(b,q)
  if(!b.mid)return
  handle(b,q,seat)
  gill(b,q,seat)
  if(q<0)inlet(b,seat)
}
