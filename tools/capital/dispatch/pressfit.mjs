// Hosted geometry-only complement to hardseats and roadpress.
// Measure the active exterior hardware triangle by triangle against all
// wheel rotations, including the inside of the steered shoulder. Also
// compare the opaque cab shader's glass planes to the actual UV vertices.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
const { fleet, spec } = await library('../urban/fleet.ts')
const { vehicle, sides } = await library('../urban/fleet/schedule.ts')
const { steerLock } = await library('../motorpool/chassis.ts')
const { gauge } = await library('mobility/heavy/chassis.ts')
const { roadGlass } = await library('mobility/motor/roadGlass.ts')
const { chariotFrame } = await library('mobility/motor/chariot.ts')
const { tramFrame } = await library('mobility/motor/tram.ts')
const { estateFrame } = await library('mobility/motor/estate.ts')
const { tractionFloor } = await library('mobility/motor/pressworkFloor.ts')
const { hail, haunch, windChannel } = await library('mobility/motor/pressworkHire.ts')
const { headsign, stack, shuttleSill } = await library('mobility/motor/pressworkTram.ts')
const { estateHardware, landau, prow } = await library('mobility/motor/pressworkEstate.ts')
const { splash, equalizer } = await library('mobility/heavy/pressworkAxles.ts')
const { airDam, coldSpine, tailgate, tractorRack } = await library('mobility/heavy/pressworkCargo.ts')
const { horn } = await library('mobility/heavy/pressworkBumper.ts')
const frames = {0:chariotFrame,3:tramFrame,4:estateFrame}
const themes = (process.env.THEMES || 'alpine,ice,badlands').split(',')
const ids = process.argv.length>2 ? process.argv.slice(2).map(Number) : spec.map((_,i)=>i)
const mm = x => +(1000*x).toFixed(2)
const plus = (a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]]
const diff = (a,b)=>plus(a,b,-1)
const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const vec = (g,i)=>g.pos.slice(3*i,3*i+3)
const cos=Math.cos(steerLock),sin=Math.sin(steerLock)

// Squared distance from the wheel pivot to a clipped convex polygon.
// Test the interior as well as every edge to catch large floor sheets.
function nearest(poly){
  const a=poly[0]
  let min=Infinity
  for(let i=0;i<poly.length;i++){
    const b=poly[i],c=poly[(i+1)%poly.length]
    const v=diff(c,b),t=Math.max(0,Math.min(1,-dot(v,b)/Math.max(1e-14,dot(v,v))))
    const p=plus(b,v,t)
    min=Math.min(min,dot(p,p))
    if(i<1||i+1===poly.length)continue
    const u=diff(b,a),w=diff(c,a)
    const aa=dot(u,u),ab=dot(u,w),bb=dot(w,w),d=aa*bb-ab*ab
    if(d<1e-16)continue
    const x=(-dot(a,u)*bb+dot(a,w)*ab)/d,y=(-dot(a,w)*aa+dot(a,u)*ab)/d
    if(x>=0&&y>=0&&x+y<=1){
      const hit=plus(plus(a,u,x),w,y)
      min=Math.min(min,dot(hit,hit))
    }
  }
  return Math.sqrt(min)
}
function clip(poly,n,h){
  const out=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length]
    const u=dot(a,n)-h,v=dot(b,n)-h
    if(u<=0)out.push(a)
    if((u<=0)!==(v<=0))out.push(plus(a,diff(b,a),u/(u-v)))
  }
  return out
}

// A point inside the rotating rigid tyre obeys BOTH the swept sphere
// bound and |x| cos(lock) - |z| sin(lock) <= max axial displacement.
// Split the two half-spaces at z=0 and clip each *whole* triangle.
// Expand by 7 mm to cover all steering directions, not sampled poses.
function steer(car,g,b,name){
  let gap=Infinity,examined=0
  const margin=.007
  for(const z of b.axles)for(const s of sides){
    const p=[s*b.track,b.r,z]
    const [[from,end]]=car.uniforms.filter(([i,,v,u])=>s*car.g.pos[3*i]>0&&Math.abs(v+32+z)<1e-6&&Math.abs(u-b.r*.25)<1e-6)
    let half=0,radius=0
    for(let i=from;i<end;i++){
      const v=diff(vec(car.g,i),p)
      half=Math.max(half,Math.abs(v[0]))
      radius=Math.max(radius,Math.hypot(...v))
    }
    const lim=radius+.12
    for(let i=0;i<g.idx.length;i+=3){
      const tri=[0,1,2].map(k=>diff(vec(g,g.idx[i+k]),p))
      if([0,1,2].some(k=>tri.every(v=>v[k]>lim)||tri.every(v=>v[k]<-lim)))continue
      for(const q of sides){
        let poly=clip(tri,[0,0,-q],0)
        for(const j of sides)poly=clip(poly,[j*cos,0,-q*sin],half+margin)
        if(!poly.length)continue
        const d=nearest(poly)-radius
        examined++
        if(d<margin&&d<gap)console.log(name,'tire clearance',s,z,i/3,mm(d),tri.map(v=>v.map(mm)))
        gap=Math.min(gap,d)
      }
    }
  }
  assert.ok(gap>=margin,name+' external hardware entered the wheel sweep')
  return {gap:Number.isFinite(gap)?mm(gap):'>120',examined}
}
function windshield(car,b,name){
  if(frames[b.model])return {}
  const block=roadGlass.split('if(job=='+b.model+'){')[1].split('}')[0]
  const read=k=>block.split(k+'=vec4(')[1].split(')')[0].split(',').map(Number)
  const [sill,head,width,narrow]=read('sash'),[rear,nose,back,front]=read('ends')
  const x0=block.includes('offsetX=')?Number(block.split('offsetX=')[1].split(';')[0]):0
  const { uv }=car.g
  const count=[0,0,0,0]
  const target=b.mid?.036:.035
  let worst=0
  for(let i=0;i<uv.length/2;i++){
    const u=uv[2*i],v=uv[2*i+1]
    if(Math.floor((-4-v)*.5)!==3||Math.floor((Math.abs(u)-.25)*32)!==b.model)continue
    const [x,y,z]=vec(car.g,i),span=head-sill,k=(y-sill)/span
    const side=u<0,forward=z>(rear+nose)*.5
    const rake=side?narrow:forward?nose-front:back-rear
    const depth=side?width-k*narrow-Math.abs(x-x0):forward?nose-z-k*rake:z-rear-k*rake
    const error=Math.abs(depth/Math.hypot(1,rake/span)-target)
    worst=Math.max(worst,error)
    count[side?x>x0?0:1:forward?2:3]++
  }
  assert.ok(count[0]>=16&&count[1]>=16&&count[2]>=16&&(b.model===5?count[3]===0:count[3]>=8),name+' cab pane count '+count)
  assert.ok(worst<.00025,name+' glass mismatch '+mm(worst)+' mm')
  return {panes:count.map(x=>x/8),glassMismatch:mm(worst)}
}
function exterior(b){
  const f=frames[b.model]
  if(f)tractionFloor(b,Math.min(-b.axles[0],b.axles[1])-f.arch-f.welt)
  else{
    const {wing,arch,spring}=gauge(b)
    for(const s of sides){
      for(const z of b.axles)splash(b,s,z,wing,arch,spring)
      equalizer(b,s,wing)
    }
    horn(b)
  }
  switch(b.model){
    case 0:hail(b);windChannel(b);for(const s of sides)haunch(b,s);break
    case 1:tailgate(b);break
    case 2:tractorRack(b);break
    case 3:headsign(b);for(const s of sides){stack(b,s);shuttleSill(b,s)}break
    case 4:landau(b);prow(b);estateHardware(b);break
    case 5:airDam(b);coldSpine(b);break
  }
}
let count=0,failed=0
for(const theme of themes)for(const model of ids)for(const lod of [0,1,2]){
  const name=[theme,model,lod].join('/')
  try{
    const car=new Works(),kit=new Works()
    const b=vehicle(kit,theme,model,lod)
    fleet(car,theme,model,lod)
    exterior(b)
    assert.ok(kit.g.idx.length>0)
    console.log(name,kit.g.idx.length/3,'tris',steer(car,kit.g,b,name),windshield(car,b,name))
  }catch(error){
    console.log(name,error.message)
    failed++
  }
  count++
}
console.log('pressings',count,'flagged',failed)
if(failed)process.exitCode=1
