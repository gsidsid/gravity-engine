// Node 24, hosted survey only. THEMES=ice node tools/capital/dispatch/routeletter.mjs
// Measure the actual transformed cap meshes, not a new font sizing pass.
// Check full P1 station, R2 boarding galleries, two-sided motorway gantries.
import {registerHooks} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
import assert from 'node:assert/strict'

const cast=new URL('citykit/letterpress/cast.ts',root).href
let log
globalThis.routeCaps=(issue,args)=>{
  if(!log)return issue(...args)
  const {g,labels}=log
  const first=g.idx.length
  const r=issue(...args)
  const [,standard,word,width,height]=args
  labels.push({standard,word,width,height,first,last:g.idx.length})
  return r
}
const hook=registerHooks({load(url,c,next){
  const file=next(url,c)
  if(url!==cast)return file
  const text=typeof file.source==='string'?file.source:new TextDecoder().decode(file.source)
  const patch=text.replace('export function castText(','function letterCast(')
  assert.notEqual(patch,text)
  return {...file,source:patch+'\nexport function castText(...args){return globalThis.routeCaps(letterCast,args)}\n'}
}})
const {gantry}=await library('../urban/motorways/gates.ts')
const {first,pitch}=await library('../urban/motorways/timetable.ts')
const {r2Platform}=await library('mobility/r2Art.ts')
const {platform}=await library('mobility/r2.ts')
const {portal}=await library('interline/portal.ts')
const {atrium}=await library('interline/atrium.ts')
const {landing}=await library('interline/landing.ts')
const rise=+(process.env.RISE??357.38)
const {interline}=await library('interline/index.ts')
const {stationFrame}=await library('harbours/expressway.ts')
const {trunkEnds}=await library('mobility/portway.ts')
const {cross,dot,sub,add,mul}=await library('../vessel/geometry.ts')
hook.deregister()

const {abs,min,max}=Math
const key=p=>p.map(t=>+t.toFixed(4)).join(',')
const point=(v,k)=>v.slice(3*k,3*k+3)
const errors=[],profiles=new Map(),handover=new Map()
let models=0,labels=0,rays=0,physical=0
const fail=(...why)=>errors.push(why.join(' '))
const Y=[0,1,0]

// Keep one actual cap vertex per contour coordinate and a centroid per
// cut face. Returns or nearby frames can be opaque for either direction.
function measure(g,line){
  const {first,last,word}=line,{pos,norm,idx}=g
  assert(last>first,word+' empty')
  const n=point(norm,idx[first]),u=[n[2],0,-n[0]],depth=dot(n,point(pos,idx[first]))
  assert(abs(n[1])<1e-5)
  const unique=new Map(),target=[]
  let l=Infinity,b=l,r=-l,t=r,anchor=depth
  for(let i=first;i<last;i+=3){
    const verts=idx.slice(i,i+3).map(j=>point(pos,j))
    anchor=min(anchor,...verts.map(v=>dot(n,v)))
    if(verts.some(v=>abs(dot(n,v)-depth)>1e-6))continue
    for(const v of verts){
      const x=dot(u,v)
      l=min(l,x);r=max(r,x);b=min(b,v[1]);t=max(t,v[1])
      unique.set(key(v),v)
    }
    target.push(mul(add(add(verts[0],verts[1]),verts[2]),1/3))
  }
  const center=add(add(mul(n,depth),mul(u,(l+r)/2)),mul(Y,(b+t)/2))
  const spread=target.length
  target.push(...unique.values())
  return {...line,n,u,depth,anchor,center,target,spread,w:r-l,h:t-b}
}
function triangle(g,i){
  const a=point(g.pos,g.idx[i])
  return {id:i,x:a,l:sub(point(g.pos,g.idx[i+1]),a),r:sub(point(g.pos,g.idx[i+2]),a)}
}
function intersects(eye,p,t){
  const v=sub(p,eye),o=sub(eye,t.x),h=cross(v,t.r),q=dot(h,t.l)
  if(abs(q)<1e-11)return false
  const a=dot(o,h)/q
  if(a<-.000001||a>1.000001)return false
  const c=cross(o,t.l),b=dot(v,c)/q
  if(b<-.000001||a+b>1.000001)return false
  const d=dot(t.r,c)/q
  return d>.000001&&d<.999999
}
// Exact axis-aligned broad phase against the flight and walking approaches.
// Width includes extremal caps, not just the sign's centre or anchor bolt.
function blockers(g,s,eyes){
  const {n,depth,target}=s
  const low=[],high=[]
  for(let i=0;i<3;i++){
    const q=target.concat(eyes).map(p=>p[i])
    low.push(min(...q)-.0002);high.push(max(...q)+.0002)
  }
  const idx=g.idx,v=g.pos,out=[]
  const k=abs(n[0])>.95?0:2
  scan:for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    if(max(v[a+k]*n[k],v[b+k]*n[k],v[c+k]*n[k])<depth+.0001)continue
    for(let j=0;j<3;j++){
      if(max(v[a+j],v[b+j],v[c+j])<low[j]||min(v[a+j],v[b+j],v[c+j])>high[j])continue scan
    }
    out.push(triangle(g,i))
  }
  return out
}

// The motor lanes point along the X direction. P1's ticket booths, street
// lobby, intermediate lobby, passenger island and subway all have different
// floor datums. Never substitute the platform level for a street approach.
function approaches(group,s,depth){
  const {center,n,u,word,w}=s
  function eye(dist,y,offset=0){
    const p=add(add(center,mul(n,dist)),mul(u,offset))
    p[1]=y
    return p
  }
  if(group.startsWith('road'))return [0,1,2].map(k=>[n[0]*(k===1?43:29),1.65,-n[0]*(first+pitch*k)])
  if(group==='R2')return [3.54,4.72,5.42].map(d=>eye(d,platform.level+1.65))
  const y=center[1]
  if(group==='A1'){
    if(y>15)return [[94,1.65,-4.5],[124,1.65,-9.9]]
    if(word==='LINK'||n[0]<-.95)return [6.294,7.612,4.743].map(z=>eye(z,1.65))
    const floor=y<0?-rise:0
    if(word==='TRANSFER')return [eye(4.579,floor+1.65),eye(5.416,floor+1.65,1.408)]
    return [21.18,27.07,32.52].map(z=>[-48,floor+1.65,n[2]*z])
  }
  if(group==='A1-bank'){
    // Exterior shaft plates, undercroft doors and the signs hanging
    // above the street-level passage share a plan but face different ways.
    const floor=y<0?-depth:74,sy=Math.sign(center[2]),eyeY=floor+1.65
    if(abs(center[2])>55)return [[-48,eyeY,sy*79.5],[-54,eyeY+5,sy*96.4]]
    if(abs(center[2])<44)return [[-28.356,eyeY,sy*46.318],[-23.468,eyeY,sy*47.112],[-19.946,eyeY,sy*46.031]]
    return [[-48,eyeY,sy*44.553],[-47.326,eyeY,sy*43.126],[-49,eyeY,sy*43.765]]
  }
  if(word.endsWith(' METRO')||word==='CITY LINE')return [eye(69,6.12),eye(105,21.34,11)]
  if(word==='EXPRESS')return [eye(12,y-.686),eye(17,y-1.21,2.05)]
  const floor=y<-100?-depth:y<-15?-24:y<0?-12.31:1.35
  let distance=max(2.65,w*1.14)
  if(word==='LIFTS')distance=1.572
  if(word==='P1'&&floor>0&&y<3.5)distance=2.069
  if(word==='SUBWAY')distance=4.71
  if(word==='WAY OUT')distance=8.578
  return [[1,0],[.86,.185],[1.12,-.21],[.66,0],[1.47,0]].map(([d,a])=>
    eye(distance*d,floor+1.65,distance*a))
}

function inspect(theme,lod,name,expected,draw){
  const w=new Works(),g=w.g,depth=trunkEnds[theme].depth,end=capture(w)
  log={g,labels:[]}
  draw(w,depth)
  // Keep the complete surroundings, including service signs, as occluders.
  // Only public destinations are required to hand over exactly at distance.
  const tower=name==='A1'||name==='A1-bank'
  const items=tower?log.labels.filter(t=>expected.includes(t.word)):log.labels
  log=undefined
  const parts=end(),model=[theme,name,lod].join('/'),signatures=[]
  const heavy=name==='P1'||tower
  const issues=skins(g,parts)
  for(const p of issues)fail(model,'overlap',p)
  // Geometry travelling with the rails is a separate island. R2 boards
  // are suspended from the roof of the *other* survey drawing. They
  // should form a whole sign, never a loose lid or letter on its own.
  if(!heavy){
    const raise=(v,k)=>k%3===1&&name==='R2'?v+20:v
    const groups=islands({idx:g.idx,pos:g.pos.map(raise)},parts.map(p=>({
      ...p,low:p.low.map(raise),high:p.high.map(raise)
    })))
    for(const group of groups){
      if(name==='R2'&&group.some(p=>p.high[1]>13.53||p.low[1]<=platform.level+20))continue
      fail(model,'detached',group.length,group[0].method,key(group[0].low))
    }
  }
  const present=new Set(items.map(t=>t.word))
  for(const text of expected)if(!present.has(text))fail(model,'missing',text)
  let clear=0,raised=0,worst=0
  for(const line of items){
    const s=measure(g,line)
    const {n,word,standard,center,w:width,h,height,first:begin,last}=s
    const source=model+' '+word+' @ '+key(center)
    labels++
    if(standard!==theme)fail(source,'wrong master',standard)
    if(!(width>0&&h>0&&width<=s.width+.0003&&h<=height+.0003))fail(source,'fit',width,h)
    if(!(s.anchor<s.depth-.002&&s.spread>0))fail(source,'unsupported',s.anchor,s.depth)
    if(line.word.includes('METRO')&&width>20||word==='CITY LINE'||word==='METRO LIFTS'){
      if(lod===2)console.log('Primary',source,'width',width.toFixed(2),'cap',h.toFixed(2),'normal',key(n))
    }
    // Verify that the metal edge reaches its actual bearing. Include
    // the return seam, exclude every face in the lettering itself.
    const reach=mul(n,s.depth-s.anchor+.00005)
    const seat=blockers(g,{...s,depth:s.anchor-.00016},[sub(center,reach)])
      .filter(t=>t.id<begin||t.id>=last)
    let missed=0
    for(let i=0;i<s.spread;i++){
      const p=s.target[i],q=sub(p,reach)
      if(!seat.some(t=>intersects(p,q,t)))missed++
    }
    if(missed)fail(source,'unsupported cap samples',missed,'of',s.spread)
    signatures.push([word,key(center),key(n),key([width,h]),s.spread].join(' '))
    const eyes=approaches(name,s,depth)
    const obstacles=blockers(g,s,eyes)
    const mandatory=name.startsWith('road')||name==='A1'&&center[1]>15||word.endsWith(' METRO')||word==='CITY LINE'
    let successful=0,block
    for(const eye of eyes){
      let blocker
      for(const p of s.target){
        rays++
        blocker=obstacles.find(t=>intersects(eye,p,t))
        if(blocker)break
      }
      if(!blocker)successful++
      else block??=blocker
      if(successful&&!mandatory)break
    }
    if(successful<(mandatory?eyes.length:1))fail(source,'obstruction',key(block?.x??[]),'eyes',successful+'/'+eyes.length)
    else clear++
    raised+=(last-begin)/3
    worst=max(worst,width/s.width,h/height)
  }
  const keyName=theme+'/'+name
  signatures.sort()
  if(handover.has(keyName)) {
    if(handover.get(keyName)!==signatures.join('|'))fail(model,'cap transfer mismatch')
  }else handover.set(keyName,signatures.join('|'))
  physical+=g.idx.length/3
  const trace=[theme,lod]
  const fingerprint=parts.filter(p=>p.method==='box'||p.method==='pipe'||p.method==='beam')
    .map(p=>key(p.low)+'_'+key(p.high)).join('|')
  const k=name+' '+lod+' '+fingerprint
  if(profiles.has(k))fail(model,'same structural profiles',profiles.get(k))
  profiles.set(k,trace.join('/'))
  console.log(model,'clear',clear+'/'+items.length,'type triangles',raised,'of',g.idx.length/3,'fit ratio',worst.toFixed(3))
  models++
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  for(const lod of [0,1,2]){
    inspect(theme,lod,'road-rings',['R1','R2','RING'],w=>gantry(w,theme,lod,['R1','R2']))
    inspect(theme,lod,'road-lifts',['LIFT','EXIT'],w=>gantry(w,theme,lod,['LIFT','EXIT']))
    inspect(theme,lod,'R2',['LIFTS','BAY 2','BAY 3','BAY 4'],w=>r2Platform(w,theme,lod))
    const code=theme==='ice'?'FST':theme==='badlands'?'COP':'RNG'
    inspect(theme,lod,'A1',['A1',code,'LIFTS','LINK','P1','EXPRESS TRANSFER','HIGHWAY LIFTS','TRANSFER'],w=>{
      atrium(w,theme,lod,rise)
      for(const x of [53,117])interline(stationFrame(w,x,0,0),theme,lod,1)
    })
    inspect(theme,lod,'A1-bank',['A1','P1','MOTORWAY','PLATFORMS','METRO LIFTS','CITY METRO'],
      (w,depth)=>landing(w,theme,lod,depth))
    const place=theme==='ice'?'POLAR':theme==='badlands'?'COPPER':'RANGE'
    inspect(theme,lod,'P1',[place+' METRO','CITY LINE','TERMINUS','SUBWAY','EXPRESS','METRO LIFTS',
      'P1','LIFT A','LIFT B','PLATFORM','TICKETS','WAY OUT','LIFTS','TRACK END'],(w,depth)=>{
        portal(w,theme,lod,depth)
        for(const x of [32,96])interline(stationFrame(w,x,0,0),theme,lod,4)
    })
  }
}
for(const error of errors.slice(0,90))console.log('issue',error)
console.log({models,labels,rays,physical,issues:errors.length})
if(errors.length)process.exitCode=1
