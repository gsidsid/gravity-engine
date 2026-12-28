// Hosted Node 24. THEMES=ice node tools/capital/dispatch/rt2view.mjs seatplan/live.json
// PLAN=rt2view.json. Only read the live city and generate metric ASL
// poses. All geometry, including the neighbours, is in its normal place.
import {registerHooks} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'

let log
globalThis.markRoute=(func,args)=>{
  if(!log)return func(...args)
  const {g,words}=log,first=g.idx.length
  const result=func(...args)
  if(g.idx.length>first)words.push({master:args[1],word:args[2],first,last:g.idx.length})
  return result
}
const cast=new URL('citykit/letterpress/cast.ts',root).href
const hook=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url!==cast)return f
  const source=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const patch=source.replace('export function castText(','function issue(')
  assert.notEqual(patch,source)
  return {...f,source:patch+'\nexport function castText(...a){return globalThis.markRoute(issue,a)}\n'}
}})
const {towers,airport}=await library('mobility/arterial.ts')
const {approachPlan}=await library('mobility/approach.ts')
const {junctions}=await library('mobility/highway.ts')
const {motorpost}=await library('interline/motorpost.ts')
const {portRail}=await library('mobility/portway.ts')
const {pointOn,lines}=await library('mobility/lines.ts')
const {platform}=await library('mobility/r2.ts')
const {r2Platform,galleryCentre}=await library('mobility/r2Art.ts')
const {sections}=await library('mobility/survey.ts')
const {stationFrame}=await library('harbours/expressway.ts')
const {atrium}=await library('interline/atrium.ts')
const {landing}=await library('interline/landing.ts')
const {portal}=await library('interline/portal.ts')
const {interline}=await library('interline/index.ts')
const {bay}=await library('interline/bay.ts')
const {route}=await library('../urban/motorways/timetable.ts')
const {gantry}=await library('../urban/motorways/gates.ts')
const {guideBoards}=await library('mobility/guideBoards.ts')
const {orbits}=await library('orbits/survey.ts')
const {add,mul,sub,cross,dot,unit}=await library('../vessel/geometry.ts')
hook.deregister()

const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=raw.capital??raw.site?.capital??raw
const code=city.gate[6],town=['range','copper','frost'][code]
const theme=['alpine','badlands','ice'][code],abbr=['RNG','COP','FST'][code]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'wrong city')
const {abs,min,max,hypot,tan,atan}=Math
const plan=[],round=p=>p.map(a=>+a.toFixed(5)),up=[0,1,0]
const at=(v,i)=>v.slice(i*3,i*3+3)
const world=({x,y,z,dx,dz},[a,b,c])=>[x+a*dx-c*dz,y+b,z+a*dz+c*dx]
const count={rays:0,crops:0,blocked:0},missed=[]
function request(name,...args){if(!photo(name,...args))missed.push(name)}
function measure({idx,norm,pos},line){
  const n=at(norm,idx[line.first]),depth=dot(n,at(pos,idx[line.first]))
  const v=new Map(),p=[]
  let lo=[Infinity,Infinity,Infinity],hi=lo.map(a=>-a)
  for(let j=line.first;j<line.last;j+=3){
    const pts=idx.slice(j,j+3).map(i=>at(pos,i))
    if(pts.some(q=>abs(dot(q,n)-depth)>.00001))continue
    for(const q of pts){
      v.set(q.join(','),q)
      for(let i=0;i<3;i++){lo[i]=min(lo[i],q[i]);hi[i]=max(hi[i],q[i])}
    }
    p.push(mul(add(add(pts[0],pts[1]),pts[2]),1/3))
  }
  p.push(...v.values())
  return {...line,n,p,center:mul(add(lo,hi),.5),height:hi[1]-lo[1]}
}
function model(id,origin,draw){
  const w=new Works(),g=w.g
  log={g,words:[]}
  draw(w)
  const words=log.words.map(s=>measure(g,s))
  log=undefined
  console.log('Source',id,Math.floor(g.idx.length/3),'triangles',words.length,'plates',JSON.stringify(origin))
  const find=(name,predicate=()=>true)=>words.find(q=>q.word===name&&predicate(q.center,q.n))
  return {id,origin,g,find}
}

// Use all vertices and centroids of every lid. A centre-only ray can
// miss an occluded prefix or a word partly under the collector wing.
function visible({idx,pos},eye,target){
  const lo=eye.slice(),hi=eye.slice()
  for(const p of target)for(let j=0;j<3;j++){lo[j]=min(lo[j],p[j]);hi[j]=max(hi[j],p[j])}
  const dirs=target.map(p=>sub(p,eye))
  count.rays+=target.length
  scan:for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
    for(let j=0;j<3;j++){
      const x=pos[a+j],y=pos[b+j],z=pos[c+j]
      if(max(x,y,z)<lo[j]-.00003||min(x,y,z)>hi[j]+.00003)continue scan
    }
    const p=at(pos,idx[i]),q=sub(eye,p),u=sub(at(pos,idx[i+1]),p),v=sub(at(pos,idx[i+2]),p)
    const r=cross(q,u),num=dot(v,r)
    if(abs(num)<1e-13)continue
    for(const d of dirs){
      const k=cross(d,v),den=dot(u,k)
      if(abs(den)<1e-12)continue
      const f=num/den
      if(f<=.000002||f>=.9999994)continue
      const x=dot(q,k)/den
      if(x<0||x>1)continue
      const y=dot(d,r)/den
      if(y>=0&&x+y<=1)return false
    }
  }
  return true
}
function photo(name,d,labels,lenses){
  if(labels.some(q=>!q)){console.log('Missing target',name);return false}
  const target=labels.flatMap(q=>q.p)
  assert(labels.every(q=>q.master===theme&&q.height>.15),name+' incorrect master')
  for(const [eye,aim,span] of lenses){
    if(labels.some(q=>dot(sub(eye,q.center),q.n)<.33))continue
    const delta=sub(aim,eye),distance=hypot(...delta),h=unit(delta),r=unit(cross(up,h)),u=cross(h,r)
    const fov=max(.286,min(1.19,2*atan(.5*span/distance))),scale=tan(fov*.5)
    const px=min(...labels.map(({height,center})=>height*324*hypot(h[0],h[2])/(scale*dot(sub(center,eye),h))))
    if(px<13||target.some(p=>{
      const ray=sub(p,eye),a=dot(ray,h)*scale
      return a<=0||abs(dot(ray,r))>1.501*a||abs(dot(ray,u))>.835*a
    })){count.crops++;continue}
    if(!visible(d.g,eye,target)){count.blocked++;continue}
    const from=round(world(d.origin,eye)),at=round(world(d.origin,aim))
    const pose={name:town+'-route-'+name,from,at,fov:+fov.toFixed(5),metric:true,wait:126}
    console.log(JSON.stringify({name:pose.name,asset:d.id,letters:labels.map(q=>q.word),
      minPixels:Math.floor(px),eye:round(eye),metres:+distance.toFixed(2),samples:target.length}))
    plan.push(pose)
    return true
  }
  console.log('No clear lens for',name,labels.map(q=>[q.word,round(q.center)]))
  return false
}

// Reproduce the real basis, including the length and grade of the
// longitudinal axis. The cast labels are on the fixed stations.
function chords(w,line,frame,xmax,lod=2){
  for(const q of approachPlan(line).course){
    const x=(q.x-frame.x)*frame.dx+(q.z-frame.z)*frame.dz
    if(x-q.length/2>xmax)continue
    const start=w.g.pos.length,sign=frame.dx*line.dx+frame.dz*line.dz
    interline(w,theme,lod,line.mode,q.wearing)
    const p=w.g.pos
    for(let i=start;i<p.length;i+=3){
      const u=p[i]/64
      p[i]=x+sign*u*q.length
      p[i+1]+=q.y-frame.y+q.rise*u
      p[i+2]*=sign
    }
  }
}
const eps=1e-6
// Split the physical triangles by their longest common extent. A ray
// terminates immediately in front of the selected visible face, so a
// lens cannot block itself. The back side of a plate still blocks a ray.
function tree(items){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity)
  for(const f of items)for(let i=0;i<3;i++){
    lo[i]=Math.min(lo[i],f.lo[i]);hi[i]=Math.max(hi[i],f.hi[i])
  }
  if(items.length<13)return {lo,hi,items}
  const span=lo.map((x,i)=>hi[i]-x),k=span.indexOf(Math.max(...span))
  items.sort((a,b)=>a.lo[k]+a.hi[k]-b.lo[k]-b.hi[k])
  const m=items.length>>1
  return {lo,hi,left:tree(items.slice(0,m)),right:tree(items.slice(m))}
}
function hit(node,p,v){
  let start=1e-6,stop=.999998
  for(let j=0;j<3;j++){
    if(Math.abs(v[j])<1e-10){
      if(p[j]<node.lo[j]-eps||p[j]>node.hi[j]+eps)return
      continue
    }
    const a=(node.lo[j]-p[j])/v[j],b=(node.hi[j]-p[j])/v[j]
    start=Math.max(start,Math.min(a,b));stop=Math.min(stop,Math.max(a,b))
    if(start>stop+1e-10)return
  }
  if(!node.items)return hit(node.left,p,v)??hit(node.right,p,v)
  for(const f of node.items){
    const m=cross(v,f.c),det=dot(f.b,m)
    if(Math.abs(det)<1e-11)continue
    const s=sub(p,f.a),u=dot(s,m)/det
    if(u< -eps||u>1+eps)continue
    const h=cross(s,f.b),w=dot(v,h)/det
    if(w< -eps||w+u>1+eps)continue
    const t=dot(f.c,h)/det
    if(t>1e-6&&t<.999998)return f.label
  }
}


// Bring every actual installation in the driver's approach into the same
// graded station frame. Use the runtime stock selection and socket bases
// rather than projecting guessed boxes or just the concrete tower.
function obstructions(w,path,frame,lod,end,tags,posts) {
  const stock=(name,draw)=>()=>({name,draw})
  const place=junctions(path,theme,{
    visible:()=>true,
    stand({name,draw},x,y,z,c,s){
      const a=(x-frame.x)*frame.dx+(z-frame.z)*frame.dz
      const b=(z-frame.z)*frame.dx-(x-frame.x)*frame.dz
      if(a<42||a>end+46||abs(b)>46)return
      const cos=c*frame.dx-s*frame.dz,sin=s*frame.dx+c*frame.dz
      const g=w.g,start=g.pos.length,tag=g.idx.length
      draw(w,lod)
      for(let j=start;j<g.pos.length;j+=3){
        const u=g.pos[j],v=g.pos[j+2]
        g.pos[j]=a+u*cos+v*sin
        g.pos[j+1]+=y-frame.y
        g.pos[j+2]=b+v*cos-u*sin
      }
      tags.push({first:tag,last:g.idx.length,name:name+'@'+a.toFixed(3)})
      if(name==='A1 street lantern approach')posts.push(a)
    }
  },stock)
  place({x:frame.x,y:frame.y,z:frame.z})
}
function record(g,fn){
  const {pos,idx}=g
  for(let i=0;i<idx.length;i+=3){
    const a=at(pos,idx[i]),b=at(pos,idx[i+1]),c=at(pos,idx[i+2])
    const lo=a.map((x,j)=>min(x,b[j],c[j])),hi=a.map((x,j)=>max(x,b[j],c[j]))
    fn(a,b,c,lo,hi,i)
  }
}
function survey(d,labels,H,line,end,lod,posts,tags) {
  const items=[],arrows=[[],[],[]]
  const id=theme+'/'+lod
  const Y=labels[0].center[1]+.021
  // Derive both the operating plane and the arrow seats from the actual
  // A1 cap. No driver reads the backs of the letters after passing them.
  const blade=labels[0].center[0]-2.03-.117
  const first=Math.ceil(labels[0].center[0]+2.7)
  const ground=Math.min(...line.profile)-line.profile[0]+H
  record(d.g,(a,b,c,lo,hi,i)=>{
    if(hi[0]<50.5||lo[0]>end+1||lo[2]>27||hi[2]<-27||hi[1]<ground-.2||lo[1]>H+56)return
    const marker=tags.find(t=>t.first<=i&&t.last>i)
    const label=marker?.name??'atrium'
    items.push({a,b:sub(b,a),c:sub(c,a),lo,hi,label})
    if(marker||lo[1]<Y-3||hi[1]>Y+3||hi[0]-lo[0]>.0001)return
    const u=-(a[2]+b[2]+c[2])/3
    const n=u>11.86?2:u>7.25?1:0
    const face=blade+1.737+.031*(n===2?(theme==='ice'?4.616:5.462):2.881)
    if(abs(lo[0]-face)<.0001)arrows[n].push(a,b,c,mul(add(a,add(b,c)),1/3))
  })
  assert(arrows.every(q=>q.length>=20),id+' missing lane arrow '+arrows.map(q=>q.length))
  for(const mark of labels)for(let i=mark.first;i<mark.last;i+=3){
    const points=d.g.idx.slice(i,i+3)
    if(points.every(j=>abs(dot(at(d.g.pos,j),mark.n)-dot(mark.n,mark.center))<.0001)){
      if(!points.every(j=>d.g.uv[2*j]===-1&&d.g.uv[2*j+1]===-1))console.log('FAIL coordinate',i,mark.first,mark.last,mark.center,mark.n,points.map(j=>[j,...at(d.g.pos,j),...at(d.g.norm,j),...d.g.uv.slice(2*j,2*j+2),...d.g.finish.slice(2*j,2*j+2)]))
      assert(points.every(j=>d.g.uv[2*j]===-1&&d.g.uv[2*j+1]===-1),
        'architectural panel on letter '+mark.word)
    }
  }
  const targets=labels.map(q=>({name:q.word,p:q.p})).concat(arrows.map((p,i)=>({name:'arrow'+i,p})))
  const scene=tree(items)
  const fails=new Map()
  let rays=0,road=0,air=0
  const inspect=(eye,plane)=>{
    if(plane)air++;else road++
    for(const {name,p} of targets)for(const v of p){
      rays++
      const blocker=hit(scene,eye,sub(v,eye))
      if(blocker){
        const key=blocker+' / '+name
        if(!fails.has(key))console.log('MASK',id,key,'eye',round(eye),'cap',round(v))
        fails.set(key,(fails.get(key)??0)+1)
        break
      }
    }
  }
  // Start just beyond the trailing edge of the security canopy. Trace
  // the full descent to under the blade, including each physical socket
  // and the interval on either side. Lanes face -X on the final return.
  assert(posts.length>3,id+' missing approach installations')
  const stops=new Set([first,end])
  for(let x=5*Math.ceil(first/5);x<end;x+=5)stops.add(x)
  for(const x of posts){
    for(const dx of [-1.82,0,1.82])stops.add(x+dx)
  }
  for(const x of [...stops].sort((a,b)=>a-b)){
    if(x<first||x>end)continue
    const level=pointOn(line,x)[1]-line.profile[0]+H
    for(const z of [-4.5,-9.9]){
      for(const height of [1.12,2.41,3.51])inspect([x,level+height,z],false)
      if(lod===2)for(const offset of [-1.17,1.17])inspect([x,level+1.19,z+offset],false)
    }
    if(x>65&&Math.floor(x)%5===0){
      for(const [h,z] of [[7.32,-8.3],[13.7,4.9],[31.2,-13.61],[43,7.6]])inspect([x,level+h,z],true)
    }
  }
  // Original flight 127 cameras. Never slide a pole off the copy by
  // changing the lens or by marking it hidden in the scene.
  const original=[[117.44,H+6.52,-8.84],[76.67,labels[0].center[1]-5.117,2.174]]
  for(const p of original)inspect(p,true)
  const legacy=new Works()
  motorpost(legacy,theme,lod,false)
  const station=line.length/Math.max(2,Math.round(line.length/61))
  const oldpos=legacy.g.pos
  for(let j=0;j<oldpos.length;j+=3){
    oldpos[j]+=station
    oldpos[j+1]+=H+pointOn(line,station)[1]-line.profile[0]
  }
  const oldBlocked=original.map(eye=>!visible(legacy.g,eye,targets.flatMap(q=>q.p)))
  console.log('A1 continuous approach',id,{banks:posts.length,road,air,rays,
    minimumStation:first,maximumStation:end,tris:items.length,oldBlocked,blocked:[...fails]})
  if(fails.size)process.exitCode=1
}
function station(){
  const p=portRail(city),route=airport(city),line=route.roads[0]
  assert(p&&line,'missing airport route')
  const t=towers(line)[0],depth=route.depth,H=t.y-p.y
  const frame={x:t.x,y:p.y,z:t.z,dx:t.dx,dz:t.dz}
  assert(t.station&&hypot(p.x+(p.length-64)*p.dx-t.x,p.z+(p.length-64)*p.dz-t.z)<1e-4)
  assert(abs(H-t.depth-74)<1e-5)
  const control=approachPlan(line).checks[0]
  assert(control?.control==='security','no airport security control')
  const end=control.at-20.45
  // Every approach prototype is tested in the same terminal frame.
  for(const lod of [0,1,2]){
    const posts=[],tags=[]
    const actual=model('A1 arrivals '+lod,frame,w=>{
      atrium(stationFrame(w,0,H,0),theme,lod,t.depth)
      const first=w.g.idx.length
      chords(w,line,frame,end+10,lod)
      tags.push({first,last:w.g.idx.length,name:'road'})
      obstructions(w,route,frame,lod,end,tags,posts)
    })
    const labels=['A1',abbr,'LIFTS'].map(word=>actual.find(word,q=>q[1]>H+15))
    assert(labels.every(q=>q&&q.master===theme),'missing regulated A1 marks')
    survey(actual,labels,H,line,end,lod,posts,tags)
  }
  const d=model('interchange '+line.from,frame,w=>{
    // Include the covered P1 approach immediately under the high name,
    // the escalator and lift passages, both lot edges and the A1 tower.
    for(const x of [-160,-96,-32,32])interline(stationFrame(w,x,0,0),theme,2,4)
    portal(stationFrame(w,-64,0,0),theme,2,depth)
    landing(w,theme,2,depth)
    atrium(stationFrame(w,0,H,0),theme,2,t.depth)
    chords(w,line,frame,end+10)
    obstructions(w,route,frame,2,end,[],[])
  })
  const crest=d.find('A1',p=>p[1]>H+15),cityCode=d.find(abbr,p=>p[1]>H+15),destination=d.find('LIFTS',p=>p[1]>H+15)
  assert(crest&&cityCode&&destination,'missing overhead sign')
  const y=crest.center[1]
  // Walk-up city lettering and both approaching lanes, high enough to
  // clear service trucks. A separate detail view stays below the roof.
  request('a1-approach',d,[crest,cityCode,destination],[
    [[117.44,H+6.52,-8.84],[51,y-7.72,1.617],43.331],
    [[104.37,H+5.57,-4.51],[51,y-6.46,0],38.42],
    [[126.37,H+7.93,-5.632],[51,y-5.41,0],45.63],
  ])
  request('a1-code',d,[crest,cityCode],[
    [[76.67,y-5.117,2.174],[51,y-.973,10.267],18.027],
    [[80.18,y-2.54,12.872],[51,y-.117,9.315],19.244],
    [[88.63,y-3.41,7.81],[51,y-2.138,9.024],20.124],
  ])
  const side=code===1?-1:1
  const heading=d.find('EXPRESS TRANSFER',p=>side*p[2]>0)
  const badge=d.find('P1',(p,n)=>p[1]>H+3&&side*n[2]>.95&&p[0]<-38)
  const publicHeight=H+1.65
  request('a1-change',d,[heading,badge],[
    [[-47.631,publicHeight,side*26.147],[-48,H+3.12,side*12.069],11.184],
    [[-49.812,publicHeight,side*24.97],[-48,H+3.35,side*12.069],11.861],
    [[-48,publicHeight,side*31.693],[-48,H+3.72,side*12.069],12.037],
  ])
  const name=d.find(['RANGE','COPPER','POLAR'][code]+' METRO')
  request('p1-city',d,[name],[
    [[-148.2,29.34,-26.29],[-63.81,14.53,0],48.982],
    [[-139.6,20.635,18.831],[-63.81,18.489,0],43.16],
    [[-128.2,18.234,6.317],[-63.81,14.56,0],34.561],
  ])
  const lift=d.find('LIFT A',(p,n)=>p[0]<-19&&p[1]>1.35&&p[1]<5&&n[0]>.95)
  request('p1-island',d,[lift],[
    [[-17.311,3,.843],[-21.636,3.816,.051],3.773],
    [[-18.457,3,-.619],[-21.636,4.137,0],2.833],
    [[-16.012,3,0],[-21.636,3.957,0],4.689],
  ])
  const bank=d.find('METRO LIFTS',p=>p[1]<-100)
  request('p1-street',d,[bank],[
    [[8.094,1.65-depth,-66.26],[.31,5.553-depth,-42.022],15.827],
    [[-6.117,6.14-depth,-67.128],[.31,5.317-depth,-42.022],16.713],
    [[5,8.12-depth,-62.34],[.31,6.72-depth,-42.022],14.369],
  ])
}

function gallery(){
  const options=[]
  for(const [index,line] of lines(city).entries()){
    if(line.mode!==2||line.from<0)continue
    for(const end of [0,1]){
      const [x,y,z]=pointOn(line,line.length*end),s=end?-1:1
      const frame={x,y,z,dx:s*line.dx,dz:s*line.dz}
      const depth=y-line.level[end]
      options.push({line,index,end,frame,depth,distance:hypot(x-city.gate[0],z-city.gate[1])})
    }
  }
  if(!options.length){
    // Some surveyed capitals have the second orbital highway but no
    // regional rail alignment. A motorway is not a substitute station.
    assert(!city.trunks?.some(q=>q[2]===2),'unresolved R2 seat')
    console.log('No R2 passenger station in signed plan. Trunk modes:',city.trunks?.map(q=>q[2]))
    return
  }
  options.sort((a,b)=>a.distance-b.distance)
  const {line,index,end,frame,depth}=options[0]
  const d=model('R2 segment '+index+' end '+end,frame,w=>{
    bay(w,theme,2,2,depth)
    r2Platform(stationFrame(w,galleryCentre,0,0),theme,2)
    chords(w,line,frame,88)
  })
  // Neither lens can occupy the active platform edge or the coach gauge.
  const y=platform.level+1.65,q=code===2?1:-1
  const stop=d.find('BAY 3',p=>p[2]*q>0)
  assert(stop)
  const cx=stop.center[0]
  request('r2-bay',d,[stop],[
    [[cx-4.61,y,q*12.776],[cx,-8.875,q*12.101],3.676],
    [[cx-3.62,y,q*11.68],[cx,-8.503,q*12.211],3.237],
    [[cx-5.49,y,q*12.21],[cx,-8.938,q*12.211],3.611],
  ])
  const exit=d.find('LIFTS',(p,n)=>p[2]*q<0&&p[0]>25&&p[0]<30&&n[0]>.95)
  assert(exit)
  const a=exit.center[0]
  request('r2-gallery',d,[exit],[
    [[a+10.73,y,-q*12.607],[a,-10.117,-q*11.068],7.671],
    [[a+8.37,y,-q*12.653],[a,-9.731,-q*11.313],6.331],
    [[a+6.39,y,-q*12.211],[a,-9.317,-q*11.973],4.877],
  ])
}
function motorway(){
  const paths=city.motorways.map(p=>route(city,p)),boards=guideBoards(paths,orbits(city))
  const options=[]
  for(const [routeId,path] of paths.entries()){
    const {road,y,c,s}=path
    for(const [index,pair] of boards.get(road)){
      const [x,,z]=road[index]
      for(let k=0;k<2;k++){
        if(pair[k]!=='R2')continue
        const n=k===0?-1:1,prior=road[index+n]
        if(!prior)continue
        const clear=n*((prior[0]-x)*c-(prior[2]-z)*s)
        if(clear<24)continue
        const distance=hypot(x-city.gate[0],z-city.gate[1])
        options.push({routeId,index,n,pair,clear,distance,frame:{x,y,z,dx:c,dz:-s}})
      }
    }
  }
  if(!options.length){console.log('No signed R2 movement in this seatplan');return}
  options.sort((a,b)=>Number(b.clear>=64)-Number(a.clear>=64)||a.distance-b.distance)
  const {routeId,index,n,pair,frame,clear}=options[0]
  const d=model('R2 motorway '+routeId+' portal '+index,frame,w=>{
    gantry(w,theme,2,pair)
    const lamps=w.lamps.filter(q=>q.mode===-1&&abs(q.at[1]-5.433)<1e-5)
    assert.equal(lamps.length,2,'two shielded centreline lights')
  })
  const plates=['R2','RING'].map(word=>d.find(word,(_,axis)=>axis[0]*n>.95))
  const z=-n*6.18
  request('r2-ring',d,plates,[
    [[n*15.617,4.83,z+n*2.513],[.811*n,6.954,z],8.251],
    [[n*17.442,5.077,z-n*2.863],[.811*n,6.831,z],8.765],
    [[n*18.42,4.93,z],[.811*n,6.735,z],9.573],
  ])
  if(clear>51)request('r2-road',d,plates,[
    [[n*39.61,5.439,-n*9.771],[n*.81,5.171,-n*3.17],19.791],
    [[n*34.68,4.934,-n*2.389],[n*.81,5.56,-n*3.46],18.771],
  ])
}

station()
gallery()
motorway()
writeFileSync('rt2view.json',JSON.stringify(plan,null,2)+'\n')
console.log('Flight',town,plan.length,'views',count)
assert.deepEqual(missed,[],'No clear lens for '+missed.join(', '))
assert(plan.length>=(city.trunks?.some(q=>q[2]===2)?8:6)&&plan.length<=10)
