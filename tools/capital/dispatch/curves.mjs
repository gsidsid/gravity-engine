// Node on the workflow runner. Fit the real stencils and their collision
// boxes to both alignments before taking driver-height photographs.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {turnSign}=await library('orbits/turnSigns.ts')
const {deflections,notices,signBoxes,recovery,sequences}=await library('orbits/advance.ts')
const {orbits,orbitBoxes}=await library('orbits/survey.ts')
const {radialGates,radialCut}=await library('mobility/interlock.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {dot,cross,sub}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const point=(a,i)=>a.slice(3*i,3*i+3)
const fmt=p=>p.map(x=>+x.toFixed(5)).join(',')
const name=p=>p.method+' '+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))
const errors=new Set()
function fail(label,detail=''){
  if(!errors.has(label))console.log('FAIL',label,detail)
  errors.add(label)
}
function inside([x,y,z],{box:[a,b,w,d,l,h,c,s]}){
  return y>=l&&y<=l+h&&Math.abs((x-a)*c-(z-b)*s)<=w&&Math.abs((z-b)*c+(x-a)*s)<=d
}
let runs=0
for(const theme of themes)for(const lod of [0,1,2])for(const text of ['marker','EXIT','PORT','50','70'])for(const arrow of [-1,1])for(const reverse of (text==='50'||text==='70'?[false,true]:[false])){
  const label=[theme,lod,text,arrow,reverse].join('/'),hand=['PORT','EXIT'].includes(text)?arrow:-arrow
  const w=new Works(),g=w.g,record=capture(w)
  turnSign(w,theme,lod,{text,arrow,reverse})
  const parts=record(),overlap=skins(g,parts),seen=new Set()
  const boxes=Array.from(signBoxes({x:0,z:0,y:0,dx:1,dz:0,text,hand}))
  if(![g.pos,g.norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))fail(label+' streams')
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),v=ids.map(j=>point(g.pos,j))
    const n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    if(Math.hypot(...n)<1e-10||ids.some(j=>dot(n,point(g.norm,j))>=0))fail(label+' winding',v)
    for(const p of v)if(!boxes.some(q=>inside(p,q)))fail(label+' bounds',p)
    const key=v.map(fmt).sort().join('/')
    if(seen.has(key))fail(label+' repeat',key)
    seen.add(key)
  }
  if(overlap.length)fail(label+' overlap',overlap.slice(0,4))
  const loose=islands(g,parts)
  if(loose.length)fail(label+' loose',loose.slice(0,4).map(group=>group.slice(0,2).map(name)))
  console.log(label,'tri',g.idx.length/3,'overlap',overlap.length,'loose',loose.length)
  const build=prepareWorks(w,false,lod!==0)
  let p=build.next()
  while(!p.done)p=build.next()
  if(p.value.optical||!p.value.data.indices.length)fail(label+' upload')
  runs++
}

function inspect(city,label,live){
  const {loops}=orbits(city),gates=radialGates(city,loops)
  const [gx,gz,gy,,gc,gs,region]=city.gate,tag=['range','copper','frost'][region]
  const cameras=new Map()
  const boxes=new Set()
  for(const {box} of orbitBoxes(city))if(box[2]===1.19||box[2]===1.23)boxes.add(fmt(box))
  if(!loops.length)fail(label+' empty')
  for(const [index,route] of loops.entries()){
    const {length,spans,lamps}=route
    const bends=deflections(route)
    const signs=notices(route,gates,index)
    let margin=Infinity,minLight=Infinity,prev=signs.at(-1)
    const n=text=>signs.filter(o=>o.text===text).length
    const gap=(a,b)=>Math.min(Math.abs(a-b),length-Math.abs(a-b))
    const counts={ports:n('PORT'),exits:n('EXIT'),slow:n('50'),fast:n('70'),stripes:n('marker')}
    if(counts.ports!==gates.filter(g=>g.loop===index).length)fail(label+' port',index)
    if(counts.exits!==spans.filter(s=>s.a.opening).length)fail(label+' exit',index)
    const linked=sequences(bends,length)
    let chained=0,slowest=Infinity
    for(const sign of signs)if(['50','70'].includes(sign.text)){
      const zone=linked.find(z=>gap(z.first.start,sign.target)<.1)
      if(!zone||sign.reverse!==zone.reverse||sign.arrow!==Math.sign(zone.first.angle))
        fail(label+' wrong approach '+index,sign)
      const lead=(sign.target-sign.station+length)%length
      const prev=Math.min(...bends.map(b=>(sign.target-b.end+2*length)%length))
      slowest=Math.min(slowest,prev-lead)
      if(prev-lead<recovery-.001)fail(label+' early compound '+index,[sign,prev,lead])
      for(const b of bends){
        const toStart=(b.start-sign.station+length)%length
        const within=(sign.station-b.start+length)%length
        if(toStart<lead-.5||within<b.end-b.start)fail(label+' wrong way '+index,[sign,b])
      }
      if(sign.reverse)chained++
    }
    console.log(label,'sequences',linked.length,'reverse',chained,'clear',slowest.toFixed(3))
    let covered=0,alternate=0
    for(const r of bends){
      const ahead=signs.some(q=>['50','70'].includes(q.text)&&gap(r.start,q.target)<.1&&q.arrow===Math.sign(r.angle))
      const marker=signs.some(q=>q.text==='marker'&&q.arrow===Math.sign(r.angle)&&
        (q.station-r.start+length)%length<r.end-r.start+.001)
      if(marker||ahead)covered++
      if(marker&&!ahead)alternate++
      if(!marker&&!ahead)fail(label+' missing bend '+index,[r.start,r.end,r.angle])
    }
    for(const q of signs){
      const {x,z,y,dx,dz,target,station,hand,text}=q
      if(Math.abs(Math.hypot(dx,dz)-1)>1e-5)fail(label+' axes')
      const pair=gap(q.station,prev.station)
      prev=q
      if(pair<12.99)fail(label+' too close',q)
      const arm=(target-station+length)%length
      if(text!=='marker'&&(arm<49||arm>208))fail(label+' late',arm)
      if(text==='marker'&&gap(target,station)>10)fail(label+' marker offset')
      const {a,b}=spans.find(({a})=>station>=a.station&&station<a.station+a.length)
      const f=(station-a.station)/a.length
      const wall=r=>[r.x-6.226*hand*Math.sin(r.tangent),r.z+6.226*hand*Math.cos(r.tangent)]
      const v=wall(a),u=wall(b)
      const offset=Math.hypot(x-v[0]-f*(u[0]-v[0]),z-v[1]-f*(u[1]-v[1]),y-a.y-f*(b.y-a.y))
      const cut=radialCut(a,hand)
      if(offset>.00005||a.opening&&hand<0||cut&&f>cut.from&&f<cut.to)fail(label+' footing',q)
      for(const p of lamps)minLight=Math.min(minLight,Math.hypot(x-p.x,z-p.z))
      for(const entry of signBoxes(q)){
        if(!boxes.has(fmt(entry.box)))fail(label+' missing box')
        const [bx,bz,w,d,sy]=entry.box
        if(sy-y>6)continue
        // Worst lane plus 1.47 m truck half width. Project both
        // longitudinal corners onto the actual direction of travel.
        const transverse=Math.abs((bz-a.z)*a.dx-(bx-a.x)*a.dz)
        margin=Math.min(margin,transverse-3.76-1.47-d-w*Math.abs(a.dx*dz-a.dz*dx))
      }
      if(!live)continue
      const p=(l,h,k)=>{
        const u=x+l*dx-k*dz-gx,v=z+l*dz+k*dx-gz
        return [u*gc-v*gs,y+h-gy,u*gs+v*gc].map(v=>+v.toFixed(5))
      }
      // Trace back along the actual graded lane. A flat tangent 28 m
      // uphill from its sign can be inside the local bridge or its rail.
      const eye=(back,h,lane)=>{
        const pos=(station-back+length)%length
        const {a,b}=spans.find(({a})=>pos>=a.station&&pos<a.station+a.length)
        const t=(pos-a.station)/a.length
        const offset=hand*(6.226-lane)
        const foot=r=>[r.x-offset*Math.sin(r.tangent),r.y,r.z+offset*Math.cos(r.tangent)]
        const l=foot(a),r=foot(b)
        const [u,height,v]=l.map((q,i)=>q+t*(r[i]-q))
        if(![u,height,v].every(Number.isFinite))throw Error('Invalid lane interpolation')
        return [(u-gx)*gc-(v-gz)*gs,height-gy+h,(u-gx)*gs+(v-gz)*gc].map(v=>+v.toFixed(5))
      }
      const view=(key,from,at,fov)=>{
        const distance=Math.hypot(x-gx,z-gz)
        if(key.startsWith("limit-")&&(cameras.get(key)?.distance??Infinity)>distance){
          console.log("grade",key,"signed metres above old eye",+(from[1]-(y-gy+2.151)).toFixed(4))
        }
        if((cameras.get(key)?.distance??Infinity)>distance)cameras.set(key,{distance,frame:[tag+'-'+key,from,at,fov]})
      }
      if(q.reverse)view('reverse',eye(20.08,2.263,3.8),p(-.12,7.282,-hand*3.488),.787)
      if(text==='marker'){
        view('chevrons',eye(14.78,2.29,3.2),p(-.32,3.32,0),.677)
        view('sweep',p(-67,69,hand*46),p(31,-2,-hand*6),1.019)
      }else{
        view(text==='EXIT'?'slip':text==='PORT'?'port':'bend',eye(19.4,2.269,4.31),p(.2,7.23,-hand*3.072),.833)
        if(text==='50'||text==='70')view('limit-'+text,eye(27.6,2.151,4.26),p(.16,7.6,-hand*3.112),.786)
        if(text==='50'||text==='70')view('high',p(-41,16,-hand*26),p(8,5,-hand*3.2),.783)
      }
    }
    console.log(label,index,'distance',length.toFixed(2),'bends',bends.length,'covered',covered,'marker alone',alternate,counts,'clearance',margin,minLight)
    if(!(minLight>8.2&&margin>.075))fail(label+' margin',[margin,minLight])
  }
  if(live)console.log('curveViews',JSON.stringify([...cameras.values()].map(v=>v.frame)))
}
for(const path of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(data.capital??data)
  inspect(city,path,path.endsWith('live.json'))
}
console.log('fit',runs,'flagged',errors.size)
if(errors.size&&process.env.STRICT!=='0')process.exitCode=1
