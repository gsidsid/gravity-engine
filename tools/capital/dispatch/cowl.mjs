// Hosted Node 24, after pilot.mjs. Verify the actual punched coach on
// both hands, plus the reversible cab. SHEET=1 emits cowl.jpg.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {specify}=await library('letterpress/measure.ts')
const {Rig}=await library('../motorpool/shop.ts')
const {carriage}=await library('../dispatch/rollingStock.ts')
const {threshold}=await library('../dispatch/platforms.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const {metal}=await library('../port/metalwork.ts')
const {substanceOf}=await library('../light/stock.ts')
const {cowl}=await library('rail/cowl.ts')
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
const point=(p,k)=>p.slice(3*k,3*k+3)
const face=(g,j)=>g.idx.slice(j,j+3).map(k=>point(g.pos,k))
const key=([a,b,c])=>a.map((v,k)=>Math.round((v+2*b[k]+3*c[k])*1e6)).join(',')
const sides=[-1,1]
const themes=['alpine','ice','badlands']
const flags=new Set(),tiles=[]
const W=688,H=396,gap=6
const counters={pane:0,driver:0,quarter:0,signal:0,plate:0}
let models=0,clearance=Infinity,reach=0

function fittings(theme,near){
  const w=specify(new Works(),theme),g=w.g,ice=theme==='ice'
  const r=new Rig(w,'carrier',{site:ice?'frost':'range',detail:near?'near':'road'})
  cowl({r,t:g,ice,sand:theme==='badlands',line:metal.enamel(0xc78c37),
    shell:metal.ceramic(0xc2b89e),body:metal.enamel(0x405657)})
  const ids=new Set()
  for(let j=0;j<g.idx.length;j+=3)ids.add(key(face(g,j)))
  return ids
}

function triangle([a,b,c]){
  const low=a.map((v,k)=>Math.min(v,b[k],c[k])),high=a.map((v,k)=>Math.max(v,b[k],c[k]))
  return {a,u:sub(b,a),v:sub(c,a),low,high}
}

function pierce(tris,eye,target){
  const ray=sub(target,eye),reciprocal=ray.map(u=>1/u)
  let nearest=Infinity
  faces:for(const {a,u,v,low,high} of tris){
    let lo=0,hi=Math.min(1,nearest)
    for(let k=0;k<3;k++){
      if(Math.abs(ray[k])<1e-12){
        if(eye[k]<low[k]||eye[k]>high[k])continue faces
      }else{
        const x=(low[k]-eye[k])*reciprocal[k],y=(high[k]-eye[k])*reciprocal[k]
        lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y))
        if(hi<lo-1e-8)continue faces
      }
    }
    const p=cross(ray,v),det=dot(p,u)
    if(Math.abs(det)<1e-12)continue
    const delta=sub(eye,a),q=cross(delta,u)
    const A=dot(delta,p)/det,B=dot(ray,q)/det,T=dot(v,q)/det
    if(A>=-1e-8&&B>=-1e-8&&A+B<=1+1e-8&&T>0&&T<=1)nearest=Math.min(nearest,T)
  }
  return nearest
}

function verify(theme,near,type){
  const ice=theme==='ice'
  const w=specify(new Works(),theme),g=w.g
  carriage(w,ice,type,near)
  const tag=theme+'/'+type+'/'+(near?'near':'road'),added=fittings(theme,near)
  const remain=new Set(added),parts=[]
  const edges={front:0,quarter:0}
  for(let j=0;j<g.idx.length;j+=3){
    const i=g.idx[j],u=g.uv[2*i],v=g.uv[2*i+1]
    if(v<=-10&&v>=-11&&u>=.98046875&&u<.98828125)
      edges[u>=.984375?'front':'quarter']++
    const p=face(g,j),k=key(p)
    if(!added.has(k))continue
    remain.delete(k)
    // Fabric.vertex stores the substance in negative U on unlabelled
    // stock. Assert the exact colour-derived code on all three corners.
    for(const corner of g.idx.slice(j,j+3)){
      const rgb=g.tint.slice(4*corner,4*corner+3).reduce((a,b)=>(a<<8)|Math.round(b*255),0)
      const required=-1-substanceOf(rgb)
      const a=g.uv[2*corner],b=g.uv[2*corner+1]
      if(a!==required||b!==-1)flags.add(tag+' wrong substance UV '+a+','+b+' expected '+required+',-1')
    }
    parts.push(triangle(p))
    for(const [x,y,z] of p){
      clearance=Math.min(clearance,z-threshold-2.344)
      reach=Math.max(reach,Math.abs(x))
      if(!(Math.abs(x)<=2.49&&y>=2.04&&y<=3.94&&z>=9.61&&z<11.64))
        flags.add(tag+' envelope '+[x,y,z].map(v=>v.toFixed(4)))
    }
  }
  if(!edges.front||!edges.quarter)flags.add(tag+' lost laminate')
  if(remain.size||parts.length!==added.size||parts.length<100)
    flags.add(tag+' changed at plug cut '+remain.size+'/'+added.size+'/'+parts.length)
  if(parts.length>(near?3000:220))flags.add(tag+' budget '+parts.length)

  function clear(id,from,to){
    counters[id]++
    if(Number.isFinite(pierce(parts,from,to)))flags.add(tag+' '+id+' obstructed near '+to.map(v=>v.toFixed(3)))
  }
  const eyes=[[5.91,3.26,19.1],[1.618,3.031,18.229],[-5.91,3.26,19.1]]
  for(const s of sides){
    // Project the working field of both actual panes and the same field
    // from behind the driving desk. Keep the parked blade below the test.
    const eye=[s*.902,3.033,8.438]
    for(let a=0;a<13;a++)for(let b=0;b<10;b++){
      const v=-.64+b*.161
      const q=[s*(.196+a*.137),3.208+(.041+v)*Math.SQRT1_2,10.599+(.041-v)*Math.SQRT1_2]
      for(const e of eyes)clear('pane',e,q)
      clear('driver',eye,eye.map((x,k)=>x+(q[k]-x)*1.934))
    }
    for(let a=0;a<9;a++)for(let b=0;b<8;b++){
      const q=[s*2.406,2.49+b*.155,8.778+a*.083]
      for(const dz of [-3.8,0,3.8])clear('quarter',[s*6.1,2.938,9.1+dz],q)
    }
    for(const e of eyes)for(const y of [.037,-.089])for(const x of [-.14,0,.14])
      clear('signal',e,[s*1.413+x,(ice?1.85:1.47)+y,11.694])
  }
  for(const x of [-.273,-.112,0,.112,.273])for(const y of [1.56,1.666,1.772])
    for(const e of eyes)clear('plate',e,[x,y,11.784])
  // Profile the exposed triangular utility land from outside. The
  // active site must affect relief as well as the enamel colour.
  const samples=[]
  for(let a=0;a<13;a++)for(let b=0;b<11;b++){
    const z=9.8+.086*a,y=2.219+.113*b
    if(y+z>13.32)continue
    const d=pierce(parts,[2.557,y,z],[2.015,y,z])
    if(!Number.isFinite(d))flags.add(tag+' missing cheek '+z+' '+y)
    samples.push(Math.round(d*542))
  }
  models++
  console.log(tag,'added',parts.length,'total',g.idx.length/3,'glass',edges)
  return {g,profile:samples}
}

// Match pilot.mjs workshop lighting, with closer views of the three
// pressure shoulders and both washer spindles. Keep original perspective.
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

async function expose(g,col){
  const lenses=[
    [[5.326,3.491,16.331],[.232,2.767,10.417],.931],
    [[5.581,2.721,11.394],[2.214,2.814,10.419],1.031],
    [[2.027,3.032,13.594],[.786,2.503,11.391],1.18],
  ]
  for(const [row,[eye,aim,f]] of lenses.entries()){
    const {data}=image(g,eye,aim,f,W*2,H*2)
    const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:col*(W+gap),top:row*(H+gap)})
  }
}
for(const near of [false,true])for(const type of ['cab','tail','reverse']){
  const profiles=[]
  for(const [col,theme] of themes.entries()){
    const {g,profile}=verify(theme,near,type)
    if(sheet&&near&&type==='cab')await expose(g,col)
    for(const other of profiles){
      const samples=profile.filter((v,k)=>Math.abs(v-other[k])>3).length
      if(samples<7)flags.add(theme+'/'+type+'/'+near+' repeated side relief '+samples)
    }
    profiles.push(profile)
  }
}
if(sheet){
  const create={width:3*W+gap*2,height:3*H+gap*2,channels:3,background:'#212d31'}
  await sharp({create}).composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('cowl.jpg')
}
for(const f of [...flags].slice(0,45))console.log('FAIL',f)
console.log({models,rays:counters,clearance,reach,issues:flags.size})
if((flags.size||clearance<.076||models!==18)&&process.env.STRICT!=='0')process.exitCode=1
