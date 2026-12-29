// Node 24, production Consul. Run alongside consul and consulTop for
// full wheel sweeps, triangle contact, lights, roof and badge seating.
// The following rays measure the foremost visible material, including
// coverage by other bodywork. SHEET=1 reserves one row for the three
// actual traffic meshes at a single common scale.
import { createRequire } from 'node:module'
import { Works, library, root } from '../terrace/load.mjs'
const {fleet,axles,rolling}=await library('../urban/fleet.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const W=758,H=456,gap=4
const point=(a,i)=>a.slice(i*3,i*3+3)
const xyz=p=>p.map(x=>+x.toFixed(4)).join(',')
const problems=new Set()
let draws=0,probes=0
function faces(g){
  const all=[]
  for(let i=0;i<g.idx.length;i+=3){
    const k=g.idx[i],id=g.idx.slice(i,i+3)
    const [a,b,c]=id.map(j=>point(g.pos,j)),u=sub(b,a),v=sub(c,a)
    const lo=a.map((x,i)=>Math.min(x,b[i],c[i])),hi=a.map((x,i)=>Math.max(x,b[i],c[i]))
    const band=Math.floor((-4-g.uv[2*k+1])*.5)
    const ink=g.shades.slice(k*4,k*4+3).reduce((m,x)=>(m<<8)+Math.round(x*255),0)
    all.push({a,u,v,lo,hi,m:g.finish[2*k+1],band,ink})
  }
  return all
}

// Positive projected distance towards +/-X, +Z or +Y. Ignore back faces:
// studio winding is clockwise. The slot is not allowed to disappear
// behind a misplaced outer skin even if that skin has correct clearance.
function cast(all,p,axis,s=1){
  const i=(axis+1)%3,j=(axis+2)%3
  let depth=-Infinity,front
  for(const t of all){
    const {a,u,v,lo,hi}=t
    if(lo[i]>p[i]||hi[i]<p[i]||lo[j]>p[j]||hi[j]<p[j])continue
    const D=u[i]*v[j]-u[j]*v[i]
    if(s*D>=-1e-11)continue
    const x=p[i]-a[i],y=p[j]-a[j],l=(x*v[j]-y*v[i])/D,m=(y*u[i]-x*u[j])/D
    if(l<-.000001||m<-.000001||l+m>1.000001)continue
    const z=s*(a[axis]+l*u[axis]+m*v[axis])
    if(z>depth){front=t;depth=z}
  }
  probes++
  return {depth,m:front?.m,band:front?.band,ink:front?.ink}
}


const {consulLine}=await library('mobility/workshop/consulPlan.ts')
const {pigments}=await library('mobility/workshop/dyes.ts')
const previous=new Map()
function form(theme,lod,g){
  const label=theme+'/'+lod
  const issue=(kind,p,detail)=>problems.add(label+' '+kind+' '+xyz(p)+' '+JSON.stringify(detail))
  const all=faces(g),front=all.filter(t=>t.hi[2]>2.66)
  const [r,track]=rolling[3]
  let arches=0,shuts=0,crown=0,less=1,flutes=0
  const tone=all.filter(q=>q.m===69)
  if(!tone.some(q=>q.ink===consulLine)||!tone.some(q=>q.ink===pigments[13][0]))issue('coating',[],tone.length)
  const outline=[]
  for(const s of [-1,1]){
    const side=all.filter(t=>s>0?t.hi[0]>.72:t.lo[0]<-.72)
    const read=(z,h)=>cast(side,[0,h,z],0,s)
    for(const z of axles[3]){
      const wheel=side.filter(q=>q.hi[2]>z-.45&&q.lo[2]<z+.45&&q.hi[1]>0&&q.lo[1]<.86)
      for(let i=-18;i<=18;i++){
        const a=i*Math.PI/36,p=[0,r+.463*Math.cos(a),z+.463*Math.sin(a)],hit=cast(side,p,0,s)
        if(!(hit.depth>=.954&&hit.depth<=1.098))issue('rim coverage',p,hit)
        arches++
      }
      const depths=[]
      for(let i=0;i<180;i++){
        const a=i*Math.PI/90,p=[0,r*.409*Math.cos(a)+r,z+.409*r*Math.sin(a)],hit=cast(wheel,p,0,s)
        if(!(hit.depth>track+.003&&hit.depth<track+.126))issue('open casting',p,hit)
        depths.push(hit.depth)
      }
      if(lod){
        const relief=Math.max(...depths)-Math.min(...depths),high=depths.map(x=>x>track+.095)
        const sectors=high.filter((x,i)=>x&&!high[(i+179)%180]).length
        if(sectors!==10||!(relief>.064))issue('spokes',[s,z],{sectors,relief})
        less=Math.min(less,relief)
      }
    }
    for(const [z,h] of [[-1.018,.931],[-.394,.916],[.773,.906],[1.211,.909]]){
      const a=read(z,h-.0115)
      if(a.ink!==consulLine)issue('covered belt',[s,h,z],a)
      crown++
    }
    for(const z of [-.573,.476]){
      const a=read(z,1.204)
      if(a.band!==3)issue('covered window',[s,z],a)
    }
    for(let i=0;i<=24;i++)for(const h of [.331,.556,.699,.86]){
      const z=.106*i-1.241,a=read(z,h)
      if(!(a.depth>.92&&a.depth<=1.094))issue('missing side',[s,h,z],a)
      outline.push(a.depth)
    }
    if(!lod)continue
    for(const z of [-1.313,.144,1.277]){
      for(const h of [.528,.61,.713,.84]){
        const seal=read(z,h),left=read(z-.022,h),right=read(z+.022,h)
        const drop=(left.depth+right.depth)*.5-seal.depth
        if(seal.m!==67||!(drop>.008&&drop<.021))issue('door hem',[s,h,z],{seal,drop})
        shuts++
      }
    }
    for(const d of [-1,1]){
      const grip=read(.144+.192*d,.794)
      if(!(grip.depth>1.063&&[65,66].includes(grip.m)))issue('covered handle',[s,d],grip)
      const sill=[.251,.277,.309].map(h=>read(.537*d,h).depth)
      if(!(Math.min(sill[0],sill[2])-sill[1]>.008))issue('lost undercut',[s,d],sill)
    }
    // Distinct light-catching crowns on the pressure side of the grille.
    const z=[]
    for(let i=1;i<=152;i++)z.push(cast(front,[s*i*.002,.554,0],2).depth)
    const high=z.map(v=>v>2.822)
    const vanes=high.filter((a,i)=>a&&!high[i-1]).length
    if(vanes<(lod===2?7:5)||Math.max(...z)-Math.min(...z)<.023)issue('grille',[s],{vanes,range:[Math.min(...z),Math.max(...z)]})
    flutes+=vanes
  }
  const prior=previous.get(theme)
  const difference=prior?Math.max(...outline.map((d,j)=>Math.abs(d-prior[j]))):0
  if(difference>.062)issue('coarse profile',[],difference)
  previous.set(theme,outline)
  draws++
  console.log(label,{tri:g.idx.length/3,arches,crown,shuts,flutes,relief:lod?less:null,difference})
}

const wide=[[-7.651,1.453,3.742],[0,.856,.024],1.147]
const views=[
  [[-2.536,.683,2.458],[-.827,.536,1.84],.987],
  [[-2.357,.953,.218],[-.963,.803,.161],1.062],
  [[-2.593,.613,-1.047],[-.851,.47,-.374],.95],
  [[-.607,.818,4.861],[0,.598,2.797],.881],
  [[1.957,.845,3.642],[.612,.629,2.78],1.126],
  [[-2.582,1.273,-2.142],[-.842,1.064,-1.313],.942],
]
for(const theme of themes){
  const tiles=[]
  for(let lod=0;lod<3;lod++){
    const w=new Works()
    fleet(w,theme,13,lod)
    form(theme,lod,w.g)
    if(!sharp)continue
    const still=async([from,target,f],j)=>{
      const {data}=image(w.g,from,target,f,2*W,2*H)
      const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gap),top:Math.floor(j/3)*(H+gap)})
    }
    await still(wide,lod)
    if(lod===2)for(const [j,v] of views.entries())await still(v,j+3)
  }
  if(sharp){
    const create={width:3*W+2*gap,height:3*H+2*gap,channels:3,background:'#232527'}
    await sharp({create}).composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('consul-form-'+theme+'.jpg')
  }
}
console.log({draws,probes,issues:problems.size})
for(const q of [...problems].slice(0,71))console.log(q)
if((problems.size||!draws||!probes)&&process.env.STRICT!=='0')process.exitCode=1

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
