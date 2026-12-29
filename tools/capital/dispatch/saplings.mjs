// Hosted under Node 24. Supply seatplan/live.json to replay one of the
// three #164 post-office approaches through urban/fittings itself.
import {readFileSync, writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { sub,dot,cross,unit }=await library('../vessel/geometry.ts')
const point=(arr,k)=>arr.slice(3*k,3*k+3)
const who=p=>p.method+'('+p.low.map((x,j)=>((x+p.high[j])/2).toFixed(3)).join(',')+')'
function clip(p,box){
  for(let j=0;j<6;j++){
    const side=j>>1,dist=v=>(v[side]-box[j])*(j%2?-1:1),out=[]
    for(let k=0;k<p.length;k++){
      const u=p[k],v=p[(k+1)%p.length],f=dist(u),g=dist(v)
      if(f>=0)out.push(u)
      if((f<0)!==(g<0))out.push(u.map((a,i)=>a+(v[i]-a)*f/(f-g)))
    }
    if(!out.length)return false
    p=out
  }
  return true
}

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




const {inventory, furnishings}=await library('../urban/fittings.ts')
const {profile,silhouette}=await library('../urban/promenade/profiles.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {bufferBytes}=await library('layers/residency.ts')
const {forecourt}=await library('layers/forecourt.ts')
const flags=new Set(),record=[],cost=new Map(),pictures=[],contact=[]
const {abs,min,max,hypot}=Math
const source=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):undefined
const live=source?.capital??source?.site?.capital
const town=['alpine','badlands','ice']
const themes=live?[town[live.gate[6]]]:(process.env.THEMES||'alpine,ice,badlands').split(',')
const fixed=(p,n=3)=>p.map(x=>+x.toFixed(n))
let tag
const note=s=>flags.add(tag+' '+s)
function raw(g){
  return {pos:g.pos.slice(),idx:g.idx.slice(),norm:g.norm.slice(),tint:g.tint.slice(),finish:g.finish.slice()}
}
function metres(t,scale,parts){
  for(let j=0;j<t.pos.length;j+=3){
    for(let i=0;i<3;i++){
      t.pos[j+i]*=scale[i];t.norm[j+i]/=scale[i]
    }
    const n=hypot(...point(t.norm,j/3));assert(n>0&&Number.isFinite(n))
    for(let i=0;i<3;i++)t.norm[j+i]/=n
  }
  for(const p of parts) {
    p.low.fill(Infinity);p.high.fill(-Infinity)
    for(let n=3*p.start;n<3*p.end;n++){
      p.low[n%3]=min(p.low[n%3],t.pos[n]);p.high[n%3]=max(p.high[n%3],t.pos[n])
    }
  }
}
function inspect(t,parts,dims,isBench,level){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x),angles=[],bad=[]
  for(let k=0;k<t.pos.length;k++){
    lo[k%3]=min(lo[k%3],t.pos[k]);hi[k%3]=max(hi[k%3],t.pos[k])
  }
  for(const j of [0,1,2]){
    if(!Number.isFinite(lo[j]+hi[j])||lo[j]<(j===1?0:-dims[j]*.5)-.00001||hi[j]>(j===1?dims[j]:dims[j]*.5)+.00001)
      note('bounds '+fixed(lo,5)+' to '+fixed(hi,5))
  }
  if(abs(lo[1])>.00001)note('bearing '+lo[1])
  for(const hit of skins(t,parts))note('overlap '+hit)
  for(const group of islands(t,parts))note('joint '+group.length+' '+group.slice(0,3).map(who).join(' '))
  let wood=0,seat=0,leaves=0,boles=0
  const colours=new Set()
  for(let k=0;k<t.idx.length;k+=3){
    const ids=t.idx.slice(k,k+3), tri=ids.map(i=>point(t.pos,i)),[a,b,c]=tri
    const face=cross(sub(b,a),sub(c,a)),mag=hypot(...face)
    const normal=ids.reduce((s,i)=>s+dot(face,point(t.norm,i)),0)
    if(!Number.isFinite(mag)||mag<1e-11||normal>=0){
      if(bad.length<6)bad.push([k/3,fixed(a,5),fixed(b,5),fixed(c,5),+mag.toExponential(2)])
      angles.push(k)
    }
    if(!isBench)continue
    if(tri.some(v=>v[1]>1.27)){
      const id=ids[0]
      if(t.finish[id*2+1]!==74)note('non-matte wood or leaf')
      const rgb=t.tint.slice(4*id,4*id+3).map(v=>Math.round(255*v))
      colours.add(rgb.join())
      if(rgb[0]>rgb[1]*1.159)wood++
      else leaves++
    }
    if(min(a[1],b[1],c[1])<1.36&&max(a[1],b[1],c[1])>1.1)boles++
    if(a[1]>.494||b[1]>.494||c[1]>.494){
      if(clip(tri,[.936,1.686,.496,1.79,-.157,.709]))note('occupied seat '+fixed(a))
    }
    if(tri.every(v=>abs(v[1]-.4915)<1e-7)&&clip(tri,[1.29,1.332,.491,.492,.19,.23]))seat++
  }
  if(angles.length)note('reversed or degenerate '+angles.length+' '+JSON.stringify(bad))
  if(isBench&&(colours.size<30||leaves<120||wood<18||boles<5||!seat||hi[1]<3.26))
    note('crown, wood or seat missing '+JSON.stringify({h:hi[1],colours:colours.size,leaves,wood,boles,seat}))
  return {min:fixed(lo),max:fixed(hi),colours:colours.size,wood,leaves,seat}
}
const W=501,H=446,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}
function mask(t,z){
  const A=146,B=138,{depth}=image(t,[2.8*z,2.771,z*7.3],[-.784,2.751,0],1.32,A,B)
  let mass=0,edges=0
  const cover=depth.map((d,i)=>{
    if(i<2*A||i>(B-27)*A)return 0
    if(Number.isFinite(d)){mass++;return 1}
    return 0
  })
  for(let j=A+1;j<cover.length-A-1;j++)if(cover[j]&&(!cover[j-1]||!cover[j+1]||!cover[j+A]||!cover[j-A]))edges++
  return {mass,edges,cover}
}
function delta(a,b){
  let both=0,union=0
  for(let j=0;j<a.cover.length;j++){
    both+=a.cover[j]&&b.cover[j]?1:0
    union+=a.cover[j]||b.cover[j]?1:0
  }
  return +(both/union).toFixed(3)
}
function bake(w,level,key,triangles){
  const build=prepareWorks(w,false,level>0)
  let batch=build.next()
  while(!batch.done)batch=build.next()
  const {data:d}=batch.value, bytes=bufferBytes(batch.value)
  if(!Number.isFinite(bytes)||!bytes||!d.indices.length||d.indices.length!==triangles*3)note('invalid upload '+key)
  if(level>0&&!(d.indices instanceof Uint16Array))note('index promotion '+key)
  if(d.position.some(n=>!Number.isFinite(n))||d.normal.some(n=>!Number.isFinite(n)))note('invalid prepared geometry')
  if(bytes>[325000,958000,4100000][level])note('buffer size '+bytes)
  return bytes
}
for(const [row,theme] of themes.entries()){
  const kit=inventory(theme),forms=[]
  const requested=new Set()
  let residence=0,hardware=0
  for(let variant=0;variant<2;variant++){
    const p=kit.entries.get('shade bench '+variant)
    assert(p);assert.deepEqual([p.width,p.depth,p.height,p.radius],[4.57,1.84,4.636,192])
    const kind=profile(p)
    assert.equal(kind,variant?'shade-fork':'shade')
    const dims=[p.width,p.height,p.depth]
    const masks=[]
    for(let level=0;level<3;level++){
      tag=theme+'/'+kind+'/'+level
      const key=level?(level===2?'hardware ':'fixture ')+p.id:'street outline '+kind
      assert(!requested.has(key));requested.add(key)
      const w=new Works(),parts=capture(w)
      if(level===0)silhouette(w,theme,kind)
      else {p.build(w,level===2);forecourt(w,theme,p,level===2)}
      const mesh=raw(w.g),draws=parts(),triangles=mesh.idx.length/3
      const vertices=mesh.pos.length/3
      if(!triangles||triangles>[1536,4780,17500][level])note('cost '+triangles)
      const bytes=bake(w,level,key,triangles)
      if(level===0)residence+=bytes
      if(level===2)hardware=max(hardware,triangles)
      metres(mesh,level?[1,1,1]:dims,draws)
      const detail=inspect(mesh,draws,dims,true,level)
      cost.set(key,triangles)
      const m=[mask(mesh,1),mask(mesh,-1)]
      const shape=m.map((f,i)=>({pixels:f.mass,edges:f.edges,match:level?delta(masks[level-1][i],f):1}))
      if(shape.some(x=>x.pixels<440||x.edges<122||x.match<.205))note('sparse or unstable '+JSON.stringify(shape))
      masks.push(m)
      record.push({tag,key,triangles,vertices,bytes,shape,...detail})
      await shot(pictures,row*2+variant,level,mesh,[-2.77,1.754,-6.073],[-.11,2.219,-.01],1.093)
      if(level===2)await shot(contact,row,variant,mesh,[-2.778,1.514,2.166],[-.759,1.201,-.08],1.12)
      if(level===2&&variant===1)await shot(contact,row,2,mesh,[1.78,1.652,2.136],[.828,.487,-.021],.942)
    }
    forms.push(masks)
  }
  if(hardware*4>96000||residence>648000)note('admission '+JSON.stringify({hardware,residence}))
  for(let l=0;l<3;l++)if(delta(forms[0][l][0],forms[1][l][0])>.91)note('identical cultivar silhouettes '+l)
  console.log('admission',theme,{residence,hardware,entries:requested.size})
  for(const kind of ['tree','nursery','garden','trellis']){
    tag=theme+'/'+kind
    const w=new Works(),parts=capture(w)
    silhouette(w,theme,kind)
    const t=raw(w.g),draws=parts()
    metres(t,[1,1,1],draws)
    inspect(t,draws,[1,1,1],false,0)
    console.log(tag,t.idx.length/3)
  }
}
await plate(pictures,themes.length*2,3,'saplings.jpg')
await plate(contact,themes.length,3,'saplings-detail.jpg')
console.log(JSON.stringify(record,null,1))

// Reconstruct #164 with the exact recorded ward and camera. Test the
// real outline, body, close draw and transition beyond the 192 m cut.
if(live){
  const theme=town[live.gate[6]],name=['range','copper','frost'][live.gate[6]]
  const [i,from,at]=[
    [5564,[1925.26284,583.65,10868.73096],[1923.47479,583.252,10865.36927]],
    [264,[-2389.60914,385.65,-4838.99511],[-2387.15993,385.252,-4836.07974]],
    [606,[958.08064,457.65,2799.987],[957.415,457.252,2796.238]],
  ][live.gate[6]]
  const city=streetPlan(live)
  interchanges(city)
  const [x,z,,,y,,c,s]=city.wards[i],slots=new Map(),models=new Map()
  const position=(a,b,d)=>[x+a*c+d*s,y+b,z-a*s+d*c]
  const spot=p=>p.map(v=>v.toFixed(3)).join('/')
  const placements=[],visible=[]
  let target,level=0
  const shim={
    part(key,make,transient=false){
      if(!models.has(key))models.set(key,{key,make,count:0,transient})
      return models.get(key)
    },
    request(m){
      if(!cost.has(m.key)||level===0||level===1&&m.key.startsWith('hardware '))return false
      m.mesh={getTotalIndices:()=>cost.get(m.key)*3}
      return true
    },
    visible(a,b,d){return !target||hypot(a-target[0],d-target[2],b-target[1]-2.318)<.01},
    stand(m,a,b,d,c,s,sx=1,sy=1,sz=1){
      if(!cost.has(m.key))return
      m.count++
      visible.push({key:m.key,x:a,y:b,z:d,c,s,sizes:[sx,sy,sz]})
    },
  }
  const draw=furnishings(shim,city,theme)
  function frame([x,y,z]){
    visible.length=0
    const eye={x,y,z}
    draw.begin();const seats=draw.visit(i,eye);draw.draw(eye)
    return seats
  }
  const {address,building}=await library('../urban/chart.ts')
  const rebuilt=city.wards[i]
  const terrain=frame(from)
  const objects=terrain.map(({x:a,z:b,y:h,turn,piece:p})=>{
    const [u,k,v]=position(a,h,b)
    const A=[1,0,-1,0][turn],B=[0,1,0,-1][turn]
    return [u,v,p.width/2,p.depth/2,k,p.height,c*A-s*B,c*B+s*A]
  })
  for(let j=rebuilt[8];j<rebuilt[8]+rebuilt[9];j++){
    const lot=address(city,j)
    if(lot[4])objects.push(building(rebuilt,lot))
  }
  // Intersect a sight ray with the real oriented room of each fixture,
  // including kiosk overhangs. A free camera eye alone is insufficient.
  function inside([x,z,u,v,y,h,c,s],origin,end,pad){
    const local=([a,b,d])=>[(a-x)*c-(d-z)*s,b-y,(a-x)*s+(d-z)*c]
    const start=local(origin),stop=local(end),low=[-u,0,-v],high=[u,h,v]
    let near=0,far=1
    for(let i=0;i<3;i++){
      const step=stop[i]-start[i],a=low[i]-pad-start[i],b=high[i]+pad-start[i]
      if(abs(step)<1e-7){if(a>0||b<0)return false;continue}
      near=max(near,min(a/step,b/step));far=min(far,max(a/step,b/step))
      if(near>far)return false
    }
    return true
  }
  for(const entry of terrain)if(entry.piece.id.startsWith('shade bench ')){
    const pos=position(entry.x,entry.y,entry.z)
    slots.set(spot(pos),entry.piece)
  }
  const list=visible.slice(),points=[]
  const direction=unit(sub(at,from)),right=unit(cross(direction,[0,1,0])),up=cross(right,direction)
  const project=point=>{
    const delta=sub(point,from),q=dot(delta,direction),m=324/Math.tan(.86172/2)/q
    return fixed([576+m*dot(delta,right),324-m*dot(delta,up),q],1)
  }
  for(const {key,x,y,z,c,s,sizes} of list){
    const p=slots.get(spot([x,y,z]))
    assert(p);assert.equal(key,'street outline '+profile(p));assert.deepEqual(sizes,[p.width,p.height,p.depth])
    const pose=(a,b,d)=>[x+a*c+d*s,y+b,z-a*s+d*c]
    const trunk=project(pose(-.829,1.256,-.041))
    const distance=hypot(x-from[0],y-from[1],z-from[2])
    tag=theme+'/'+p.id
    const samples=[]
    target=[x,y,z]
    for(const [admit,d] of [[0,5],[1,5],[2,4],[2,19],[2,84],[2,188],[2,196]]){
      level=admit
      frame(pose(0,1.65,d))
      const want=d>192?'':d>=81||!admit?key:(d<=18&&admit===2?'hardware ':'fixture ')+p.id
      const actual=visible[0]?.key??''
      if(visible.length>(want?1:0)||actual!==want)note('admission '+admit+'/'+d+' '+actual+' expected '+want)
      samples.push(actual)
    }
    placements.push({id:p.id,trunk,distance:+distance.toFixed(2),xyz:fixed([x,y,z]),samples})
    points.push({id:p.id,pose,rank:name==='range'&&trunk[2]>0?abs(trunk[0]-896)+abs(trunk[1]-270):distance})
  }
  target=undefined
  console.log('captured ward',i,'measured slots',slots.size,'admissions',placements.length*7,JSON.stringify(placements.slice(0,2)))
  if(name==='range'&&!placements.some(({trunk:[u,v,d]})=>abs(u-896)<40&&abs(v-270)<67&&d>9&&d<28))
    note('recorded tree missing from Range post-street')
  points.sort((a,b)=>a.rank-b.rank)
  const views=[],seen=new Set(),accepted=[]
  level=2
  for(const {id,pose}of points){
    const [a,_,b]=pose(0,0,0)
    const obstacles=objects.filter(([x,z,u,v])=>hypot(x-a,z-b)>.01&&hypot(x-a,z-b)<9+hypot(u,v))
    for(const [kind,choices,focus,fov,claims] of [
      ['tree',[[-2.921,1.657,-5.704],[1.973,1.718,5.857],[2.791,1.86,-5.609],[-.853,2.386,-5.595]],
        [-.116,2.133,0],.893,[[-1.12,4.097,0],[-1.777,2.825,0],[.34,2.808,0],[-1.986,.353,0],[1.8,.445,0]]],
      ['bench',[[1.811,1.604,2.128],[.818,1.456,1.898],[-.622,1.51,1.786],[1.394,1.292,1.617]],
        [.288,.607,.081],.833,[[.31,.508,0],[1.21,.491,0]]],
      ['bark',[[-2.457,1.517,1.298],[-1.891,1.512,1.407],[-.83,1.412,1.528],[-.548,1.507,1.68]],
        [-.893,1.158,.001],.846,[[-.73,1.31,0],[-1.023,.717,0]]],
      ['leaves',[[-1.726,2.624,1.741],[-1.026,2.614,1.989],[-2.313,2.841,1.631]],
        [-1.084,2.971,.067],.813,[[-1.538,2.644,.13],[-.639,3.21,.07]]],
    ]){
      const key=name+'-'+kind+'-'+id.slice(-1)
      if(seen.has(key))continue
      const target=pose(...focus)
      for(const eye of choices){
        const origin=pose(...eye)
        if(obstacles.some(o=>inside(o,origin,origin,.245)||inside(o,origin,target,.044)||
          claims.some(mark=>inside(o,origin,pose(...mark),.026)))) continue
        frame(origin)
        const admitted=visible.find(v=>abs(v.x-a)<.001&&abs(v.z-b)<.001)
        if(!admitted||kind!=='tree'&&!admitted.key.startsWith('hardware '))continue
        views.push({name:key,from:fixed(origin,6),at:fixed(target,6),fov,metric:true,wait:186})
        accepted.push([key,admitted.key,fixed([a,b],2)])
        seen.add(key);break
      }
    }
  }
  console.log('camera samples',JSON.stringify(accepted))
  writeFileSync('saplings-views.json',JSON.stringify(views,null,2))
}
console.log('shade bodies',record.length,'issues',flags.size)
for(const item of flags)console.log(item)
process.exitCode=flags.size?1:0
