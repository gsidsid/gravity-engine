// Companion to postRoutes and sortinghall. Follow the gate from the
// ward carriageway through the installed, non-grouped obstruction survey.
// Exercise both ready and pending levels of the active building hook.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {library,root} from '../terrace/load.mjs'
const city=JSON.parse(readFileSync(process.argv[2])).capital
const {postalPlan,postalOffers,postalPoint,postWalk,postService,postTransfer,beltWalk}=await library('courtyards/postSurvey.ts')
const {mailDraw}=await library('courtyards/postDraw.ts')
const {capitalBoxes}=await library('../urban/chart.ts')
const source=readFileSync(new URL('urban/capital.ts',root),'utf8')
assert.match(source,/mailDraw\(streets,\s*city,\s*theme,\s*templates\)/)
assert.match(source,/post\(i,\s*stakes,\s*distance,\s*level,\s*glazing\)/)
const total=city.houses.length+(city.frontage?.length??0)
const market=new Uint16Array(total)
const offers=postalOffers(city),active=postalPlan(city)
for(const q of offers)market[q.i]=86*4+3
const issued=[],stakes=new Float32Array(16*total)
let pending=false
const streets={
  part(key){return key},
  request(model){return !pending||model.endsWith('/1')},
  house(model,data,at){assert.equal(stakes,data);issued.push([model,at/16])},
}
const glass=[]
const film={set(...args){glass.push(args)}}
const theme=['alpine','badlands','ice'][city.gate[6]]
const serve=mailDraw(streets,city,theme,market)
let walks=0,probes=0,traffic=0,terrain=0,listed=0
for(const ready of [true,false]){
  pending=!ready
  for(const lod of [1,2]){
    issued.length=0
    glass.length=0
    for(const a of offers)serve(a.i,stakes,67,lod,film)
    assert.equal(glass.length,theme==='ice'?active.size*32:0)
    assert.deepEqual(issued.map(([key,id])=>id).sort((a,b)=>a-b),[...active.keys()].sort((a,b)=>a-b))
    for(const [name] of issued)assert(name.endsWith('/'+(ready?lod:1)))
    listed+=issued.length
  }
}
for(const [i,q] of active){
  const frame={x:q.x,z:q.z,radius:114}
  const hits=[]
  for(const {box} of capitalBoxes(city,false,frame)){
    const [x,z,u,v,y,h,c,s]=box
    if(y>q.y+6||y+h<q.y-.05||Math.hypot(q.x-x,q.z-z)>u+v+89)continue
    hits.push(box)
  }
  function at(p,dx=.381,dz=.381,h=2.184){
    const [x,y,z]=postalPoint(q,p)
    let floor=-Infinity
    for(const box of hits){
      const [a,b,u,v,t,l,c,s]=box
      const m=Math.abs((x-a)*c-(z-b)*s),n=Math.abs((x-a)*s+(z-b)*c)
      const co=Math.abs(q.c*c+q.s*s),si=Math.abs(q.c*s-q.s*c)
      if(m>u+co*dx+si*dz||n>v+co*dz+si*dx)continue
      if(t+l>y+.146&&t<y+h)
        assert.fail('obstructed '+JSON.stringify({i,p,box}))
      if(m<u&&n<v&&t+l<y+.147)floor=Math.max(floor,t+l)
    }
    if(Math.abs(y-floor)>.133)assert.fail('missing support '+JSON.stringify({i,p,floor,y}))
    terrain+=Math.abs(floor-q.y)<.001
    probes++
  }
  const start=46+q.edge-(q.cross?5.22:6.07)
  for(const path of [[[11,0,start],...postWalk,q.balance],postTransfer,beltWalk,[...postService,q.service]]){
    for(let j=1;j<path.length;j++){
      const p=path[j-1],v=path[j].map((x,k)=>x-p[k])
      const total=Math.ceil(Math.hypot(...v)/.19)
      for(let k=0;k<=total;k++)at(p.map((x,j)=>x+v[j]*k/total))
    }
    walks++
  }
  // A full wheelchair inside the surveyed doors all the way to the
  // room, including the protected double entrance and the public turn.
  for(let z=42.08;z<=46;z+=.085)
    at([11,z>=44.297?.119*(46-z)/1.703:.119,z],.862,.124,2.272)
  for(let z=40.71;z<=start;z+=.29){
    at([35,.044,z],1.276,2.384,2.691)
    traffic++
  }
}
console.log({theme,branches:active.size,panes:glass.length,negative:offers.length-active.size,walks,traffic,terrain,probes,listed})
assert(active.size>=6&&listed===4*active.size&&walks===4*active.size)
