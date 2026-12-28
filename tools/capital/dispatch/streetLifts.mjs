// Companion to streetentries.mjs. Test the as-built apartment letters,
// glass and raised exit symbol against the geometry seen from the kerb.
import {Works,library} from '../terrace/load.mjs'
const {entrance,transfer}=await library('transfers/index.ts')
const {housing}=await library('../urban/estates/front.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const {label}=await library('../port/legends.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'012'
const flags=new Set()
let rays=0,windows=0,boards=0
const fmt=p=>p.map(v=>+v.toFixed(4)).join(',')
const at=(a,i)=>a.slice(3*i,3*i+3)
function trace(tag,g,eyes,targets){
  if(!targets.length){flags.add(tag+' missing artwork');return}
  const min=Math.min(...targets.map(p=>p[2]))
  const obstacles=[]
  for(let j=0;j<g.idx.length;j+=3){
    const [a,b,c]=g.idx.slice(j,j+3).map(i=>at(g.pos,i))
    if(Math.max(a[2],b[2],c[2])<=min+.000001)continue
    obstacles.push([a,sub(b,a),sub(c,a)])
  }
  for(const eye of eyes)for(const p of targets){
    const d=sub(p,eye)
    rays++
    for(const [a,u,v] of obstacles){
      const n=cross(d,v),det=dot(u,n)
      if(Math.abs(det)<1e-10)continue
      const f=sub(eye,a),s=dot(f,n)/det
      if(s<0||s>1)continue
      const m=cross(f,u),t=dot(d,m)/det
      if(t<0||t+s>1)continue
      const k=dot(v,m)/det
      if(k<.00001||k>.99999)continue
      flags.add(tag+' from '+fmt(eye)+' blocked by '+fmt(a));break
    }
  }
}
function charts(tag,g,band,z,centres){
  const pairs=centres.map(()=>[0,0])
  for(let j=0;j<g.pos.length/3;j++){
    if(g.finish[2*j+1]!==71||Math.floor(g.uv[2*j+1])!==band)continue
    const [x,y,v]=at(g.pos,j)
    const u=(-Math.fround(g.uv[2*j])-7)/.3
    const h=(Math.fround(g.uv[2*j+1])-band-.5)/.545
    const i=centres.findIndex(c=>Math.abs(x-u-c)<.00001)
    if(i<0||Math.abs(y-1.591-h)>.00001||Math.abs(v-z)>.00001||g.norm[3*j+2]<.9999||
       Math.abs(Math.abs(h)-.569)>.00001||Math.abs(Math.abs(Math.abs(u)-.572)-.432)>.00001){
      flags.add(tag+' cabin chart '+fmt([x,y,v]));continue
    }
    pairs[i][+(u>0)]++
  }
  for(const pair of pairs){
    if(pair.some(n=>n!==4))flags.add(tag+' glass '+pair)
    windows+=pair[0]/4+pair[1]/4
  }
}
for(const theme of themes)for(const ch of levels){
  const d=+ch,band=theme==='alpine'?16:theme==='ice'?17:18
  for(const k of [0,1,2]){
    const tag=[theme,d,k].join('/'),w=new Works(),g=w.g
    entrance(w,theme,d,k)
    charts(tag,g,band,-.8735,[0])
    const panes=[]
    for(const x of [-.906,-.539,-.243,.243,.539,.906])for(const y of [1.112,1.555,2.076])
      panes.push([x,y,-.8735])
    trace(tag+'/car',g,[[0,1.62,2.8],[.59,1.78,6.02],[-.59,1.73,6.02]],panes)
    if(theme!=='alpine'||!k||!d)continue
    const q=[]
    for(let i=0;i<g.pos.length/3;i++)if(g.finish[2*i+1]===80+label.wayOut)q.push(at(g.pos,i))
    if(q.length!==4){flags.add(tag+' exit vertices '+q.length);continue}
    const [a,b,,c]=q
    const targets=[]
    for(let i=1;i<14;i++)for(let j=1;j<6;j++)
      targets.push(a.map((v,h)=>v+(b[h]-v)*i/14+(c[h]-v)*j/6))
    // ±8 m lateral, standing at the road and the outer kerb. Include
    // the rightward approach where the leader formerly cut the text.
    trace(tag+'/exit',g,[-8,-4,0,4,8].flatMap(x=>[[x,1.53,8.1],[x,1.83,11.87]]),targets)
    boards++
  }
  const station=new Works()
  transfer(station,theme,d,4)
  charts(theme+'/'+d+'/regional',station.g,band,-9.0915,[-1.793,1.793])
  if((theme!=='alpine'&&theme!=='ice')||!d)continue
  for(const family of [16,17,18,19,20,21,22,23,124,125,126,127,128,129,130,131,132,133,134,135]){
    const index=estateIndex(family),house=clients[index]
    const polar=theme==='ice'
    if(!(polar?['porch','split']:['porch','bar']).includes(house.plan))continue
    const seat=polar?(house.plan==='split'?2.605:2.397):2.332
    const w=new Works(),g=w.g,z=house.size[1]-2.85
    housing(buildingWorks(w,theme),theme,index,d)
    const letters=[]
    for(let i=0;i<g.idx.length;i+=3){
      const j=g.idx[i]
      if(g.finish[2*j+1]!==70||g.norm[3*j+2]<.99999)continue
      const p=g.idx.slice(i,i+3).map(k=>at(g.pos,k))
      if(!p.every(v=>Math.abs(v[2]-z-seat)<.00001&&v[1]>2.884&&(!polar||Math.abs(v[0])<2.83)))continue
      letters.push(p[0].map((v,c)=>(v+p[1][c]+p[2][c])/3))
      // On the polar equipment side, also check the outer cap edge
      // of each letter. This catches a shallow occlusion at one serif.
      if(polar){
        const end=p.reduce((a,b)=>a[0]*house.direction>b[0]*house.direction?a:b)
        letters.push(end)
      }
    }
    const tag=theme+'/'+house.name+'/'+d
    trace(tag,g,[-9,-5,0,5,9].flatMap(x=>[[x,1.62,z+8.02],[x,2.09,z+11.39]]),letters)
    console.log(tag,'front glyphs',letters.length)
    boards++
  }
}
console.log({windows,boards,rays,flags:flags.size})
for(const row of [...flags].slice(0,+(process.env.LIMIT??32)))console.log(row)
if(!windows||!rays||flags.size&&process.env.STRICT!=='0')process.exitCode=1
