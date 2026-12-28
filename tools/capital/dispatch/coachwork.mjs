// Node 24, checkout root. Positional draw slots 6..9. SHEET=1 emits
// neutral three-angle views, with production meshes and optical slots.
import { createRequire } from 'node:module'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { skins } from '../terrace/skins.mjs'

const { fleet, spec, axles, rolling, lamps } = await library('../urban/fleet.ts')
const { chassis, coachSlot, coachworks } = await library('mobility/workshop/identity.ts')
const { bodywork } = await library('mobility/workshop/index.ts')
const { vehicle } = await library('../urban/fleet/schedule.ts')
const { cross, sub, dot, unit } = await library('../vessel/geometry.ts')
const { steerLock } = await library('../motorpool/chassis.ts')
const at = (p, i) => p.slice(3 * i, 3 * i + 3)
const fmt = v => v.map(x => +x.toFixed(5)).join(',')
const ref = p => p.method + '(' + fmt(p.low.map((x,i) => (x + p.high[i]) / 2)) + ')'
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : coachworks.map((_,i) => i+6)
const themes = (process.env.THEMES ?? 'alpine,ice,badlands').split(',')
const limit = +(process.env.LIMIT ?? 30)
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
const point=at
const W=790,H=486,gap=5
let seen = 0, failures = 0, rays=0, arcs=0, minDistance=Infinity
const plates=new Map(themes.map(t=>[t,[]]))
for (const theme of themes) for (const slot of ids) for (const mode of process.env.DETAIL ?? '012') {
  const id=chassis(slot)
  if(!coachworks[slot-6]||!Array.from({length:230},(_,k)=>k+1).some(k=>coachSlot(id,k)===slot))throw Error('unbound model '+slot)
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
  if (h - high[1] > .08 || low[1] > .0001) issues.add('contact or height')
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
  bodywork(vehicle(bare,theme,id,+mode))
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
  if(sheet&&+mode===2)await plate(g,plates.get(theme),ids.indexOf(slot),spec[id])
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
  await sharp({create}).composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('coachwork-'+theme+'.jpg')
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

async function plate(g,tiles,row,[l,,h]){
  const radius=l*.955,aim=[0,h*.48,0]
  for(const [col,[x,y,z,f]] of [[1.12,1.06,1,.865],[1.19,1.57,-1,.927],[-1.41,.878,-.32,.945]].entries()){
    const {data}=image(g,[x*radius,y*h,z*radius],aim,f,W*2,H*2)
    const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:col*(W+gap),top:row*(H+gap)})
  }
}
