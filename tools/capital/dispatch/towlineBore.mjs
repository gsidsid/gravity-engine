// Hosted. THEMES=alpine SHEET=1 node tools/capital/dispatch/towlineBore.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet,lamps}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=834,H=483,gap=6
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,hypot,cos,sin}=Math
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
    if(a[2]<=0||b[2]<=0||c[2]<=0)continue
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




// Measure the first exposed triangle through a nominated exterior point.
// Report actual coat and optical channel, not just the emitter count.
function hit(g,axis,hand,h,v){
  const {pos,idx,finish,uv,norm}=g
  let d=-Infinity,mat=-1,band=-1
  for(let j=0;j<idx.length;j+=3){
    const i=idx[j],k=3*i,r=3*idx[j+1],l=3*idx[j+2],x=2-axis
    if(norm[k+axis]*hand<.01)continue
    const u=pos[r+x]-pos[k+x],w=pos[l+x]-pos[k+x],X=h-pos[k+x]
    const a=pos[r+1]-pos[k+1],b=pos[l+1]-pos[k+1],Y=v-pos[k+1]
    const f=u*b-w*a
    if(abs(f)<1e-13)continue
    const c=(X*b-Y*w)/f,e=(u*Y-a*X)/f
    if(c<0||e<0||c+e>1)continue
    const newD=hand*((1-c-e)*pos[k+axis]+c*pos[r+axis]+e*pos[l+axis])
    if(newD<=d)continue
    d=newD
    mat=finish[2*i+1]
    band=Math.floor((-4-uv[2*i+1])*.5)
  }
  return {d:+d.toFixed(6),mat,band}
}

// Measure assembled production fronts, not the insert in isolation.
// Independent cross-section and sight cones, retaining the full wheel,
// junction and overlap tests in haulFit, fleetcheck and coachwork.
const stock={
  alpine:[[8490,34142,73830],[8870,34962,82647]],
  ice:[[8494,34238,73970],[8870,34962,81964]],
  badlands:[[8594,34310,74434],[8870,34962,82172]],
}
let rays=0,samples=0
const mm=v=>+(v*1000).toFixed(3)
const angles=[-.628,-.244,0,.244,.628]
function sight(g){
  const t=[]
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(j=>point(g.pos,j))
    if(max(a[2],b[2],c[2])<3.15)continue
    t.push([a,sub(b,a),sub(c,a)])
  }
  return (p,a,h)=>{
    const d=[sin(a),h,cos(a)]
    rays++
    for(const [root,u,v] of t){
      const w=cross(d,v),det=dot(w,u)
      if(abs(det)<1e-14)continue
      const r=sub(p,root),q=cross(r,u)
      const x=dot(w,r)/det,y=dot(q,d)/det,z=dot(q,v)/det
      if(x>=0&&y>=0&&x+y<=1&&z>1e-5)return root.map(mm).join(',')
    }
    return null
  }
}
function fore(g,d,key){
  const [x,y,z]=lamps[2],cast=sight(g)
  const read=(a,b)=>{
    samples++
    return hit(g,2,1,a,b)
  }
  let core=0,registered=0,minReturn=Infinity,first=Infinity
  for(const s of [-1,1]){
    const optical=(u,v,depth,band)=>{
      const p=[s*(x+u),y+v,z-depth],q=read(p[0],p[1])
      check(q.band===band&&abs(q.d-p[2])<1e-5,key,'beam seat',p.join(','),JSON.stringify(q))
      for(const a of angles)for(const h of [-.105,.014,.219]){
        const block=cast(p,a,h)
        check(!block,key,'shade',p.map(mm),a,h,block)
      }
      registered++
    }
    for(const u of [-.178,-.114,-.055,0,.087])
      for(const v of [0,.019])optical(u,v,0,5)
    for(const h of [-.043,-.004,.028])optical(.183,h,0,9)
    for(const u of [-.131,.044]){
      const depth=d?.027:.056
      optical(u,-.058,depth,5)
      const flange=read(s*(x+u),y-.0185).d
      const lens=read(s*(x+u),y-.058).d
      first=min(first,lens)
      // Each low-beam stop lies behind the armoured face, yet ahead
      // of the floor of its pocket. At close range it has a cut bezel.
      const rim=read(s*(x+.246),y-.023).d
      const pan=read(s*(x-.042),y-.058).d
      check(rim-lens>.009&&lens-pan>.012,key,'housing',u,mm(rim),mm(lens),mm(pan))
      if(d)check(flange-lens>.002,key,'missing lens ring',u,mm(flange),mm(lens))
      core++
    }
    // The shoe is solid, with a visible hole each side of the pull pin.
    const pin=read(s*.807,.903).d
    // Cast through the actual eyes to the pressed back plate. The tow
    // link has a 48 mm clear eye over the 42 mm pin. No unused buffer
    // hardware may project through either tangency of the forging.
    for(const side of [-1,1])for(const u of [.024,.031,.049,.063,.075,.083]){
      for(const y of [.873,.887,.903,.92,.932]){
        const floor=read(s*(.807+u*side),y)
        // Each outboard ray at centre height crosses the chamfer of
        // a 12 mm hex retainer, carried on that same plane at detail 2.
        const stud=u===.083&&y===.903&&d===2
        check(stud?floor.d>3.163&&floor.d<3.1664:abs(floor.d-3.161)<.00012,
          key,stud?'retainer':'pocket backing',s,side*u,y,mm(floor.d))
      }
    }
    for(const u of [-.045,.045]){
      const pos=s*(.807+u),link=read(pos,.903).d
      const lower=read(pos,.844).d,upper=read(pos,.962).d
      minReturn=min(minReturn,min(lower,upper)-link)
      check(pin-link>.034&&min(lower,upper)-link>.046,key,'pull',u,mm(pin),mm(link),mm(lower),mm(upper))
    }
  }
  if(d){
    const crest=read(.017,.476).d
    check(crest>=3.214&&crest<3.22,key,'crest blocked',mm(crest))
  }
  return {registered,core,minJaw:mm(minReturn),pupil:mm(first)}
}
function cooler(g,d,key){
  // A lateral line crosses shutters, gaps and rim at a fixed station.
  const path=[]
  for(let i=-29;i<=29;i++){
    const r=hit(g,0,1,1.604,1.302+.005*i)
    samples++
    path.push(r.d)
  }
  let open=0,returning=0,peak=0,old=false
  for(const x of path.slice(5,-5)){
    if(x<=1.102)open++
    if(x>1.12&&!old)returning++
    peak=max(peak,x)
    old=x>1.12
  }
  const lip=max(...path),well=min(...path)
  check(open>1&&returning>=d+2&&lip-well>.038,key,'side aperture',open,returning,mm(peak),mm(well),mm(lip))
  return {open,returning,depth:mm(lip-well)}
}
const poses=[
  [[-3.82,1.81,7.596],[0,1.017,1.838],1.17],
  [[1.878,1.515,5.907],[.296,.879,2.945],1.168],
  [[-.373,.731,4.487],[-.737,.725,3.132],1.227],
  [[1.16,.883,4.318],[.728,.764,3.187],1.042],
  [[2.99,1.592,2.57],[.97,1.348,1.942],1.023],
  [[1.671,2.531,3.914],[.747,1.447,2.415],1.233],
]
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const [m,id] of [2,7].entries())for(const d of [0,1,2]){
    const w=new Works(),g=w.g
    fleet(w,theme,id,d)
    const key=[theme,id,d].join('/'),tri=g.idx.length/3
    const delta=tri-stock[theme][m][d]
    check(delta<[416,1330,2590][d],key,'added triangles',delta)
    const nose=fore(g,d,key),sieve=id===2?cooler(g,d,key):null
    console.log(key,JSON.stringify({tri,delta,nose,sieve}))
    if(!sharp||d!==2)continue
    for(const [i,pose] of poses.slice(0,id===2?6:2).entries()){
      const p=6*m+i,{data}=image(g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:(p%2)*(W+gap),top:Math.floor(p/2)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gap)*2-gap,height:(H+gap)*4-gap,channels:3,background:'#1c232a'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('towlineBore-'+theme+'.jpg')
}
console.log({rays,samples,issues:flags.size})
for(const entry of flags)console.log('FAIL',entry)
if(flags.size)process.exitCode=1
