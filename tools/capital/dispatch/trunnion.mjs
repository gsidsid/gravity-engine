// Node 24, checkout root. HARROW tandem axle service carrier and three turbine cores. SHEET=1 emits
// neutral three-angle views, with production meshes and optical slots.
import { createRequire } from 'node:module'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { skins } from '../terrace/skins.mjs'

const { fleet, spec, axles, rolling, lamps } = await library('../urban/fleet.ts')
const { chassis, coachSlot, coachworks } = await library('mobility/workshop/identity.ts')
const { coachPanels } = await library('mobility/workshop/marqueModels.ts')
const { h82Badge } = await library('mobility/workshop/h82Plan.ts')
const { vehicle } = await library('../urban/fleet/schedule.ts')
const { cross, sub, dot, unit } = await library('../vessel/geometry.ts')
const { steerLock } = await library('../motorpool/chassis.ts')
const at = (p, i) => p.slice(3 * i, 3 * i + 3)
const fmt = v => v.map(x => +x.toFixed(5)).join(',')
const ref = p => p.method + '(' + fmt(p.low.map((x,i) => (x + p.high[i]) / 2)) + ')'
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [16]
const themes = (process.env.THEMES ?? 'alpine,ice,badlands').split(',')
const limit = +(process.env.LIMIT ?? 96)
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
const point=at
const W=790,H=486,gap=5
let seen = 0, failures = 0, rays=0, arcs=0, minDistance=Infinity
// H82 occupies exactly five hash buckets on the two freight rosters.
// Do not gate the freight check on unrelated passenger fleet budgets.
const buckets=new Set()
for(let k=1;k<=230;k++){
  const unit=Math.imul(k+47*5,0x9e3779b1)>>>27
  buckets.add(unit)
  for(const through of [false,true]){
    const n=coachSlot(5,k,through)
    if(n!==(unit>=27?16:5)||chassis(n)!==5||coachSlot(16,k)!==16)
      throw Error('carrier dispatch '+[through,k,n])
    for(let id=0;id<5;id++)if(coachSlot(id,k,through)===16)throw Error('mixed passenger gauge')
  }
}
if(buckets.size!==32)throw Error('incomplete hash sample')
const distinct=new Map()
const plates=new Map(themes.map(t=>[t,[]])),shoulders=new Map(themes.map(t=>[t,[]]))
for (const theme of themes) for (const slot of ids) for (const mode of process.env.DETAIL ?? '012') {
  const id=chassis(slot)
  if(!coachworks[slot-6]||!Array.from({length:230},(_,k)=>k+1).some(k=>coachSlot(id,k,true)===slot))throw Error('unbound model '+slot)
  const [l,w,h] = spec[id], [r,track] = rolling[id], [x,y,f,a] = lamps[id]
  const kit = new Works(), g = kit.g, record = capture(kit)
  fleet(kit, theme, slot, +mode)
  const parts = record(), { pos:p, idx, norm:n, uv } = g
  const name = [theme,slot,coachworks[slot-6],mode].join('/')
  const bad = new Set(), issues = new Set()
  const low = [Infinity,Infinity,Infinity], high = low.map(x => -x)
  // The moving models are one opaque draw. Order 75 needs its own
  // draw order and cannot be embedded in this batch.
  if(g.finish.some((x,i)=>i%2===1&&x===75))issues.add('mixed translucent lens')
  const glass = [], lenses = [[],[],[]]
  if (!p.length || !idx.length || n.length !== p.length || uv.length*3 !== p.length*2 ||
      [p,n,uv,g.tint,g.finish].some(v => !v.every(Number.isFinite))) issues.add('invalid geometry streams')
  for (const part of parts) for (const j of [0,1,2]) {
    low[j] = Math.min(low[j],part.low[j])
    high[j] = Math.max(high[j],part.high[j])
    if (part.low[j] < [-w/2,0,-l/2][j]-.0001 || part.high[j] > [w/2,h,l/2][j]+.0001)
      issues.add('outside ' + ref(part) + ' xyz'[1+j] + ' ' + fmt([part.low[j],part.high[j]]))
  }
  for(let k=0;k<p.length;k+=3){
    for(const j of [0,1,2])if(p[k+j]<[-w/2,0,-l/2][j]-.0001||p[k+j]>[w/2,h,l/2][j]+.0001)
      issues.add('vertex bound '+j+' '+fmt(at(p,k/3)))
  }
  if (Math.abs(high[1]-2.857)>.004 || low[1] > .0001) issues.add('contact or lifting lug height')
  if(Math.abs(high[2]-3.215)>.002 || Math.abs(low[2]+3.215)>.002 || high[0]<1.115||low[0]>-1.115)
    issues.add('measured body extents')
  for(let i=0,k=0;i<idx.length;i+=3) {
    while(k+1<parts.length && idx[i]>=parts[k].end) k++
    const [a,b,c] = idx.slice(i,i+3).map(j => at(p,j))
    const m = cross(sub(b,a),sub(c,a)), len = Math.hypot(...m)
    if (!(len > 1e-11) || idx.slice(i,i+3).some(j => dot(m,at(n,j)) > -len*.501)) bad.add(ref(parts[k]))
  }
  for (let i=0;i<uv.length/2;i++) {
    const k = Math.floor((-4 - uv[2*i+1])*.5)
    if (k===3) glass.push(i)
    else if (k===5 || k===6 || k===9) lenses[k===9 ? 2 : k-5].push(at(p,i))
  }
  if (glass.length < 20 || !glass.some(i=>uv[i*2]<0)||!glass.some(i=>uv[i*2]>0)) issues.add('missing glazing')
  if (glass.some(i=>Math.floor((Math.abs(uv[2*i])-.25)*32)!==id)) issues.add('wrong optical channel')
  const bare=new Works()
  coachPanels(vehicle(bare,theme,id,+mode),slot)
  const moving=[]
  for (const q of [-1,1]) for (const z of [f,a]) for (const band of [z>0 ? 0 : 1,2]) {
    if (!lenses[band].some(([u,v,j])=>Math.abs(u-q*x)<.32 && Math.abs(v-y)<.14 && Math.abs(j-z)<.0001))
      issues.add('missing lens '+fmt([q,z,band]))
  }
  for (const z of axles[id]) for (const q of [-1,1]) {
    const wheel = kit.uniforms.filter(([a,b,g,u]) => Math.abs(g+32+z)<1e-7 && Math.abs(u-r*.25)<1e-7 && q*p[3*a]>0)
    if (wheel.length!==1) { issues.add('wheel group '+fmt([q,z])); continue }
    const [first,end] = wheel[0]
    const d = [Infinity,Infinity,Infinity], e = d.map(x=>-x)
    for(let i=first;i<end;i++) for(let j=0;j<3;j++) {
      d[j]=Math.min(d[j],p[3*i+j])
      e[j]=Math.max(e[j],p[3*i+j])
    }
    // Test every spin phase and all swivel angles up to the steering
    // stop. A rolling vertex sweeps a circle of radius rho in its YZ plane.
    let swept = 0, roll = 0, arch = 0
    for (let i=first;i<end;i++) {
      const dx = Math.abs(p[3*i]-q*track), rho = Math.hypot(p[3*i+1]-r,p[3*i+2]-z)
      const angle = Math.min(steerLock,Math.atan2(rho,dx))
      swept = Math.max(swept,track+dx*Math.cos(angle)+rho*Math.sin(angle))
      roll = Math.max(roll,rho)
      arch = Math.max(arch,Math.hypot(dx,rho))
    }
    moving.push({center:[q*track,r,z],radius:arch})
    if (swept>w*.5+.0001 || roll>r+.0001) issues.add('steering envelope '+fmt([q,z,swept,roll]))
    if(Math.abs((d[0]+e[0])*.5-q*track)>.01 || Math.abs(d[1])>.0001 || Math.abs(e[1]-2*r)>.0001 ||
        Math.abs(d[2]-z+r)>.0001 || Math.abs(e[2]-z-r)>.0001) issues.add('wheel fit '+fmt([q,z,...d,...e]))
  }
  const d=checkArcs(bare.g,moving)
  if(!(d>.007))issues.add('steering clearance '+d)
  checkLight(g,lamps[id],issues)
  for(const q of [-1,1]){
    const y=h82Badge(q)
    for(const u of [-.099,0,.099])for(const dv of [-.043,.043]){
      const face=datum(bare.g,u,y+dv,q)
      if(Math.abs(face-3.177)>.0001)issues.add('badge '+fmt([u,y+dv,q,face]))
    }
  }
  checkDistinct(theme,slot,+mode,g,issues)
  checkPlate(g,issues)
  checkStation(g,issues)
  stationDetail(g,+mode,issues)
  const cap=[7800,33500,77500][+mode]
  if(g.idx.length/3>cap)issues.add('triangle budget '+g.idx.length/3+' / '+cap)
  if(sheet&&+mode===2){
    await plate(g,plates.get(theme),ids.indexOf(slot),spec[id])
    await plate(g,shoulders.get(theme),ids.indexOf(slot),spec[id],true)
  }
  const overlaps=skins(g,parts), loose=islands(g,parts)
  const detached=loose.map(v=>v.length+' '+v.slice(0,3).map(ref).join(' '))
  console.log(name,'gauge',id, 'bounds', fmt(low), fmt(high), 'tri', idx.length/3, 'glass', glass.length/4,'body gap',+d.toFixed(4),
    'flags', issues.size, 'wind', bad.size, 'overlap', overlaps.length, 'loose', loose.length)
  for (const [key,list] of [['fit',[...issues]], ['winding',[...bad]], ['overlap',overlaps], ['joint',detached]]) {
    for (const hit of list.slice(0,limit)) console.log(name,key,hit)
  }
  failures += +(issues.size+bad.size+overlaps.length+loose.length>0)
  seen++
}
for(const [theme,tiles] of plates)if(sheet&&tiles.length){
  const create={width:3*(W+gap)-gap,height:ids.length*(H+gap)-gap,channels:3,background:'#212d31'}
  await sharp({create}).composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('trunnion-'+theme+'.jpg')
  await sharp({create}).composite(shoulders.get(theme)).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('trunnion-close-'+theme+'.jpg')
}
console.log('surveys',seen,'problems',failures,'rays',rays,'arcs',arcs,'min gap',minDistance)
if (failures && process.env.STRICT!=='0') process.exitCode=1

// Minimum distance to every custom skin against the sphere swept by
// every submitted wheel vertex, all spin angles and both steering locks.
function separation(a,b,c){
  const ab=sub(b,a),ac=sub(c,a),n=cross(ab,ac)
  const bc=sub(c,b),ca=sub(a,c)
  if(dot(cross(ab,a),n)<=0&&dot(cross(bc,b),n)<=0&&dot(cross(ca,c),n)<=0)
    return Math.abs(dot(n,a))/Math.hypot(...n)
  let d=Infinity
  for(const [p,v] of [[a,ab],[b,bc],[c,ca]]){
    const t=Math.max(0,Math.min(1,-dot(p,v)/dot(v,v)))
    d=Math.min(d,Math.hypot(...p.map((x,i)=>x+t*v[i])))
  }
  return d
}
function checkArcs(g,moving){
  let d=Infinity
  for(const {center,radius} of moving){
    arcs++
    for(let i=0;i<g.idx.length;i+=3){
      const tri=g.idx.slice(i,i+3).map(j=>sub(at(g.pos,j),center))
      d=Math.min(d,separation(...tri)-radius)
    }
  }
  if(!Number.isFinite(d))throw Error('invalid sweep')
  minDistance=Math.min(d,minDistance)
  return d
}

// The full emitting surfaces must remain visible from both approach lanes.
function checkLight(g,[,h,front,rear],issues){
  for(const [q,z] of [front,rear].entries()){
    const points=[],end=[]
    for(let i=0;i<g.idx.length;i+=3){
      const tri=g.idx.slice(i,i+3).map(j=>at(g.pos,j)),[a,b,c]=tri
      const band=Math.floor((-4-g.uv[2*g.idx[i]+1])*.5)
      if(tri.some(p=>Math.sign(z)*(p[2]-z)>.000001))
        end.push({a,u:sub(b,a),v:sub(c,a)})
      if(![5+q,9].includes(band)||tri.some(p=>Math.abs(p[2]-z)>.00001||Math.abs(p[1]-h)>.23))continue
      const center=a.map((x,k)=>(x+b[k]+c[k])/3)
      points.push(center,...tri.map(p=>p.map((v,k)=>.83*v+.17*center[k])))
    }
    if(points.length<4)issues.add('missing lens '+q)
    for(const x of [-8,-3.8,0,3.8,8])for(const y of [.61,1.58,2.41])for(const t of points){
      rays++
      const eye=[x,y,z+Math.sign(z)*5.67],ray=sub(t,eye)
      for(const {a,u,v} of end){
        const p=cross(ray,v),det=dot(p,u)
        if(Math.abs(det)<1e-14)continue
        const s=sub(eye,a),q=cross(s,u)
        const e=dot(s,p)/det,f=dot(ray,q)/det,k=dot(v,q)/det
        if(e>=0&&f>=0&&e+f<=1&&k>0&&k<.9999998)issues.add('blocked lamp '+fmt(t)+' by '+fmt(a))
      }
    }
  }
}

function datum(g,x,y,s,cut=1.72) {
  let depth=-Infinity
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(j=>at(g.pos,j))
    if(Math.max(a[2]*s,b[2]*s,c[2]*s)<cut)continue
    const e=sub(b,a),f=sub(c,a),k=e[0]*f[1]-f[0]*e[1]
    if(Math.abs(k)<1e-9)continue
    const u=((x-a[0])*f[1]-(y-a[1])*f[0])/k
    const v=((y-a[1])*e[0]-(x-a[0])*e[1])/k
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)depth=Math.max(depth,s*(a[2]+u*e[2]+v*f[2]))
  }
  return depth
}
// Follow the actual circular bearing from the exposed intake to the
// far compressor cone. The hard stop and the cab are beyond z .49.
// A single-sided outer jacket is invisible from the intake. Shoot
// through the actual vane gaps from each rear quarter and keep only
// front-facing metal between the flange and the delivery cone.
function fanReturn(g,issues){
  for(const [dx,dy] of [[.319,.212],[-.319,.212],[.296,-.147],[-.296,-.147]]){
    const samples=[]
    for(let i=0;i<18;i++)for(const r of [.287,.472,.533]){
      const a=(i+.213)*Math.PI/9
      samples.push([r*Math.cos(a),r*Math.sin(a),false])
    }
    const project=i=>{
      const x=g.pos[3*i],y=g.pos[3*i+1]-1.989,z=g.pos[3*i+2]
      return [x+dx*(z+3.021),y+dy*(z+3.021),z]
    }
    rays+=samples.length
    for(let i=0;i<g.idx.length;i+=3){
      const a=project(g.idx[i]),b=project(g.idx[i+1]),c=project(g.idx[i+2])
      if(Math.min(a[2],b[2],c[2])>.49||Math.max(a[2],b[2],c[2])< -3.021)continue
      if(Math.min(a[0],b[0],c[0])>.535||Math.max(a[0],b[0],c[0])<-.535||
         Math.min(a[1],b[1],c[1])>.535||Math.max(a[1],b[1],c[1])<-.535)continue
      const e=sub(b,a),f=sub(c,a),k=e[0]*f[1]-f[0]*e[1]
      if(k<1.e-10)continue
      for(const point of samples)if(!point[2]){
        const x=point[0]-a[0],y=point[1]-a[1]
        const u=(x*f[1]-y*f[0])/k,v=(e[0]*y-e[1]*x)/k
        const z=a[2]+u*e[2]+v*f[2]
        if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001&&z>=-3.021&&z<.49)point[2]=true
      }
    }
    const misses=samples.filter(p=>!p[2])
    if(misses.length)issues.add('open liner '+fmt([dx,dy,misses.length,...misses[0].slice(0,2)]))
  }
}
function checkStation(g,issues){
  fanReturn(g,issues)
  for(let i=0;i<12;i++){
    const a=(i+.137)*Math.PI/6
    const hit=r=>datum(g,r*Math.cos(a),1.989+r*Math.sin(a),-1,-.49)
    for(const r of [0,.094,.144]){
      const k=hit(r)
      rays++
      if(Number.isFinite(k))issues.add('blocked hollow shaft '+fmt([i,r,k]))
    }
    for(const r of [.191,.65]){
      const k=hit(r)
      rays++
      if(!(k>2.90&&k<3.05))issues.add('displaced inlet or journal '+fmt([i,r,k]))
    }
  }
}

// Find the nearest member of the real assembled draw from the rear or
// either side. Use material plus UV bands. Masked or buried posters
// should never pass just because their vertices are present somewhere.
function chart(g,axis,sign,u,v){
  const [i,j]=axis===2?[0,1]:[2,1]
  let z=-Infinity,stock=-1,band=-1,exposed=0
  rays++
  const p=g.pos
  for(let n=0;n<g.idx.length;n+=3){
    const a=3*g.idx[n],b=3*g.idx[n+1],c=3*g.idx[n+2]
    if(Math.max(p[a+i],p[b+i],p[c+i])<u||Math.min(p[a+i],p[b+i],p[c+i])>u||
       Math.max(p[a+j],p[b+j],p[c+j])<v||Math.min(p[a+j],p[b+j],p[c+j])>v)continue
    const x=u-p[a+i],y=v-p[a+j],ux=p[b+i]-p[a+i],uy=p[b+j]-p[a+j],
      vx=p[c+i]-p[a+i],vy=p[c+j]-p[a+j]
    const det=ux*vy-uy*vx
    if(Math.abs(det)<1e-9)continue
    const r=(x*vy-y*vx)/det,s=(y*ux-x*uy)/det
    if(r<-.0000001||s<-.0000001||s+r>1.0000001)continue
    const d=sign*((1-r-s)*p[a+axis]+r*p[b+axis]+s*p[c+axis])
    if(d<=z)continue
    z=d
    const k=2*g.idx[n]+1
    stock=g.finish[k]
    band=Math.floor((-4-g.uv[k])*.5)
    exposed=sign*g.norm[a+axis]
  }
  return [z,stock,band,exposed]
}
function stationDetail(g,detail,issues){
  const face=(x,y,d,layer=-1,coat=-2)=>{
    const [z,m,k,n]=chart(g,2,-1,x,y)
    if(Math.abs(z-d)>.0001||n<.99||(layer>=0&&m!==layer)||k!==coat)
      issues.add('rear chart '+fmt([x,y,z,m,k,n]))
  }
  // The exposed portion of the actual registration and chevron fields,
  // clear of the turned-down hem. Check stop and turn as separate wires.
  for(const x of [-.216,-.129,-.045,0,.045,.129,.216])for(const v of [-.081,0,.081])
    face(x,.498+v,3.18,72)
  for(const q of [-1,1]){
    for(const x of [-.145,-.063,0,.063,.145])for(const v of [-.059,0,.059])
      face(q*(.834+x),.456+v,3.196,72)
    for(const h of [.658,.68,.693])face(q*.726,h,3.215,-1,6)
    face(q*.929,.691,3.215,-1,9)
    face(q*.901,.984,3.199,-1,6)
    for(const z of [-2.811,.305])for(const u of [-.042,0,.042]){
      const [x,m,k,n]=chart(g,0,q,z+u,1.182)
      if(Math.abs(x-1.138)>.0001||k!==4||n<.99)issues.add('rail marker '+fmt([q,z,u,x,m,k,n]))
    }
    for(const t of [.151,.247,.386,.499,.605,.711,.825]){
      const a=.921+.127*t,y=1.952-.587*t,z=-.228-2.106*t
      const [x,m]=chart(g,0,q,z,y)
      if(!(x-a>.011&&x-a<.019&&m===65))issues.add('rope run '+fmt([q,t,z,x,a,m]))
      // The wire is suspended over open air and the label remains free.
      if(t>.2&&t<.8){
        for(const h of [y-.051,y+.051]){
          const [u]=chart(g,0,q,z,h)
          if(u>a-.021)issues.add('restraint blocked '+fmt([q,z,h,u]))
        }
      }
    }
  }
  if(detail){
    let points=0
    for(let j=0;j<g.pos.length/3;j++){
      const i=j*3
      if(g.pos[i+2]< -3.177&&g.pos[i+1]>.58&&g.pos[i+1]<.602&&Math.abs(g.pos[i])<.224&&
        g.norm[i+1]<-.97&&Math.floor((-4-g.uv[j*2+1])*.5)===5)points++
    }
    if(points!==8)issues.add('two downward plate lamps '+points)
  }
  // Payload remains entirely passive. The optical returns should come
  // from the curved tools and machined laminations, not lit geometry.
  let turned=0,satin=0
  for(let j=0;j<g.pos.length/3;j++){
    if(g.pos[j*3+2]>-2.72||g.pos[j*3+1]<1.226)continue
    const k=Math.floor((-4-g.uv[j*2+1])*.5)
    if(k>=4&&k<=9)issues.add('lit compressor')
    if(g.finish[j*2+1]===66)turned++
    if(g.finish[j*2+1]===65)satin++
  }
  if(turned<20||satin<100)issues.add('missing machined inlet '+fmt([turned,satin]))
}

function checkPlate(g,issues){
  for(const x of [-.055,-.025,0,.025,.055])for(const y of [.458,.498,.538]){
    const edge=datum(g,x,y,-1)
    if(Math.abs(edge-3.18)>.0001)issues.add('dynamic tag hidden '+fmt([x,y,edge]))
  }
}
function checkDistinct(theme,slot,mode,g,issues){
  // Conservative side elevations sampled through individual fabricated
  // edges. Compare the same body across exchanges and adjacent bodies at
  // equal distance, independent of the colour table.
  // Sample from the tailgate to the nose on this 6.44 m gauge.
  const span=spec[chassis(slot)][0]/2-.045,levels=Array(Math.floor(40*span)+1).fill(0)
  for(let i=0;i<g.idx.length;i+=3){
    const p=g.idx.slice(i,i+3).map(j=>at(g.pos,j))
    for(let j=0;j<3;j++){
      const a=p[j],b=p[(j+1)%3]
      if(Math.abs(a[2]-b[2])<1e-8)continue
      const lo=Math.max(0,Math.ceil((Math.min(a[2],b[2])+span)*20))
      const hi=Math.min(levels.length-1,Math.floor((Math.max(a[2],b[2])+span)*20))
      for(let k=lo;k<=hi;k++){
        const h=a[1]+(b[1]-a[1])*(k*.05-span-a[2])/(b[2]-a[2])
        levels[k]=Math.max(levels[k],h)
      }
    }
  }
  const key=theme+'/'+slot+'/'+mode
  for(const [other,values] of distinct){
    const [place,id,lod]=other.split('/')
    if(theme!==place || (slot!==+id&&mode!==+lod))continue
    const dx=values.map((v,i)=>Math.abs(levels[i]-v))
    const err=dx.reduce((a,c)=>a+c)/dx.length,worst=Math.max(...dx)
    if(slot===+id?(err>.026||worst>.19):err<.036)
      {
        const k=dx.indexOf(worst)
        issues.add('side profile '+key+' vs '+other+' '+fmt([err,worst])+' at z,y,lod-y '+fmt([k*.05-span,levels[k],values[k]]))
      }
  }
  if(levels.some(v=>v<.51))issues.add('void in body '+key)
  distinct.set(key,levels)
}

function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=point(g.norm,i),view=-dot(n,f)
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]+.32*n[2])+.28*Math.max(0,view)
      return g.tint.slice(i*4,i*4+3).map(v=>amount*v*255)
    })
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z>=depth[j])continue
      depth[j]=z
      for(let c=0;c<3;c++)data[3*j+c]=Math.min(255,Math.round(rgb[0][c]*(1-i-k)+rgb[1][c]*i+rgb[2][c]*k))
    }
  }
  for(let k=0;k<depth.length;k++)if(Number.isFinite(depth[k])){
    let ao=0
    for(const j of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

async function plate(g,tiles,row,[l,,h],close=false){
  h=2.857
  const radius=l*.961,aim=[0,h*.48,0]
  const views=close?[
    [[.726,2.388,-6.137],[0,1.947,-2.63],.971],
    [[-.851,1.313,-5.872],[0,.779,-3.1],1.097],
    [[4.713,2.332,-.587],[.58,1.739,-1.019],.959]
  ]:[[[1.12*radius,1.06*h,radius],aim,.865],[[-.987*radius,1.86*h,-1.117*radius],aim,.927],[[-1.512*radius,.722*h,-.382*radius],aim,.945]]
  for(const [col,[from,target,f]] of views.entries()){
    const {data}=image(g,from,target,f,W*2,H*2)
    const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:col*(W+gap),top:row*(H+gap)})
  }
}
