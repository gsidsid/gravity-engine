// Hosted: THEMES=badlands node tools/capital/dispatch/taskFittings.mjs
// Use the actual street prototype for authoring, not a second drawing of
// the fixture. Check the ledger from product.draw through prepareWorks.
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {inventory}=await library('../urban/fittings.ts')
const {cityKit}=await library('index.ts')
const {shopSign}=await library('tenants/streets.ts')
const {forecourt}=await library('layers/forecourt.ts')
const {taskFitting}=await library('market/taskFitting.ts')
const {workStrips}=await library('market/taskOptics.ts')
const {serviceTaskGLSL}=await library('streetside/servicesGlow.ts')
if(!serviceTaskGLSL.includes('if(id==12)'))throw Error('No market lighting')
const {serviceChart,serviceNames}=await library('streetside/servicesLight.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {substanceOf}=await library('../light/stock.ts')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const flags=new Set(),cases=[],txt=p=>p.map(v=>+v.toFixed(4)).join(',')
const fail=(label,why)=>flags.add(label+' '+why)
const ref=p=>p.method+'('+txt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const buf=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
// These are the four camera origins from fittingFrame on the live f94 walk.
// Columns 2,3 are points on the original exclusion notice, timer, bearings,
// kettle and access fin. Last column frames the region in the comparison.
const places=[
 [[22.81609,1.65,.9145],[1.31,1.03,.035],[1.376,.303,.043],[1.29,.701,-.03,1.54]],
 [[5.39608,1.65,.5635],[1.4595,.58025,.00278],[-.406,1.171,.046],[.33,1.052,.023,2.06]],
 [[1.75008,1.65,1.463],[-.1658,1.4293,.2924],[-.28,1.283,-.0258],[.058,1.302,.112,1.031]],
 [[2.81608,1.65,2.005],[.326,1.671,.3395],[.308,1.511,.341],[.377,1.411,.146,1.097]],
]
function ray(eye,at,poly){
  const [a,b,c]=poly
  const u=sub(b,a),v=sub(c,a),d=sub(at,eye),p=cross(d,v),det=dot(u,p)
  if(Math.abs(det)<1e-11)return Infinity
  const t=sub(eye,a),s=dot(t,p)/det
  if(s<0||s>1)return Infinity
  const q=cross(t,u),r=dot(d,q)/det
  if(r<0||s+r>1)return Infinity
  const h=dot(v,q)/det
  return h>0?h:Infinity
}
const shade=readFileSync(new URL('urban/daylight/shading.ts',root),'utf8')
if(!shade.includes('${serviceTaskGLSL}')||!shade.includes('serviceTask(uv,look,radiance)'))
  fail('shader','no task consumer')
if(serviceNames.length!==9||workStrips.map(s=>s.number).join()!=='9,10,11,12')fail('chart','collision')
let rays=0
const at=(p,v)=>p.slice(3*v,3*v+3)
function build(theme,kit,setting,fine){
  const {id,number,lamps}=setting,p=kit.entries.get(id),w=new Works(),base=new Works()
  const label=[theme,id,+fine].join('/'),bad=msg=>fail(label,msg)
  const item=cityKit.find(t=>t.id===id),g=w.g,{uv,finish,tint}=g.content()
  const {width,height,depth}=p
  const done=capture(w),clean=capture(base)
  item.draw(base,theme,fine)
  const first=base.g.pos.length/3,count=base.g.idx.length
  if(p.shop)shopSign(base,theme,id,fine)
  forecourt(base,theme,p,fine)
  p.build(w,fine)
  forecourt(w,theme,p,fine)
  const parts=done(),old=clean(),added=g.idx.length-base.g.idx.length
  const n=g.pos.length/3-base.g.pos.length/3,last=first+n
  if(n<=0||added<=0||added/3>(fine?3600:1500))bad('added '+added/3+' triangles')
  if(JSON.stringify(w.lamps)!==JSON.stringify(base.lamps))bad('changed district lamps')
  if(![g.pos,g.norm,uv,finish,tint].every(a=>a.every(Number.isFinite)))bad('nonfinite attribute')
  for(const [key,stride] of [['pos',3],['norm',3],['uv',2],['finish',2],['tint',4]]){
    const was=base.g.content()[key],now=g.content()[key]
    if(was.some((x,i)=>x!==now[i+(i>=stride*first?stride*n:0)]))bad(key+' disturbed on existing part')
  }
  if(base.g.idx.some((x,i)=>i<count?g.idx[i]!==x:g.idx[i+added]!==x+n))bad('prior indices changed')
  const circuit=serviceChart(number),lens=serviceChart(number,true)
  let light=0,receiver=0
  for(let k=0;k<g.pos.length/3;k++){
    const v=uv[2*k+1]
    if(k<first||k>=last){
      if(v< -48&&v> -50&&uv[2*k]<-.5)bad('chart leak')
      continue
    }
    // Fabric.vertex owns U and identifies the undeformed material by
    // colour. Service lighting must only ever claim the V coordinate.
    const rgb=(Math.round(tint[4*k]*255)<<16)|(Math.round(tint[4*k+1]*255)<<8)|Math.round(tint[4*k+2]*255)
    if(uv[2*k]!==-1-substanceOf(rgb)||uv[2*k]>=-.5)bad('lost task stock '+[rgb,uv[2*k]])
    if(v===circuit)receiver++
    else if(v===lens&&finish[2*k+1]===64)light++
    else bad('unexpected chart '+[uv[k*2],v,finish[2*k+1]])
  }
  if(receiver<95||light<lamps.length*12)bad('lens or panel missing')
  const own=p=>p.start>=first&&p.start<last
  for(const p of parts.filter(own))if(p.high[0]>width*.5+1e-5||p.low[0]<-width*.5-1e-5||
    p.high[2]>depth*.5+1e-5||p.low[2]<-depth*.5-1e-5||p.low[1]<0||p.high[1]>height)
    bad('outside '+ref(p)+' '+txt(p.low)+' '+txt(p.high))
  for(const group of islands(g,parts))if(group.some(own))
    bad('loose '+group.length+' '+group.filter(own).slice(0,6).map(ref).join(' '))
  const existing=new Set(skins(base.g,old))
  for(const hit of skins(g,parts))if(!existing.has(hit))bad('overlap '+hit)
  const faces=[]
  let index=0
  for(let i=count;i<count+added;i+=3){
    const idx=g.idx.slice(i,i+3)
    while(index+1<parts.length&&parts[index].end<=idx[0])index++
    const [a,b,c]=idx.map(x=>at(g.pos,x)),normal=cross(sub(b,a),sub(c,a)),area=Math.hypot(...normal)
    if(area<1e-11||idx.some(j=>dot(normal,at(g.norm,j))>-.618*area))bad('winding '+ref(parts[index]))
    if(idx.some(j=>uv[j*2+1]!==uv[idx[0]*2+1]))bad('mixed chart on '+ref(parts[index]))
    faces.push([a,b,c])
  }
  const [eye,a,b,frame]=places[number-9]
  if(number===11)for(const dx of [-.15,-.08,0,.08,.15])for(const dy of [-.026,0,.026])
    sight([-.141+dx,1.46+dy,.293])
  if(number===12)for(const dx of [-.067,0,.067])for(const y of [1.48,1.51,1.596,1.668])
    sight([.308+dx,y,.342])
  function sight(at){
    rays++
    for(const face of faces)if(ray(eye,at,face)<1){
      bad('obscured '+txt(at)+' by '+txt(face[0]));break
    }
  }
  sight(a)
  sight(b)
  const pos=g.pos.slice(),normal=g.norm.slice(),oldLamps=w.lamps.length
  const job=prepareWorks(w,false,true)
  let result=job.next()
  while(!result.done)result=job.next()
  const {data,panel,optical}=result.value
  if(!panel||optical||!panel.every(Number.isFinite))throw Error(label+' upload')
  if(data.uv.some((v,i)=>v!==Math.fround(uv[i]))||data.normal.some((v,i)=>Math.abs(v-normal[i])>.000002)
    ||data.position.some((v,i)=>Math.abs(v-pos[i])>.000002))bad('UV, normals or position changed on upload')
  if(finish.some((v,i)=>v>=64&&Math.abs(v-panel[4*(i>>1)+2])>.000002))bad('stock changed on upload')
  let fill=0,peak=0
  for(let i=0,k=0;i<panel.length;i+=4,k++){
    if(panel[i]!==-2||panel[i+1]===0)continue
    if(k>=first||Math.sign(panel[i+1])!==(theme==='ice'?1:-1)||
       panel[i+2]===70||panel[i+2]===71||panel[i+2]<64||panel[i+2]>74)bad('stray fill '+k)
    if(theme==='ice'&&normal[k*3+1]>.35)bad('covered exterior snow surface')
    if(Math.abs(panel[i+1])>.01)fill++
    peak=Math.max(peak,Math.abs(panel[i+1]))
  }
  if(fill<10||peak<.07||peak>.61)bad('insufficient or excessive fitted response '+[fill,peak])
  console.log(label,{added:added/3,oldLamps,receiver,light,fill,peak,priorPlanes:existing.size})
  if(process.env.SHEET)cases.push({id,number,label,frame,eye,fine,
    geo:[data.position,data.normal,data.color,data.uv,panel].map(buf),
    indices:buf(Uint32Array.from(data.indices)),count:data.indices.length})
}
for(const theme of themes){
  const kit=inventory(theme)
  for(const item of cityKit){
    const planned=workStrips.some(x=>x.id===item.id&&x.theme===theme)
    if(!!taskFitting(theme,item.id)!==planned)fail(item.id,'unexpected opt-in')
  }
  for(const setting of workStrips)if(setting.theme===theme)
    for(const fine of [false,true])build(theme,kit,setting,fine)
}
if(!rays)throw Error('No photosite tested')
console.log({rays,errors:flags.size})
if(flags.size){ console.log([...flags].slice(0,72));process.exitCode=1 }
export {cases}
