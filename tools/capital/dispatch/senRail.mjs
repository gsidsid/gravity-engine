// Node 24, checkout root. SEN Sumi 4.42 m form on an unchanged 4.9 m reservation. SHEET=1 emits
// neutral three-angle views, with production meshes and optical slots.
import { createRequire } from 'node:module'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { skins } from '../terrace/skins.mjs'

const { fleet, spec, axles, rolling } = await library('../urban/fleet.ts')
const { chassis, coachSlot, coachworks } = await library('mobility/workshop/identity.ts')
const { coachPanels } = await library('mobility/workshop/marqueModels.ts')
const { coupeBadge,coupeLamps,coupeHeight,coupeHalf } = await library('mobility/workshop/coupePlan.ts')
const { vehicle } = await library('../urban/fleet/schedule.ts')
const { cross, sub, dot, unit } = await library('../vessel/geometry.ts')
const { steerLock } = await library('../motorpool/chassis.ts')
const at = (p, i) => p.slice(3 * i, 3 * i + 3)
const fmt = v => v.map(x => +x.toFixed(5)).join(',')
const ref = p => p.method + '(' + fmt(p.low.map((x,i) => (x + p.high[i]) / 2)) + ')'
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [17]
const themes = (process.env.THEMES ?? 'alpine,ice,badlands').split(',')
const limit = +(process.env.LIMIT ?? 70)
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
const point=at
const W=790,H=486,gap=5
let seen = 0, failures = 0, rays=0, arcs=0, minDistance=Infinity
const counts=[]
for(let id=0;id<6;id++){
  const bin={}
  for(let k=1;k<=230;k++){
    const n=coachSlot(id,k,true)
    const local=coachSlot(id,k)
    const unit=Math.imul(k+47*id,0x9e3779b1)>>>27
    if(id===3 ? local!==(unit<14?8:3) : id===0 ? local!==(unit<13?10:0) : local!==n)throw Error('displaced street service')
    if((n===17)!==(id===0&&unit<2)||local===17)throw Error('unlicensed road assignment')
    if((n===14)!==(id===1&&unit>=14&&unit<20))throw Error('misassigned courier')
    if(id===1&&unit>=20&&n!==1)throw Error('lost sweeper')
    if((n===15)!==(id===3&&unit<3))throw Error('duty escaped express crew')
    if((n===16)!==(id===5&&unit>=27))throw Error('carrier outside ordinary freight')
    if(n===13 && (id!==3||local!==3))throw Error('unexpected new duty')
    if(n<0||n>=6+coachworks.length||chassis(n)!==id||(n>=6&&coachSlot(n,k)!==n))throw Error('slot error '+[id,k,n])
    bin[n]=1+(bin[n]??0)
  }
  counts.push(bin)
}
for(const id of [0,4,6,7,8,9,10,11,12,13,14])if(!(counts[chassis(id)][id]>=31))throw Error('starved body '+id)
if(counts[3][15]<18||counts[3][15]>26||counts[3][8]<72)throw Error('unbalanced rescue allocation')
if(counts[5][16]<31||counts[5][16]>40||counts[5][5]<185)throw Error('unbalanced freight allocation')
if(counts[0][17]<11||counts[0][17]>18||counts[0][0]<130||counts[0][10]<70)throw Error('unbalanced compact duty')
console.log('express slots',JSON.stringify(counts))
const distinct=new Map()
const plates=new Map(themes.map(t=>[t,[]])),shoulders=new Map(themes.map(t=>[t,[]]))
for (const theme of themes) for (const slot of ids) for (const mode of process.env.DETAIL ?? '012') {
  const id=chassis(slot)
  if(!coachworks[slot-6]||!Array.from({length:230},(_,k)=>k+1).some(k=>coachSlot(id,k,true)===slot))throw Error('unbound model '+slot)
  const [l,w,h] = spec[id], [r,track] = rolling[id], [x,y,f,a] = coupeLamps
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
  if (Math.abs(high[1]-coupeHeight)>.004 || low[1] > .0001) issues.add('contact or double drawn roof height')
  if(Math.abs(high[2]-f)>.002 || Math.abs(low[2]-a)>.002 || high[0]<.944||low[0]>-.944)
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
  // Compare aperture midpoints across the car. Rounded guide ends and
  // tapered glass are allowed. A frowning arc, a wrap onto the flank or
  // an indicator that sags relative to its adjacent blade is not.
  for(const q of [-1,1]){
    for(const [band,z,lo,hi,span,min,above] of [
      [0,f,.55,.67,.36,.306,.67],[1,a,.67,.75,.48,.171,.655],
      [1,a,.58,.64,.428,.356,.79],[2,f,.57,.63,.033,.682,.722],[2,a,.67,.75,.104,.68,.79]]){
      const a0=new Map()
      for(const [X,Y,Z] of lenses[band]){
        if(q*X<0||Math.sign(Z)!==Math.sign(z)||Y<lo||Y>hi)continue
        if(Math.abs(Z-z)>.0005||q*X>above+.0001||q*X<min-.0001)issues.add("lamp left rear elevation "+fmt([q,X,Y,Z]))
        const u=q*X
        if(!a0.has(u))a0.set(u,[])
        a0.get(u).push(Y)
      }
      const trace=[...a0].sort((a,b)=>a[0]-b[0]).map(([x,y])=>[x,(Math.max(...y)+Math.min(...y))/2])
      if(trace.length<2||trace.at(-1)[0]-trace[0][0]<span)issues.add('missing guide length '+fmt([band,z,lo]))
      for(let j=1;j<trace.length;j++){
        if(trace[j][1]+.00005<trace[j-1][1]||Math.abs(trace[j][1]-trace[0][1])>.0017)
          issues.add('falling light at '+fmt([q,z,band,...trace[j]]))
      }
    }
  }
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
  checkLight(g,coupeLamps,issues)
  for(const q of [-1,1]){
    const y=coupeBadge(q)
    for(const u of [-.099,0,.099])for(const dv of [-.043,.043]){
      const face=datum(bare.g,u,y+dv,q)
      if(Math.abs(face-(q>0?2.182:2.178))>.0001)issues.add('badge '+fmt([u,y+dv,q,face]))
    }
  }
  const sibling=new Works()
  fleet(sibling,theme,10,+mode)
  checkDistinct(theme,10,+mode,sibling.g,issues)
  checkDistinct(theme,slot,+mode,g,issues)
  checkPlate(g,issues)
  checkStation(g,+mode,issues)
  const cap=[6000,26000,62000][+mode]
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
  await sharp({create}).composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('coupe-'+theme+'.jpg')
  await sharp({create}).composite(shoulders.get(theme)).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('coupe-close-'+theme+'.jpg')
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

function datum(g,x,y,s) {
  let depth=-Infinity
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(j=>at(g.pos,j))
    if(Math.max(a[2]*s,b[2]*s,c[2]*s)<1.72)continue
    const e=sub(b,a),f=sub(c,a),k=e[0]*f[1]-f[0]*e[1]
    if(Math.abs(k)<1e-9)continue
    const u=((x-a[0])*f[1]-(y-a[1])*f[0])/k
    const v=((y-a[1])*e[0]-(x-a[0])*e[1])/k
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)depth=Math.max(depth,s*(a[2]+u*e[2]+v*f[2]))
  }
  return depth
}
// The sky must never be visible through a wheel arch. Sample both
// broadside views just above the actual rolling/turning envelopes.
// Probe the three narrow vanes separately to catch bumper occlusion.
function checkStation(g,lod,issues){
  const [radius]=rolling[0]
  for(const axle of axles[0])for(const dz of [-.233,-.117,0,.126,.237]){
    const z=axle+dz,y=radius+Math.sqrt(radius*radius-dz*dz)+.024
    const side=[-Infinity,-Infinity]
    for(let i=0;i<g.idx.length;i+=3){
      const [p,q,r]=g.idx.slice(i,i+3).map(j=>at(g.pos,j))
      const a=sub(q,p),b=sub(r,p),k=a[1]*b[2]-a[2]*b[1]
      if(Math.abs(k)<1.e-9)continue
      const u=((y-p[1])*b[2]-(z-p[2])*b[1])/k,v=((z-p[2])*a[1]-(y-p[1])*a[2])/k
      if(u<-.0001||v<-.0001||u+v>1.0001)continue
      const x=p[0]+u*a[0]+v*b[0]
      side[0]=Math.max(side[0],-x);side[1]=Math.max(side[1],x)
    }
    if(!side.every(x=>x>.31&&x<.5))issues.add('tub closure '+fmt([y,z,...side]))
  }
  if(lod)for(const x of [-.37,-.22,.22,.37]){
    for(const y of [.269,.318,.36]){
      const z=datum(g,x,y,1)
      if(!(z>2.124&&z<2.18))issues.add('radiator depth '+fmt([x,y,z]))
    }
  }
}
function checkPlate(g,issues){
  for(const x of [-.055,-.025,0,.025,.055])for(const y of [.412,.452,.492]){
    const edge=datum(g,x,y,-1)
    if(Math.abs(edge-2.176)>.0001)issues.add('dynamic tag hidden '+fmt([x,y,edge]))
  }
}
function checkDistinct(theme,slot,mode,g,issues){
  // Conservative side elevations sampled through individual fabricated
  // edges. Compare the same body across exchanges and adjacent bodies at
  // equal distance, independent of the colour table.
  // Sample from the tailgate to the nose on this common 4.42 m span.
  const span=coupeHalf-.095,levels=Array(Math.floor(40*span)+1).fill(0)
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
      issues.add('side profile '+key+' vs '+other+' '+fmt([err,worst]))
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
  l=coupeHalf*2;h=coupeHeight
  const radius=l*.961,aim=[0,h*.48,0]
  const views=close?[
    [[2.637,1.386,-4.939],[0,.655,-.73],.847],
    [[0,1.131,-5.113],[0,.665,-1.851],.735],
    [[0,.861,4.935],[0,.594,1.822],.765]
  ]:[[[1.12*radius,1.06*h,radius],aim,.865],[[-.987*radius,1.86*h,-1.117*radius],aim,.927],[[-1.512*radius,.722*h,-.382*radius],aim,.945]]
  for(const [col,[from,target,f]] of views.entries()){
    const {data}=image(g,from,target,f,W*2,H*2)
    const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:col*(W+gap),top:row*(H+gap)})
  }
}
