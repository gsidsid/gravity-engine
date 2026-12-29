import { type V, type Coating, add } from '../../../vessel/geometry'
import { type Car, iron, seal, steel, alloy } from '../../../urban/fleet/schedule'
import { press } from '../motor/pressingDie'
import { mix, black } from '../motor/die'
import { flint, fog, orbit } from './marqueShell'
import { nickel, signal } from './shop'
import { atZ, ease, footing, lerp, rolled, tangent } from './gtPlan'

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

const line=(b:Car,q:number,path:V[][],hand:number,m:Coating=seal)=>{
  const rows=path.map(([a,c])=>[add(a,[-q*.014,-.005,0]),a,c,add(c,[-q*.014,-.005,0])])
  press(b,m,rows,hand)
}

// A single long opening with a low sweep into each jamb. Both die
// lines leave the shoulder on the actual joint between glass panels.
function door(b:Car,q:number){
  const width=b.fine?.0049:.0064
  for(const s of [-1,1]){
    const top=s>0?1.144:-.527
    const center=s>0?.885:-.649
    const join=s>0?.771:-.523
    const path:V[][]=[]
    const n=b.fine?8:4
    for(let j=n;j>=0;j--){
      const u=j/n
      const z=lerp(center,top,.47*u+.53*u*u)
      path.push([0,1].map(k=>{
        const p=rolled(atZ(z+(k-.5)*width),q,u)
        return add(p,[q*.0028,.003,0])
      }))
    }
    const m=b.fine?14:7
    for(let i=1;i<=m;i++){
      const u=i/m
      const v=1-(1-u)**1.4
      const z=center+(join-center)*u**5+s*.015*Math.sin(v*Math.PI)
      path.push([0,1].map(k=>{
        const p=atZ(z+(k-.5)*width)
        const h=lerp(tangent(p),.218,v)+(k-.5)*s*width*u**4
        return add(footing(p,h,q),[q*.0032,.0009,0])
      }))
    }
    line(b,q,path,-q)
  }
  const m=b.fine?14:7
  const path:V[][]=[]
  for(let i=0;i<=m;i++){
    const u=i/m,z=lerp(-.523,.771,u)
    const p=atZ(z)
    path.push([0,1].map(k=>add(footing(p,.218+(k-.5)*width-.008*Math.sin(Math.PI*u),q),[q*.0031,0,0])))
  }
  line(b,q,path,-q)
}

// No bolt-on grab bar: the dark strip is a shadow return around a
// low pull which sits just out of the metal when unlocked.
function handle(b:Car,q:number){
  const fit=(z:number,y:number,d:number)=>add(footing(atZ(z),y,q),[q*d,0,0])
  const cuts=[[-.519,.01],[-.508,.025],[-.483,.029],[-.338,.021],[-.292,.013],[-.286,.006]]
  const rows=cuts.map(([z,r])=>{
    const h=.694-(z+.526)*.044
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

// A slim air extractor just aft of the front wheel. A polished leading
// edge catches light, then rolls away before it reaches the moving door.
function gill(b:Car,q:number){
  const n=b.fine?12:6
  const rows:V[][]=[]
  for(let i=0;i<=n;i++){
    const u=i/n,w=ease(u*7)*ease((1-u)*6)
    const z=.981+.027*u-.021*Math.sin(u*Math.PI)
    const h=.332+u*.244
    const at=(r:number,d:number)=>add(footing(atZ(z+r*(.009+w*.039)),h,q),[q*d,0,0])
    rows.push([at(-1,-.009),at(-.93,.006),at(.379,.006),at(.451,.012),
      at(.622,.014),at(1,-.005)])
  }
  press(b,black,rows,q,0,2)
  press(b,flint,rows,q,2,3)
  press(b,steel,rows,q,3,4)
  press(b,b.ink,rows,q,4,5)
  if(b.fine)for(let i=2;i<n-1;i+=2){
    const [a,c,d]=rows[i]
    b.t.beam(iron,mix(a,c,.57),add(d,[q*.002,.009,0]),.0035,.006)
  }
}

// A shallow fast-charge socket cover sits on the least curved area
// ahead of the rear tyre. The squared hinge turns into two short rolled
// corners and a small finger notch, all on the local side pressing.
function inlet(b:Car){
  const cuts=[
    [-.942,.543],[-.873,.543],[-.834,.546],[-.818,.555],
    [-.811,.571],[-.804,.63],[-.809,.648],[-.821,.658],
    [-.844,.663],[-.938,.664],[-.956,.661],[-.968,.649],
    [-.978,.575],[-.973,.558],[-.963,.549],
  ]
  const points=b.fine?cuts:cuts.filter((_,i)=>![1,4,7,10,13].includes(i))
  const shape=points.map(([z,y])=>{
    const p=(t:number,h:number)=>add(footing(atZ(lerp(-.887,z,t)),lerp(.602,y,t),-1),[-h,0,0])
    return [p(1,-.006),p(.991,.0046),p(.917,.0052),p(.875,.003),p(.868,-.005)]
  })
  shape.push(shape[0])
  press(b,seal,shape,1,0,3)
  press(b,b.ink,shape,1,3,4)
  if(b.fine){
    const at=(z:number,y:number,d:number)=>add(footing(atZ(z),y,-1),[-d,0,0])
    b.t.beam(alloy,at(-.853,.613,-.003),at(-.853,.594,.005),.006,.009)
    b.t.pipe(iron,at(-.86,.608,-.006),at(-.86,.608,.003),.005,9)
  }
}

export function closures(b:Car,q:number){
  mirror(b,q)
  if(!b.mid)return
  door(b,q)
  handle(b,q)
  gill(b,q)
  if(q<0)inlet(b)
}
