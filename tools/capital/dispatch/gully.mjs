// Hosted Node 24. Pass a real capital's seatplan/live.json. Verify open mouths,
// inlaid lids and wheel clearances on both hands, then the active uploads.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {accessLots}=await library('access/routes.ts')
const {setback}=await library('../urban/pavement/survey.ts')
const {way,across,palette}=await library('../urban/pavement/surface.ts')
const {address}=await library('../urban/chart.ts')
const {sub,dot,unit,cross}=await library('../vessel/geometry.ts')
const {abs,hypot,min,max}=Math
const fixed=(a,j=3)=>a.map(x=>+x.toFixed(j))
const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
const raw=source.capital??source.site?.capital??source
const city=streetPlan(raw),masks=sills(city)
const town=city.gate[6],theme=['alpine','badlands','ice'][town]
const site=['spaceport','dustport','snowport'][town]
const cameras={
 "spaceport": [
  {
   "name": "range-avenue-terrace",
   "from": [
    -4631.356,
    361.716,
    -382.1578
   ],
   "at": [
    -4642.976580094275,
    362.776,
    -365.4868036808672
   ],
   "fov": 1.018,
   "metric": true,
   "wait": 136
  },
  {
   "name": "range-avenue-cinema",
   "from": [
    -3472.12342,
    361.65,
    2582.94615
   ],
   "at": [
    -3466.350703503078,
    364.16999999999996,
    2602.580592804576
   ],
   "fov": 1.018,
   "metric": true,
   "wait": 136
  },
  {
   "name": "range-avenue-workyard",
   "from": [
    -3594.7628,
    337.65,
    940.79574
   ],
   "at": [
    -3597.167686493648,
    339.92999999999995,
    961.9500899298057
   ],
   "fov": 1.018,
   "metric": true,
   "wait": 136
  },
  {
   "name": "range-avenue-main",
   "from": [
    -2914.8545362,
    505.661,
    3180.0262104
   ],
   "at": [
    -2940.32303691,
    506.822,
    3184.05998779
   ],
   "fov": 1.04,
   "metric": true,
   "wait": 166
  },
  {
   "name": "range-avenue-restaurant",
   "from": [
    -3023.47536,
    505.65,
    3211.06966
   ],
   "at": [
    -3023.9126665883555,
    506.90999999999997,
    3231.900271199573
   ],
   "fov": 1.018,
   "metric": true,
   "wait": 136
  }
 ],
 "snowport": [
  {
   "name": "frost-avenue-counter",
   "from": [
    -1603.0367,
    481.65,
    -3859.35131
   ],
   "at": [
    -1587.5633312765897,
    481.46999999999997,
    -3872.023123617213
   ],
   "fov": 1.014,
   "metric": true,
   "wait": 136
  },
  {
   "name": "frost-avenue-gallery",
   "from": [
    -3699.38343,
    361.65,
    2319.93
   ],
   "at": [
    -3696.314010532051,
    362.95,
    2300.16693687381
   ],
   "fov": 1.135,
   "metric": true,
   "wait": 136
  }
 ],
 "dustport": [
  {
   "name": "copper-avenue-counter",
   "from": [
    3852.2642,
    481.65,
    -3517.98708
   ],
   "at": [
    3869.5717810437545,
    481.46999999999997,
    -3528.0094369290796
   ],
   "fov": 1.014,
   "metric": true,
   "wait": 136
  },
  {
   "name": "copper-avenue-kiln",
   "from": [
    7518.98442,
    361.65,
    -4134.6136
   ],
   "at": [
    7501.419458756844,
    360.72999999999996,
    -4125.049493323137
   ],
   "fov": 1.14,
   "metric": true,
   "wait": 136
  },
  {
   "name": "copper-avenue-gallery",
   "from": [
    1662.72785,
    385.65,
    5209.8341
   ],
   "at": [
    1643.4440266884387,
    386.95,
    5215.138264259192
   ],
   "fov": 1.135,
   "metric": true,
   "wait": 136
  },
  {
   "name": "copper-avenue-arches",
   "from": [
    7507.1206589,
    361.661,
    -4138.3591473
   ],
   "at": [
    7489.956833720001,
    362.822,
    -4129.804945039999
   ],
   "fov": 1.04,
   "metric": true,
   "wait": 166
  }
 ]
}[site]
const wards=new Set(),targets=[]
function frame(i){
  const w=city.wards[i],[x,z,u,v,y,,c,s]=w
  const pose=(a,b,d)=>[x+a*c+d*s,y+b,z-a*s+d*c]
  const local=([a,b,d])=>[(a-x)*c-(d-z)*s,b-y,(a-x)*s+(d-z)*c]
  const lots=accessLots(raw,w),{street,cross}=setback(lots)
  const openings=lots.flatMap(l=>l.paths??[]).filter(q=>q.kind==='drive')
  return {i,w,u,v,y,mask:masks[i],lots,street,cross,openings,pose,local}
}
function survey(v){
  const {name,from,at,fov}=v
  const best=city.wards.map(([x,z,u,v,y,,c,s],i)=>{
    const a=(from[0]-x)*c-(from[2]-z)*s,b=(from[0]-x)*s+(from[2]-z)*c
    return {i,d:hypot(max(0,abs(a)-u),max(0,abs(b)-v),from[1]-1.65-y)}
  }).sort((a,b)=>a.d-b.d)[0]
  assert(best?.d<.1,'no ward '+name)
  const {i,w,u,v:depth,y,mask,lots,street,cross:walk,openings,pose,local}=frame(best.i)
  wards.add(i)
  const eye=local(from),dir=unit(sub(local(at),eye))
  const right=unit(cross(dir,[0,1,0])),up=cross(right,dir)
  const point=(px,py)=>{
    const f=382.5/Math.tan(fov/2)
    const ray=dir.map((n,j)=>n+right[j]*(px-680)/f+up[j]*(382.5-py)/f)
    const p=eye.map((n,j)=>n-ray[j]*eye[1]/ray[1])
    return fixed([p[0],p[2]],2)
  }
  const marks=[point(155,717),point(668,707),point(1240,706),point(1121,616)]
  const close=[]
  for(let j=w[8];j<w[8]+w[9];j++){
    const [x,z,h,k,,f,b,t]=address(city,j)
    const near=hypot(max(0,abs(eye[0]-x)-(t%2?k:h)),max(0,abs(eye[2]-z)-(t%2?h:k)))
    close.push({j,f,b,t,bounds:fixed([x,z,h,k],2),near:+near.toFixed(2)})
  }
  close.sort((a,b)=>a.near-b.near)
  const drives=openings.map(o=>[o.source,...fixed(o.steps.flat()),o.half])
  console.log(name,JSON.stringify({i,u,v:depth,y,use:w[10],mask,street,cross:walk,
    eye:fixed(eye),dir:fixed(dir),marks,closest:close.slice(0,2),drives}))
  targets.push({i,name,camera:v,marks})
}
for(const camera of cameras)survey(camera)

import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
const {Lines}=await library('../urban/pavement/lines.ts')
const {area}=await library('../frontage/inlay.ts')
const {lay}=await library('../urban/pavement/finish.ts')
const {kerb}=await library('kerbs/kerb.ts')
const {thresholdsAt}=await library('access/thresholds.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const point=(arr,k)=>[arr[3*k],arr[3*k+1],arr[3*k+2]]
// Clip triangles which cross the near plane. The survey cameras are
// often indoors. Dropping a whole triangle when one corner is behind
// the camera can delete a ceiling, wall or entire pavement cell.
function cropped(mesh,eye,forward){
  const n=mesh.pos.length/3,depth=new Float64Array(n)
  for(let i=0;i<n;i++)depth[i]=dot(sub(point(mesh.pos,i),eye),forward)-.047
  const t={pos:Array.from(mesh.pos),norm:Array.from(mesh.norm),tint:Array.from(mesh.tint),
    finish:Array.from(mesh.finish),idx:[]}
  const add=(i,j)=>{
    const d=depth[i]/(depth[i]-depth[j])
    const key=t.pos.length/3
    for(const [name,size] of [['pos',3],['norm',3],['tint',4],['finish',2]]){
      const data=t[name]
      for(let k=0;k<size;k++)data.push(data[i*size+k]*(1-d)+data[j*size+k]*d)
    }
    return key
  }
  for(let k=0;k<mesh.idx.length;k+=3){
    const a=mesh.idx[k],b=mesh.idx[k+1],c=mesh.idx[k+2]
    if(depth[a]>=0&&depth[b]>=0&&depth[c]>=0){t.idx.push(a,b,c);continue}
    if(depth[a]<0&&depth[b]<0&&depth[c]<0)continue
    const p=[a,b,c],ring=[]
    for(let j=0;j<3;j++){
      const l=p[j],r=p[(j+1)%3]
      if(depth[l]>=0)ring.push(l)
      if((depth[l]<0)!==(depth[r]<0))ring.push(add(l,r))
    }
    for(let j=2;j<ring.length;j++)t.idx.push(ring[0],ring[j-1],ring[j])
  }
  return t
}
function image(source,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const g=cropped(source,from,f)
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,197)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001||a[2]<=0||b[2]<=0||c[2]<=0)continue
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
      if(depth[k+j]+.13<depth[k])ao+=.037
      if(depth[k+j*6]+.81<depth[k])ao+=.022
      if(depth[k+j*23]+2.8<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')




const W=473,H=412,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}


const ice=theme==='ice',dry=theme==='badlands',paper=palette(theme)
const thermal=ice?.086:dry?.112:.102
const slotDepth=ice?.042:dry?.058:.077
const issues=new Map(),records=[],views=[],sheets=[]
let key, synthetic=0,rays=0,slots=0,coverage=0,maximum=0,actual=0,gates=0
function flag(kind,...args){
  const v=issues.get(kind)??{count:0,examples:[]}
  if(++v.count<=3)v.examples.push([key,...args])
  issues.set(kind,v)
}
function drain(iterator){
  for(;;){const b=iterator.next();if(b.done)return b.value}
}
// Cast from the road at a real inlet, or down through the pavement.
// Filters for the exposed entry surface reject the back of a solid box.
function raycaster(src,dx,dz,horizontal){
  const {pos,idx,norm,panel}=src
  const data=[]
  for(let j=0;j<idx.length;j+=3){
    const k=idx[j],l=idx[j+1],m=idx[j+2]
    // Launch rays on the centreline. Along the local positive axis
    // the opposite kerb is physically behind the probe origin.
    if(horizontal && pos[3*k+2]*dz<0 && pos[3*l+2]*dz<0 && pos[3*m+2]*dz<0)continue
    if((horizontal?-norm[3*k+2]*dz:norm[3*k+1])<=1e-5)continue
    const v=i=>{
      const x=pos[3*i]*dx,y=pos[3*i+1],z=pos[3*i+2]*dz
      return horizontal?[x,y,z]:[x,z,y]
    }
    const a=v(k),b=v(l),c=v(m),u=sub(b,a),r=sub(c,a),D=u[0]*r[1]-u[1]*r[0]
    if(abs(D)<1e-11)continue
    data.push({a,u,r,D,l:min(a[0],b[0],c[0]),h:max(a[0],b[0],c[0]),
      low:min(a[1],b[1],c[1]),top:max(a[1],b[1],c[1]),
      hot:panel&&[k,l,m].every(i=>panel[4*i]<-.5),stock:panel?panel[4*k+2]:src.finish[2*k+1]})
  }
  return (x,z)=>{
    rays++
    let pick
    for(const s of data){
      if(x<s.l-1e-6||x>s.h+1e-6||z<s.low-1e-6||z>s.top+1e-6)continue
      const {a,u,r,D}=s
      const q=((x-a[0])*r[1]-(z-a[1])*r[0])/D,t=((z-a[1])*u[0]-(x-a[0])*u[1])/D
      if(q<-.000002||t<-.000002||q+t>1.000002)continue
      const y=a[2]+u[2]*q+r[2]*t
      if(!pick||(horizontal?y<pick.y:y>pick.y))pick={y,hot:s.hot,stock:s.stock}
    }
    return pick
  }
}
function quadrant(dx,dz,u,link,phase,lots,street,seed){
  const w=new Works(),g=w.g,parts=capture(w)
  const d=new Lines([[across,way],[u,way],[u,33],[across,33]],paper.walk)
  const drives=thresholdsAt(d,paper,lots,dx,dz)
  const boxes=[],cut=d.cut.bind(d)
  let reserved=0
  d.cut=(p,c,t)=>{
    if(c===null){
      reserved+=abs(area(p))
      if(p[0][1]>way+.125)boxes.push({l:p[0][0],r:p[1][0],toe:p[0][1],heel:p[2][1]})
    }
    return cut(p,c,t)
  }
  kerb(w,d,paper,dx,dz,u,link,phase,drives,street,seed)
  const geometry=g.idx.length/3
  maximum=max(maximum,geometry)
  if(geometry>940)flag('triangle count',geometry)
  for(const hit of skins(g,parts()))flag('overlap',hit)
  const residual=d.cells.reduce((n,c)=>n+abs(area(c.points)),reserved)-(u-across)*(33-way)
  if(abs(residual)>.00018)flag('partition',residual)
  if(boxes.length>1)flag('duplicate hatch',boxes.length)
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(k=>point(g.pos,k)),n=point(g.norm,ids[0])
    const u=sub(b,a),v=sub(c,a),N=cross(u,v)
    if(![-dot(N,n),hypot(...N)].every(z=>z>1e-10))flag('winding',a,b,c,n)
    for(const [x,y,z] of [a,b,c])if(y<-.00501||y>thermal+.00001||z*dz<way-.00001||z*dz>way+.488||x*dx<across)
      flag('outside gauge',x,y,z)
  }
  lay(w,d,dx,dz)
  if(g.idx.length/3>1650)flag('excess cuts',g.idx.length/3)
  const deck=raycaster(g,dx,dz,false),front=raycaster(g,dx,dz,true)
  for(const b of boxes)testBox(b,deck,front,false)
  for(const o of drives)if(o.side===dz&&o.x*dx>=across+o.half){
    for(let j=0;j<51;j++){
      const x=o.x*dx+o.half*(2*(j+.5)/51-1),h=deck(x,way+.083)
      if(!h||abs(h.y)>.00001)flag('drive gauge',x,h)
    }
    gates++
  }
  return {boxes,geometry}
}
function testBox(b,deck,front,charged){
  const {l,r,toe,heel}=b
  let open=0,closed=0,recess=0
  for(let i=0;i<89;i++){
    const x=l+(r-l)*(i+.413)/89
    const f=front(x,.024),h=deck(x,way+.06)
    if(!f||!h||abs(h.y-thermal)>.00002)flag('missing inlet',x,f,h)
    else if(abs(f.y-way-slotDepth)<.00003)open++
    else if(f.y<way+.01)closed++
    else flag('blind duct',x,f)
    if(charged&&ice&&(!f?.hot||!h?.hot))flag('frozen grate',x,f,h)
    for(const z of [toe-.0031,toe+.0063,toe+(heel-toe)*.603,heel-.0137,heel+.0067]){
      const d=deck(x,z)
      if(!d||d.y<-.0051||d.y>.015)flag('lid void',x,z,d)
      else if(d.y<-.001)recess++
      if(charged&&ice&&!d?.hot)flag('frozen lid',x,z,d)
    }
  }
  if(open<60||closed<6||recess<3)flag('no clear slot',open,closed,recess)
  if(charged)coverage++
  else slots++
}
for(const u of [68,147,252,330])for(const dx of [-1,1])for(const dz of [-1,1])
for(const link of [0,1,2])for(const phase of [0,1]){
  key=['run',u,dx,dz,link,phase].join('/')
  const x=(u*.45)*dx
  const lots=phase?[{paths:[{kind:'drive',address:u,source:u===252?'garage':'post',
    steps:[[x,13*dz],[x,way*dz]],half:u===252?6.04:3.81}]}]:[]
  const {boxes}=quadrant(dx,dz,u,link,phase,lots,13,371*u)
  if(u>90&&!boxes.length)flag('missing seat')
  synthetic++
}

const prefix=['range','copper','frost'][town]
const idle=new Set()
for(const i of wards){
  key='ward '+i
  const {w,u,v,lots,mask,street,pose,openings}=frame(i)
  const signs=[-1,1],active=new Works()
  paving(active,theme,u,v,mask,false,w[10]-4,lots,w[11])
  actual++
  const g=active.g
  const mold={pos:g.pos.slice(),idx:g.idx.slice(),norm:g.norm.slice(),tint:g.tint.slice(),finish:g.finish.slice()}
  const {data,panel}=drain(prepareWorks(active,false,true))
  const uploaded={idx:data.indices,pos:data.position,norm:data.normal,panel}
  if(!data.indices.length||data.position.some(n=>!Number.isFinite(n)))flag('invalid upload')
  for(const dx of signs)for(const dz of signs){
    key=['ward',i,dx,dz].join('/')
    const link=(mask>>(dx<0?2:0))&3,phase=!!(w[11]&8)===(dx*dz>0)?1:0
    const {boxes,geometry}=quadrant(dx,dz,u,link,phase,lots,street,w[11])
    const deck=raycaster(uploaded,dx,dz,false),front=raycaster(uploaded,dx,dz,true)
    for(const b of boxes){
      testBox(b,deck,front,true)
      const x=(b.l+b.r)*.5
      records.push([i,dx,dz,+x.toFixed(3),geometry,data.indices.length/3])
      // Signed local sections from the two actual Range photographs.
      // In other capitals select the homologous cut on the first avenue.
      const pick=town===0?i===202&&dx===-1&&dz===1:i===[0,100,298][town]&&dx===dz
      const gutter=town===0?i===223&&dx===-1&&dz===-1:pick
      const view=async(name,col,from,target,focal)=>{
        if(idle.has(col))return
        idle.add(col)
        await shot(sheets,0,col,mold,from,target,focal)
        views.push({name:prefix+'-gully-'+name,from:pose(...from),at:pose(...target),metric:true,wait:161,
          fov:2*Math.atan(.28125/focal)})
      }
      const origin=[dx*x,.044,dz*(way+.088)]
      if(gutter)await view('intake',0,[dx*(x-.567),.362,dz*(way-1.293)],origin,.665)
      if(pick)await view('cover',1,[dx*(x+.756),1.185,dz*(way+1.19)],origin,.689)
      if(!idle.has(2)){
        const gate=openings.find(p=>p.source==='garage'&&p.steps[0][0]*dx>0&&p.steps[0][1]*dz>0)
        if(gate){
          const [a,z]=gate.steps[0]
          await view('drive',2,[a-4*dx,1.631,dz*(way-2.344)],[a,.08,z-dz*1.512],.51)
        }
      }
    }
  }
}
if(sheets.length)await plate(sheets,1,max(...idle)+1,'gully.jpg')
writeFileSync('gully-'+prefix+'.json',JSON.stringify(views,null,2))
console.log('Real measured outlet stations ([ward, dx, dz, x, curb tris, full tris])',JSON.stringify(records))
console.log('Gully',theme,JSON.stringify({actual,synthetic,slots,coverage,rays,gates,maximum,views:views.map(v=>v.name)}))
for(const [tag,rows] of issues)console.log(tag,JSON.stringify(rows))
assert.ok(synthetic===96&&slots>=72&&coverage>=6&&gates>0&&actual>=2&&idle.has(0)&&idle.has(1))
assert.equal(issues.size,0)
