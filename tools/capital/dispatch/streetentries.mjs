// Hosted Node 24. Check signs and thresholds against the physical
// entrances. Every test draws the same scheduled Works as the web app.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {entrance}=await library('transfers/index.ts')
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const at=(a,i)=>a.slice(3*i,3*i+3)
const xyz=p=>p.map(k=>+k.toFixed(4)).join(',')
const ref=p=>p.method+'('+xyz(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'012'
let count=0,bad=0

function clips(path,box){
  for(const [i,[min,max]] of box.entries())for(const sign of [1,-1]){
    const out=[],edge=sign===1?min:max
    for(let r=0;r<path.length;r++){
      const p=path[r],q=path[(r+1)%path.length],x=sign*(p[i]-edge),y=sign*(q[i]-edge)
      if(x>=0)out.push(p)
      if((x>=0)!==(y>=0))out.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)))
    }
    if(!out.length)return false
    path=out
  }
  return !!path.length
}
function inspect(id,draw,bounds,walk,signature,categories){
  const w=new Works(),finish=capture(w)
  draw(w)
  const parts=finish(),{pos,norm,idx}=w.g
  const {uv,finish:stock}=w.g.content()
  const issues=new Set()
  if(!idx.length||![pos,norm,uv,stock].every(l=>l.every(Number.isFinite)))issues.add('buffer')
  if(stock.some((x,i)=>i%2&&x===75))issues.add('transparent insert')
  const peak=[-1e6,-1e6,-1e6],low=peak.map(x=>-x)
  for(const part of parts)for(let i=0;i<3;i++){
    peak[i]=Math.max(peak[i],part.high[i]);low[i]=Math.min(low[i],part.low[i])
    if(part.high[i]>bounds[i][1]+.0001||part.low[i]<bounds[i][0]-.0001)
      issues.add('bounds '+ref(part)+' '+xyz(part.low)+' '+xyz(part.high))
  }
  if(Math.abs(low[1])>.012)issues.add('floor '+low[1])
  const silhouette=new Int16Array(24)
  let j=0
  for(let i=0;i<idx.length;i+=3){
    while(j+1<parts.length&&idx[i]>=parts[j].end)j++
    const ids=idx.slice(i,i+3),[a,b,c]=ids.map(k=>at(pos,k))
    const n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
    if(!(area>1e-10)||ids.some(k=>dot(at(norm,k),n)>-area*.68))
      issues.add('wind '+ref(parts[j]))
    if(clips([a,b,c],walk))issues.add('blocked '+ref(parts[j]))
    const zone=bounds[0]
    const first=24*(Math.min(a[0],b[0],c[0])-zone[0])/(zone[1]-zone[0])
    const last=24*(Math.max(a[0],b[0],c[0])-zone[0])/(zone[1]-zone[0])
    for(let x=Math.ceil(first-.5);x<=last-.5;x++) {
      if(x<0||x>=24)continue
      const k=(x+.5)/24*(zone[1]-zone[0])+zone[0]
      for(const [p,q]of [[a,b],[b,c],[c,a]]){
        if((p[0]>k)===(q[0]>k))continue
        const t=(k-p[0])/(q[0]-p[0])
        const value=signature(p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t)
        silhouette[x]=Math.max(silhouette[x],Math.round(value*20))
      }
    }
  }
  const key=silhouette.join(' ')
  if(categories.has(key))issues.add('same profile '+categories.get(key))
  categories.set(key,id)
  for(const s of skins(w.g,parts))issues.add('overlap '+s)
  for(const a of islands(w.g,parts))issues.add('loose '+a.length+' '+a.slice(0,4).map(ref).join(' '))
  console.log(id,idx.length/3,'tri',xyz(low),xyz(peak),'issues',issues.size)
  for(const item of [...issues].slice(0,+(process.env.LIMIT??48)))console.log(id,item)
  count++; if(issues.size)bad++
}

if(process.env.LIFTS!=='0')for(const ch of levels){
  const detail=+ch,categories=new Map()
  for(const theme of themes)for(const pattern of [0,1,2])
    inspect([theme,'lift',pattern,detail].join('/'),
      w=>entrance(w,theme,detail,pattern),[[-4.5,4.5],[0,4.8],[-1.65,1.65]],
      [[-1.09,1.09],[.14,2.3],[-.72,1.65]],y=>y,categories)
}
if(process.env.HOMES!=='0'){
  const {housing}=await library('../urban/estates/front.ts')
  const {buildingWorks}=await library('fabric/surfaces.ts')
  const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
  const homes=process.env.HOMES==='all'?[16,17,18,19,20,21,22,23,124,125,126,127,128,129,130,131,132,133,134,135]:
    process.env.HOMES?.split(',').map(Number)??[135,22,130]
  for(const ch of levels) {
    const detail=+ch,categories=new Map()
    for(const theme of themes)for(const id of homes){
      const index=estateIndex(id),lease=clients[index]
      if(!lease||lease.use!==0)throw Error('invalid home '+id)
      const [u,v]=lease.size,z=v-2.85
      const compare=detail&&[135,22,130].includes(id)&&process.env.HOMES!=='all'
      inspect([theme,'home',id,detail].join('/'),w=>housing(buildingWorks(w,theme),theme,index,detail),
        [[.6-u,u-.6],[0,6],[z-2.4,v]], [[-1.14,1.14],[.124,2.39],[z+(detail?-1.68:.03),v]],
        (y,q)=>q-z,compare?categories:new Map())
    }
  }
}
console.log('street entries',count,'flagged',bad)
if(bad&&process.env.STRICT!=='0')process.exitCode=1
