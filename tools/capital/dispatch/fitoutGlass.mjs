// Node 24. Compare the same drawings using the old automatic chart
// policy and the installed one. No dependence on projected screen area.
import {Works,library} from '../terrace/load.mjs'
const {commandYard}=await library('fabric/command.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {facesOf,roomLights}=await library('../light/rooms.ts')
const {localPads,threshold}=await library('harbours/localair/locations.ts')
const {terminal}=await library('harbours/localair/terminal.ts')
const {passage}=await library('harbours/localair/passage.ts')
const {tender}=await library('harbours/localair/tender.ts')
const {pier}=await library('summits/section.ts')
const {island,transfer:platform}=await library('interline/portalRail.ts')
const {street}=await library('transfers/entrance.ts')
const {transfer}=await library('transfers/index.ts')
const {terminal:transferHall}=await library('transfers/terminal.ts')
const {commuter}=await library('transfers/campus.ts')
const {housing}=await library('../urban/estates/front.ts')
const {estateIndex}=await library('../urban/estates/ledger.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const flags=new Set()
const counts={runs:0,dedicated:0,retail:0,cabins:0,removed:0,receiverVertices:0}
const fail=(key,msg)=>flags.add(key+' '+msg)
const fmt=a=>a.map(x=>+x.toFixed(4)).join(',')
function capture(key,w){
  const g=w.g,uv=Float32Array.from(g.uv),p=Float32Array.from(g.pos),plain=uv.slice()
  const charts=[],cabins=[]
  let hardware=0
  for(let i=0;i<p.length/3;i++){
    if(g.finish[2*i+1]!==71)continue
    hardware++
    const u=uv[2*i],v=uv[2*i+1]
    if(!(Math.abs(u+7)<.451&&v>7))continue
    if(v<13){
      charts.push(i)
      plain[i*2+1]=-1
    }else if(v<19){
      cabins.push([i,u,v])
    }else fail(key,'unassigned glass UV '+fmt([u,v]))
  }
  const all=facesOf(p,uv),authored=facesOf(p,plain)
  if(charts.length%4||cabins.length%4)fail(key,'incomplete raw glass chart')
  if(all.faces.length-authored.faces.length!==charts.length/4)fail(key,'undecodable display')
  const dedicated=authored.faces.map(f=>[f.id,f.corner,f.across,f.up,f.seed])
  const lamps=authored.faces.reduce((a,f)=>a+roomLights(f,7).length,0)
  return {p,uv,hardware,cabins,dedicated,lamps,charts,hasEdges:!!all.edges,vertices:p.length/3,
    measured:w.faces.map(f=>[f.at,f.id,f.p,f.normal])}
}
function pair(key,before,after,{keep=false,panes=0,windows=0}={}){
  const a=capture(key,before),b=capture(key,after)
  if(a.p.length!==b.p.length||a.p.some((x,i)=>x!==b.p[i]))fail(key,'physical geometry changed')
  if(before.g.idx.length!==after.g.idx.length||a.hardware!==b.hardware)fail(key,'physical aperture changed')
  if(JSON.stringify(a.measured)!==JSON.stringify(b.measured))fail(key,'explicit elevation changed')
  if(JSON.stringify(a.dedicated)!==JSON.stringify(b.dedicated)||a.lamps!==b.lamps)
    fail(key,'explicit room/seed or light change')
  if(JSON.stringify(a.cabins)!==JSON.stringify(b.cabins))fail(key,'cabin changed')
  if(b.cabins.length/4!==windows)fail(key,'cabin count '+b.cabins.length/4+' expected '+windows)
  if(keep&&JSON.stringify(a.charts)!==JSON.stringify(b.charts))fail(key,'authored display changed')
  if(!keep&&b.charts.length)fail(key,'unexpected equipment displays '+b.charts.length/4)
  if(b.dedicated.length<panes)fail(key,'dedicated panes '+b.dedicated.length+' expected at least '+panes)
  const removed=new Set(keep?[]:a.charts)
  for(let j=0;j<a.uv.length;j++)if(a.uv[j]!==b.uv[j]&&!removed.has(j>>1)){
    fail(key,'unrelated chart changed at vertex '+(j>>1));break
  }
  const freed=a.hasEdges&&!b.hasEdges?b.vertices:0
  counts.runs++
  counts.dedicated+=b.dedicated.length
  counts.retail+=b.charts.length/4
  counts.removed+=removed.size/4
  counts.cabins+=b.cabins.length/4
  counts.receiverVertices+=freed
  console.log(key,'sheets',b.dedicated.length,'lamps',b.lamps,'cabins',b.cabins.length/4,'stock71 vertices',b.hardware,
    'auto',a.charts.length/4,'->',b.charts.length/4,'saved pane attribute KiB',Math.round(freed*28/1024))
  if(removed.size){
    const pts=[...removed].slice(0,4).map(i=>fmt([...a.p.slice(i*3,i*3+3)]))
    console.log(key,'first rejected hardware opening',pts.join(' / '))
  }
}
for(const theme of themes)for(const level of process.env.DETAIL??'012'){
  const lod=+level,pads=localPads(theme),tag=theme+'/'+level
  function draw(run,previous){
    const w=new Works()
    run(previous?commandYard(w,theme,lod,true):commandYard(w,theme,lod))
    return w
  }
  function inspect(name,run,opts){pair(tag+'/'+name,draw(run,true),draw(run,false),opts)}
  inspect('operations',d=>pier(d,d.hull,[-54.73,66.83,391,417.09,-30.87,14.71],4.62,1.12,{
    front:[[399,412.71,'view',14.21]],rear:[[402.8,411.38,'office',14.44]],
  }),{panes:2})
  inspect('departure terminal',d=>terminal(d,pads),{panes:6,windows:18})
  inspect('occupied stand bridge',d=>passage(d,pads[2],threshold[theme],2))
  inspect('VTOL',d=>tender(d,pads[2]))
  inspect('city rail platform',d=>{platform(d);island(d)})
  inspect('street headhouse',d=>street(d,1),{windows:2})
  const station=new Works()
  transfer(station,theme,lod,4)
  pair(tag+'/commuter hall',draw(d=>{transferHall(d,4);commuter(d)},true),station,{keep:true,windows:4})
  const previous=new Works(),installed=new Works()
  housing(buildingWorks(previous,theme,true),theme,estateIndex(135),lod)
  housing(buildingWorks(installed,theme),theme,estateIndex(135),lod)
  pair(tag+'/Tide House',previous,installed,{keep:true})
}
console.log({...counts,flags:flags.size})
for(const issue of [...flags].slice(0,+(process.env.LIMIT??24)))console.log(issue)
if(!counts.runs||!counts.dedicated||!counts.cabins||flags.size&&process.env.STRICT!=='0')process.exitCode=1
