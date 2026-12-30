import { type V, add } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, iron, seal, steel, alloy } from '../../../urban/fleet/schedule'
import { press } from '../motor/pressingDie'
import { mix, black } from '../motor/die'
import { flint, fog, orbit } from './marqueShell'
import { nickel, signal } from './shop'
import { atZ, tangent, spring, lerp } from './gtPlan'
import type { Seat } from './gtJoint'

// Folded mirror foot, hydroformed cap and a recessed rear optic. Its
// stalk grows from the door joint below the glass, not from a pane.
function mirror(b:Car,q:number){
  const {fine,mid,t}=b
  const base:V=[q*.771,.759,.912]
  const arm:V=[q*.912,.849,.858]
  const n=fine?17:mid?9:6
  const ring=(x:number,y:number,z:number,w:number,h:number,sweep:number)=>{
    const row:V[]=[]
    for(let i=0;i<n;i++){
      const a=i/n*Math.PI*2,c=Math.cos(a),d=Math.sin(a)
      row.push([q*(x+w*c),y+h*d*(1+.22*c)+.009*c,z+sweep*c])
    }
    row.push(row[0])
    return row
  }
  const rows=[
    ring(.894,.871,.796,.059,.033,.032),ring(.894,.871,.799,.067,.039,.032),
    ring(.894,.871,.813,.071,.044,.03),ring(.899,.87,.862,.066,.04,.021),
    ring(.895,.867,.902,.042,.026,.006),ring(.889,.861,.911,.014,.013,0),
  ]
  if(!mid)rows.splice(1,2)
  press(b,black,rows,-q,0,1)
  press(b,b.ink,rows,-q,1,Math.floor(n*.474))
  press(b,black,rows,-q,Math.floor(n*.474),n)
  t.face(rows.at(-1)!.slice(0,n),black,[0,0,1])
  const band=ring(.894,.871,.802,.051,.026,.032)
  press(b,seal,[rows[0],band],q)
  t.face(band.slice(0,n),fog,[0,0,-1])
  t.beam(black,base,arm,.027,.034,mid?.007:0)
  if(!mid)return
  const root:V=[q*.805,.779,.901]
  t.beam(iron,[q*.783,.766,.957],root,.059,.046,.009)
  t.beam(flint,mix(base,arm,.55),add(arm,[q*.007,.002,-.009]),.018,.038,.005)
  if(fine){
    const lip=rows.slice(1,5).map(v=>[v[0],v[n-1]])
    const shield=lip.map(([a,c])=>[mix(a,c,.17),add(mix(a,c,.51),[q*.003,0,0]),mix(a,c,.93)])
    press(b,signal,shield,q)
    t.pipe(iron,[q*.912,.843,.847],[q*.912,.819,.847],.013,11)
    t.pipe(orbit,[q*.912,.822,.847],[q*.912,.817,.847],.009,10)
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
  const cuts=[
    [-.942,.543],[-.873,.543],[-.834,.546],[-.818,.555],
    [-.811,.571],[-.804,.63],[-.809,.648],[-.821,.658],
    [-.844,.663],[-.938,.664],[-.956,.661],[-.968,.649],
    [-.978,.575],[-.973,.558],[-.963,.549],
  ]
  const points=b.fine?cuts:cuts.filter((_,i)=>![1,4,7,10,13].includes(i))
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
  if(b.fine){
    b.t.beam(alloy,at(-.853,.613,-.003),at(-.853,.594,.005),.006,.009)
    b.t.pipe(iron,at(-.86,.608,-.006),at(-.86,.608,.003),.005,9)
  }
}

export function closures(b:Car,q:number,seat:Seat){
  mirror(b,q)
  if(!b.mid)return
  handle(b,q,seat)
  gill(b,q,seat)
  if(q<0)inlet(b,seat)
}
