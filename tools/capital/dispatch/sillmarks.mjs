// Hosted Node 24. Supply seatplan/live.json seatplan/alternate.json.
// Analyse the real inlay geometry. No renderer, browser or simulation.
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
const load=name=>library('../urban/pavement/'+name+'.ts')
const {palette,across,way,stop}=await load('surface')
const {intersection,carriage,pocket}=await load('sections')
const {avenues}=await load('avenue')
const {paving}=await load('courts')
const {pivot,lane,wheel,leadIn}=await library('kerbs/approachWear.ts')
const {shoes}=await library('kerbs/median.ts')
const {spec,axles,rolling,family}=await library('../urban/fleet/schedule.ts')
const {streetPlan}=await library('projectors/plan.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const failures=new Set()
function fail(name,item){
  if(!failures.has(name)&&failures.size<30)console.log('FAIL',name,JSON.stringify(item))
  failures.add(name)
}
const keys=['alpine','badlands','ice']
const hands=[-1,1],eps=1e-7
const sig=p=>p.map(x=>+x.toFixed(6)).join(',')
const site=readFileSync(new URL('urban/carriageways/plan.ts',root),'utf8')
if(!site.includes('mid - '+pivot)||!site.includes('lane = '+lane))fail('halt or lane changed')
const input=readFileSync(new URL('urban/terraces.ts',root),'utf8')
const rules=input.slice(input.indexOf('const spot='),input.indexOf('export function parapet')).replaceAll('export ','')
const sills=Function(stripTypeScriptTypes(rules)+';return sills')()
let probes=0,draws=0,cars=0,plans=0

// Projected coverage retains the exact deck datum. Of all elevated pieces
// only the original kerb arc and four measured stud pockets are admitted.
function draw(id,theme,make,area,close=false){
  draws++
  const w=new Works(),g=w.g,done=capture(w)
  make(w)
  const parts=done(),{pos,norm,idx,tint,finish}=g
  if(!idx.length||![pos,norm,idx,tint,finish,g.uv].every(x=>x.every(Number.isFinite)))fail(id+' buffers')
  const point=i=>pos.slice(i*3,i*3+3)
  const triangles=[],windows=[],seen=new Set(),rims=new Set()
  let total=0,crest=0
  for(let i=0;i<pos.length/3;i++){
    const [x,y,z]=point(i),a=Math.abs(x),b=Math.abs(z)
    if(y===0)continue
    if(y<0)fail(id+' below datum',[x,y,z])
    if(a>across+.035&&b>=way-eps&&b<=way+.155+eps&&y<=.112+eps)continue
    const shoe=shoes.find(q=>Math.abs(q-a)<=.247+eps)
    if(!close||!shoe||b>.144+eps||y>.052+eps||finish[2*i+1]===70)fail(id+' raised hardware',[x,y,z])
    crest=Math.max(crest,y)
    rims.add(shoe*Math.sign(x))
    if([64,69].includes(finish[2*i+1]))windows.push(i)
  }
  for(let i=0;i<idx.length;i+=3){
    const ids=idx.slice(i,i+3),v=ids.map(point),[a,b,c]=v
    const projection=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
    if(projection<=1e-12||ids.some(j=>norm[j*3+1]<=0))fail(id+' winding',v)
    total+=projection*.5
    const signature=v.map(sig).sort().join('/')
    if(seen.has(signature))fail(id+' repetition',signature)
    seen.add(signature)
    if(v.every(p=>Math.abs(p[2])>way+.003))continue
    const j=ids[0]
    triangles.push({v,m:finish[j*2+1],r:finish[j*2],tone:tint.slice(4*j,4*j+3).reduce((a,b)=>a+b,0)})
  }
  if(Math.abs(area-total)>.00001)fail(id+' area',{area,total})
  const overlap=skins(g,parts)
  if(overlap.length)fail(id+' overlap',overlap.slice(0,8))
  if(close){
    const expected=theme==='ice'?.032:theme==='badlands'?.05:.042
    if(rims.size!==4||Math.abs(crest-expected)>eps)fail(id+' height',{crest,rims:[...rims]})
    // Two passive eyes in each direction. Topmost points on the
    // centre fin and rails must be above the visible facets.
    for(const centre of rims)for(const s of hands)for(const k of hands){
      if(!windows.some(i=>Math.abs(pos[3*i]-centre)<.19&&norm[3*i]*s>.44&&
        pos[3*i+2]*k>.01&&pos[3*i+1]<crest))fail(id+' passive window',{centre,s,k})
    }
    for(const [model,[length,width]] of spec.entries())for(const side of hands){
      const edge=lane-width*.5
      if(edge<=.144||pivot-length/2<=12.285)fail(id+' car envelope',model)
      for(const axle of axles[model])for(const hand of hands){
        const z=side*(lane+hand*rolling[family[model]][1])
        const p=pick((pivot-axle)*side,-z,false)
        if(!p||p.m!==76||p.r>=.71)fail(id+' axle off wear patch',[model,side,axle,z,p])
        cars++
      }
    }
  }
  // Barycentric material at an arbitrary metric offset. Check both
  // traffic hands independently, including the critical side of a stop.
  function pick(x,z,report=true){
    probes++
    for(const t of triangles){
      if(t.v.every((a,i)=>{
        const b=t.v[(i+1)%3]
        return (b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0])>=-1e-10
      }))return t
    }
    if(report)fail(id+' uncovered',[x,z])
  }
  console.log(id,{tri:idx.length/3,crest,windows:windows.length,area:+total.toFixed(4),overlap:overlap.length})
  return pick
}

function marks(id,sample,theme,long,near){
  for(const s of hands){
    const get=(x,z)=>sample(x*s,z*s)
    for(const z of [-5.222,-3.197,-1.501,-.316]){
      if(get(12.09,z)?.m!==77||get(12.09,-z)?.m===77)fail(id+' stop side',z)
      for(const x of [11.874,12.304])if(get(x,z)?.m===77)fail(id+' stop width',[x,z])
    }
    if(get(12.04,-3.209)?.tone>=get(12.04,-4.107)?.tone)fail(id+' unabraded stop')
    for(let i=-5;i<=5;i++){
      const x=1.16,z=i*.94+(theme==='ice'?.267*(1-(x-.238)/(across-.238)):0)
      if(get(x,z)?.m!==77||get(x,z+.316)?.m===77)fail(id+' zebra',[s,x,z])
    }
    if(near)for(const side of hands){
      for(const x of [.92,3.18,4.103,5.127]){
        const mid=get(x,side*lane)
        if(mid?.m===76&&mid.r<.71)fail(id+' polished centre',[s,x,side])
        for(const k of hands){
          const q=get(x,side*lane+k*wheel)
          if(!q||q.m===76&&q.r>=.71)fail(id+' missing polish',[x,side,k,q])
        }
      }
    }
    if(!long)continue
    if(get(22.357,-lane)?.m!==77||get(22.357,lane)?.m===77)fail(id+' stencil side')
    for(const sign of hands){
      if(get(15.163,.457*sign)?.m!==77||get(22.201,.133*sign)?.m!==77||
        get(22.201,0)?.m===77||get(22.201,.335*sign)?.m===77)fail(id+' taper',[s,sign])
    }
  }
}
for(const theme of themes){
  const p=palette(theme)
  for(const long of [false,true]){
    const id=theme+'/far/'+long
    const far=draw(id,theme,g=>intersection(g,p,long),4*(long?leadIn:stop)*way)
    marks(id,far,theme,long,false)
  }
  const laneSurface=draw(theme+'/span',theme,g=>carriage(g,p),200*way)
  for(const s of hands)if(laneSurface(5,s*.133)?.m!==77||laneSurface(5,0)?.m===77)
    fail(theme+' road separator',s)
  const rows=[[128,93,0x12,[]],[158,106,0x51,[{x:39.5,z:32.3,u:21,v:23}]],[94,84,0x08,[{x:21,z:26,u:13,v:19.79}]]]
  for(const [u,v,mask,lots] of rows){
    const id=theme+'/paving/'+mask
    const near=draw(id,theme,g=>paving(g,theme,u,v,mask,false,2,lots,11),4*u*v-2*(u/28)*(v/17),true)
    marks(id,near,theme,true,true)
    for(const s of hands){
      const link=(mask>>(s<0?2:0))&3
      const end=u-pocket(link)
      if(link!==2&&near(s*(end-4.992),s*(lane+.42))?.m!==77)fail(id+' missing queue arrow',s)
    }
  }
}
function inspect(city,theme,path){
  const masks=sills(city)
  let active=0,short=0,closures=0,smallest=Infinity
  let visits=[]
  const draw=avenues({part:k=>k,stand:(...args)=>visits.push(args)},theme,city)
  for(const [i,w] of city.wards.entries()){
    const [x,z,u,,,,c,s,,,use]=w
    if(use<4||use>7)continue
    visits=[]
    draw(i,masks[i],1200)
    const head=visits.some(([k])=>k==='avenue crossing')?leadIn:stop
    const road=visits.filter(([k])=>k==='avenue causeway')
    if(head===stop)short++
    if(road.length!==2)fail(path+' approaches',i)
    for(const [k,a,,b,d,f,width] of road){
      const side=c*d+s*f>0?1:-1
      const at=side*((a-x)*c-(b-z)*s)
      const link=(masks[i]>>(side>0?0:2))&3
      if(link!==2)closures++
      if(Math.abs(at-head)>eps||width<=0||Math.abs(at+width*100+pocket(link)-u)>eps)
        fail(path+' broken join',[i,k,side,at,head,width,u,link])
      smallest=Math.min(smallest,width*100)
    }
    active++
  }
  if(!active)fail(path+' empty city',theme)
  console.log(theme,path,{active,short,closures,smallest})
}
for(const path of process.argv.slice(2).filter(p=>p.endsWith('.json'))){
  const data=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(data.capital??data)
  const theme=keys[city.gate[6]]
  if(!themes.includes(theme))continue
  inspect(city,theme,path)
  plans++
}
console.log({draws,plans,probes,cars,issues:[...failures]})
if(failures.size&&process.env.STRICT!=='0')process.exitCode=1
