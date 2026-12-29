// Verify the same make on the machine, the overhead plate and the
// service finder. Place test cameras using production lot transforms.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library,Works} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {building,address}=await library('../urban/chart.ts')
const {servicesAt}=await library('access/directory.ts')
const {portService}=await library('access/port.ts')
const {chargePost}=await library('garages/charger.ts')
const {garagePlot}=await library('garages/plan.ts')
const {fastCharge,salesMark}=await library('mobility/marques/registry.ts')
const {impression}=await library('merchants/lettering.ts')
const owners=['ROTHE','SEN','HARROW']
for(const f of process.argv.slice(2)){
  const seed=JSON.parse(readFileSync(f)).capital,c=streetPlan(seed)
  const theme=['alpine','badlands','ice'][c.gate[6]]
  const prefix={alpine:'range',ice:'frost',badlands:'copper'}[theme]
  const totals=[0,0,0],poses=[],spots=[]
  for(const ward of c.wards){
    const p=garagePlot(c,ward)
    if(!p)continue
    const {i,ev,family}=p
    const owner=owners[family-99]
    const [x,z,u,v,h,,a,b]=building(ward,address(c,i))
    const item=servicesAt(c,ward,theme).find(q=>q.kind==='ev')
    assert.equal(item.name,owner)
    assert.equal(fastCharge(theme,family),owner)
    const world=([U,Y,V])=>[x+U*a+V*b,h+Y,z-U*b+V*a]
    for(const [name,r] of [['bay',ev.bay],['charger',ev.charger]])
      assert(Math.hypot(...world(r).map((x,i)=>x-item.vehicle[name][i]))<.003)
    const distance=Math.hypot(x-c.gate[0],z-c.gate[1])
    totals[family-99]++
    spots.push({owner,x,z,i,world,ev,u,v,h,distance,edge:p.edge})
  }
  const p=portService(c,theme)
  assert.equal(p.name,fastCharge(theme))
  assert(totals.every(n=>n>3))
  console.log(f,theme,'EVs',totals,'A1',p.name)
  if(!f.endsWith('live.json'))continue
  const style=[new Set(),new Set(),new Set()]
  for(const owner of owners){
    const shops=spots.filter(s=>s.owner===owner&&s.edge>=13).sort((a,b)=>a.distance-b.distance)
    const {ev,v,world}=shops[0]
    const {seal,width}=impression(salesMark(theme,owner),3.2,.54)
    assert(seal>.25&&width>=.96)
    for(let level=0;level<3;level++){
      const g=new Works()
      chargePost(g,theme,level,0,0,0,owner)
      // A high-level profile across the pod, stem, and fairlead.
      const {pos}=g.g,shape=[]
      for(let h=.1;h<3.25;h+=.15){
        let l=1,r=-1
        for(let i=0;i<pos.length;i+=3){
          if(Math.abs(pos[i+1]-h)>.125||pos[i+2]<-.41||Math.abs(pos[i])>.53)continue
          l=Math.min(l,pos[i]);r=Math.max(r,pos[i])
        }
        shape.push([Math.round(l*20),Math.round(r*20)])
      }
      style[level].add(JSON.stringify(shape))
      console.log(owner,level,'tri',g.g.idx.length/3,'section',shape.map(v=>v.join('/')).join(' '))
    }
    const rounded=p=>p.map(x=>+x.toFixed(4))
    const camera=(name,from,at,fov)=>poses.push({name:prefix+'-station-'+owner.toLowerCase()+'-'+name,metric:true,
        from:rounded(world(from)),at:rounded(world(at)),fov,wait:165})
    const [x,y,z]=ev.charger
    camera('station',[-9.571,1.603,v+6.94],[-6.436,2.298,v-.724],.877)
    camera('socket',[-5.663,1.533,v-.459],[x-.064,y+1.296,z+.037],.862)
    camera('console',ev.interaction.map((x,k)=>k===1?x+1.434:x),[x+.034,1.383,z+.25],.877)
    camera('spool',[-7.511,1.488,v-4.519],[x-.183,2.14,z-.912],.933)
  }
  for(const s of style)assert.equal(s.size,3)
  writeFileSync('chargers.json',JSON.stringify(poses))
  writeFileSync('outlets.json',JSON.stringify(spots.map(({owner,i,x,z,h})=>[owner,i,x,h,z])))
}
