// Run against the real live.json. No renderer imports.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const city=JSON.parse(readFileSync(process.argv[2])).capital
const {postalOffers,postalPlan,postalPoint,postalBoxes,postWalk,postTransfer,postService}=await library('courtyards/postSurvey.ts')
const {address,building}=await library('../urban/chart.ts')
const {streetPlan,retired}=await library('projectors/plan.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {commissionsForStreet}=await library('../urban/commons/commission.ts')
const p=postalPlan(city),choices=postalOffers(city)
const offerings=city.wards.length
const book=new Set(),project=plazaPlan(city),pick=commissionsForStreet()
for(const w of city.wards)for(let i=w[8];i<w[8]+w[9];i++){
  if(retired(project.at.get(w),i))continue
  const a=address(city,i),e=pick(w,a)
  if(e===3&&a[5]===86)book.add(i)
}
console.log('branches',{wards:offerings,registries:book.size,candidates:choices.length,
  preferred:choices.filter(a=>a.preferred).length,cross:choices.filter(a=>a.cross).length,count:p.size})
assert.deepEqual([...p.keys()],[...postalPlan(streetPlan(city)).keys()])
let spacing=Infinity,boxes=0,hits=0,gardens=0
function probe(branch,[u,h,v],obs,r=.36,head=2.284){
  const [x,y,z]=postalPoint(branch,[u,h,v])
  for(const [a,b,w,d,l,m,c,s] of obs){
    if(y+.114>=l+m||y+head<=l)continue
    const dx=(x-a)*c-(z-b)*s,dz=(x-a)*s+(z-b)*c
    if(Math.abs(dx)<w+r&&Math.abs(dz)<d+r)
      throw Error(JSON.stringify({i:branch.i,u,h,v,box:[a,b,w,d,l,m,c,s],dx,dz}))
  }
  hits++
}
const round=q=>q.map(x=>+x.toFixed(3))
const views=[]
for(const [i,a] of p){
  assert(book.has(i))
  const w=city.wards[a.ward]
  const lot=building(w,address(city,i))
  assert.deepEqual([lot[0],lot[1],lot[4],lot[6],lot[7]],[a.x,a.z,a.y,a.c,a.s])
  const closest=Math.min(...[...p.values()].filter(q=>q!==a).map(q=>Math.hypot(q.x-a.x,q.z-a.z)))
  spacing=Math.min(spacing,closest)
  const bounds=[...postalBoxes(a)]
  boxes+=bounds.length
  console.log('site',i,a.ward,round([a.x,a.y,a.z,a.edge,a.transverse,closest]),a.preferred?'main':a.cross?'cross':'side')
  for(const route of [postWalk,postTransfer,postService]) {
    for(let j=1;j<route.length;j++){
      const [x,y,z]=route[j-1],[X,Y,Z]=route[j]
      const n=Math.ceil(Math.hypot(X-x,Y-y,Z-z)/.174)
      for(let k=0;k<=n;k++)probe(a,[x+(X-x)*k/n,y+(Y-y)*k/n,z+(Z-z)*k/n],bounds)
    }
  }
  // Carry a chair down the centre of the new grove. Exercise occupied
  // controls at both planter beds to detect accidental broad deletion.
  for(const [u,z0,z1] of [[22,34,22.4],[-43,33,19.7]]){
    for(let z=z0;z>=z1;z-=.217){
      probe(a,[u,.119,z],bounds,.516,2.213)
      const [x,y,w]=postalPoint(a,[u,.119,z])
      assert(bounds.some(([X,Z,h,d,Y,H,c,s])=>Math.abs(y-Y-H)<.0001&&
        Math.abs((x-X)*c-(w-Z)*s)<h&&Math.abs((x-X)*s+(w-Z)*c)<d))
      gardens++
    }
  }
  for(const [u,v] of [[14.423,26.467],[29.577,26.467],[-32.035,19.676],[-53.965,19.676],[-43,17.84]])
    assert.throws(()=>probe(a,[u,.119,v],bounds,.217),/box/)
  for(let k=0;k<=15;k++)probe(a,[35,.044,40.7+k*.353],bounds,1.35,3.04)
  if(!views.length){
    const camera=(name,eye,at,fov=.958)=>{
      const prefix=['range','copper','frost'][city.gate[6]]
      views.push({name:prefix+'-post-'+name,from:round(postalPoint(a,eye)),at:round(postalPoint(a,at)),fov,metric:true,wait:164})
    }
    camera('street',[20.95,2.38,57.8],[15,2.95,42.76],.931)
    camera('entrance',[11.46,1.83,49.46],[11,2.65,43.39],1.01)
    camera('vestibule',[11.181,1.736,45.128],[10.859,1.381,40.054],1.061)
    camera('window',[18.123,1.611,48.263],[16.284,1.489,43.616],.927)
    camera('desk',[10.51,1.844,43.124],[15.84,1.446,39.711],1.025)
    camera('locker',[13.161,1.805,42.38],[8.778,1.438,38.11],.936)
    camera('wing',[25.28,1.93,50.688],[27.303,2.337,44.721],.883)
    camera('loading',[35.83,1.87,43.83],[29.771,1.931,40.156],1.09)
    camera('plant',[22.455,1.843,38.837],[27.638,1.636,42.981],1.023)
    camera('roof',[38.612,24.564,58.911],[17.111,2.787,39.815],.921)
  }
}
console.log({spacing,boxes,hits,gardens})
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(views))
assert(p.size>=6&&p.size<=12&&spacing>309)
