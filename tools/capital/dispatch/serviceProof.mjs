// Hosted Node 24. No engine scene required. SHEET=1 also makes a
// registration plate at the same scale and lighting for every prototype.
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {services}=await library('streetside/services.ts')
const {setLine}=await library('letterpress/measure.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const expected={
  'weir-transformer':['11 KV'],'wharf-parcels':['PARCELS'],'sorting-carts':['GLASS','METAL'],
  'glycol-rectifier':['600 V'],'roller-post':['POST'],'fibre-pulper':['PAPER'],
  'rotary-converter':['480 V'],'dispatch-rack':['POST','SEND','TAKE'],'scrap-baler':['SCRAP'],
}
const secondary={
  'glycol-rectifier':['RC-09','LOCK OUT','HOT'],
  'roller-post':['OR-12','TAP CARD','PULL'],
  'fibre-pulper':['DRY ONLY','P-41'],
  'weir-transformer':['HV-21','HIGH VOLTAGE'],
  'wharf-parcels':['QR-17','TAP','R-03',...Array.from({length:10},(_,i)=>String(i+1))],
  'sorting-carts':['G-9','M-5','RINSE','EMPTY'],
  'rotary-converter':['C-419','ISOLATE'],'dispatch-rack':['PT-07','SCAN','10 KG','PULL'],
  'scrap-baler':['HANDS CLEAR','CP-36'],
}
const flags=new Set(),recordings=[]
const txt=p=>p.map(v=>+v.toFixed(4)).join(',')
const at=(a,i)=>a.slice(i*3,i*3+3)
const ref=p=>p.method+'('+txt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
let rays=0,triangles=0,lids=0,openings=0
// Test both installed meshes. A parcel or sheet must pass into a real
// pocket, stop on a solid back, and find a sill, cheeks and upper guard.
function throat(id,faces,fail){
  const post=id==='roller-post'
  if(!post&&id!=='fibre-pulper')return
  const [x,y,z,w,h,depth]=post?[.338,1.28,.577,.72,.212,.452]:[-.319,1.153,.733,.644,.122,.663]
  const limits=[[x-w*.5,x+w*.5],[y-h*.5,y+h*.5],[depth,.97]]
  const axial=[[0,0,-1],[0,1,0],[0,-1,0],[1,0,0],[-1,0,0]]
  const max=post?[.249,.234,.191,.628,.628]:[.164,.213,.19,.539,.539]
  const hit=axial.map(()=>Infinity)
  for(const poly of faces){
    let current=poly
    for(let i=0;i<3&&current.length;i++)for(const s of [-1,1]){
      const at=limits[i][s===1?0:1],cut=[]
      for(let j=0;j<current.length;j++){
        const p=current[j],q=current[(j+1)%current.length],a=s*(p[i]-at),b=s*(q[i]-at)
        if(a>=0)cut.push(p)
        if((a>=0)!==(b>=0))cut.push(p.map((v,k)=>v+(q[k]-v)*a/(a-b)))
      }
      current=cut
    }
    if(current.length)fail('inlet blocked '+txt(poly[0]))
    const [a,b,c]=poly,u=sub(b,a),v=sub(c,a),r=sub([x,y,z],a),m=cross(r,u)
    for(let i=0;i<axial.length;i++){
      const d=axial[i],q=cross(d,v),p=dot(q,u)
      if(Math.abs(p)<1e-10)continue
      const k=dot(v,m)/p,l=dot(r,q)/p,t=dot(m,d)/p
      if(k<=0||l<0||t<0||l+t>1)continue
      hit[i]=Math.min(hit[i],k)
    }
  }
  if(hit.some((p,i)=>p>max[i]))fail('unlined inlet '+txt(hit))
  openings++
}
function sight(tag,faces,points) {
  const eyes=[[-1.65,1.43,3.94],[-1.1,1.84,3.31],[0,1.5,2.21],[1.1,1.84,3.31],[1.65,1.43,3.94]]
  const byHeight=new Map()
  for(const [a,b,c] of points){
    const z=a[2]
    if(!byHeight.has(z))byHeight.set(z,new Map())
    for(const p of [a,b,c,a.map((v,j)=>(v+b[j]+c[j])/3)])byHeight.get(z).set(p.join(),p)
  }
  for(const [height,targets] of byHeight){
    const ahead=faces.filter(([a,b,c])=>Math.max(a[2],b[2],c[2])>height+.00001)
      .map(([a,b,c])=>[a,sub(b,a),sub(c,a)])
    for(const eye of eyes){
      const list=ahead.map(([a,u,v])=>{const h=sub(eye,a),m=cross(h,u);return [a,u,v,h,m,dot(v,m)]})
      for(const t of targets.values()){
        rays++
        const d=sub(t,eye)
        for(const [a,u,v,h,m,r] of list){
          const q=cross(d,v),p=dot(u,q)
          if(Math.abs(p)<1e-10)continue
          const k=r/p
          if(k<1e-5||k>.99999)continue
          const x=dot(h,q)/p,y=dot(d,m)/p
          if(x<0||y<0||x+y>1)continue
          flags.add(tag+' from '+txt(eye)+' hidden by '+txt(a))
          break
        }
      }
    }
  }
}
for(const theme of themes){
  const prototypes=services(theme)
  if(prototypes.length!==3||new Set(prototypes.map(p=>p.category)).size!==3)flags.add(theme+' categories')
  for(const item of prototypes)for(const fine of [false,true]){
    const {width:w,depth:d,height:h,id}=item
    const tag=[theme,id,+fine].join('/'),a=new Works(),done=capture(a)
    item.build(a,fine)
    const g=a.g,parts=done()
    const fail=msg=>flags.add(tag+' '+msg)
    const low=[Infinity,Infinity,Infinity],high=low.map(v=>-v)
    if(!g.idx.length||![g.pos,g.norm,g.uv,g.finish,g.tint].every(arr=>arr.every(Number.isFinite)))fail('buffer')
    if(w>3.6||d>1.82||h>3.8||!expected[id])fail('specification')
    if(a.lamps.length||a.faces.length)fail('side effects')
    for(const p of parts){
      for(let i=0;i<3;i++){low[i]=Math.min(low[i],p.low[i]);high[i]=Math.max(high[i],p.high[i])}
      if(Math.max(-p.low[0],p.high[0])>w*.5+.00001||Math.max(-p.low[2],p.high[2])>d*.5+.00001||
        p.low[1]<-.00001||p.high[1]>h+.00001)fail('outside '+ref(p)+' '+txt(p.low)+' '+txt(p.high))
    }
    if(low[1]>.00001||high[1]<h*.885)fail('height')
    if(g.idx.length/3>(fine?14000:520))fail('triangle budget '+g.idx.length/3)
    for(const p of islands(g,parts))fail('loose '+p.length+' '+p.slice(0,6).map(ref).join(' '))
    for(const hit of skins(g,parts))fail('overlap '+hit)
    const points=[],details=[],faces=[]
    let k=0
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>at(g.pos,j))
      while(k+1<parts.length&&parts[k].end<=ids[0])k++
      const p=parts[k],n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
      if(area<1e-11||ids.some(j=>dot(n,at(g.norm,j))>-.62*area))fail('wind '+ref(p))
      if(p.method==='face'&&p.end-p.start===3&&g.finish[2*ids[0]+1]===70&&g.norm[3*ids[0]+2]>.99999)
        points.push([a,b,c])
      if(p.method==='face'&&p.end-p.start===3&&g.finish[2*ids[0]]===.3538&&g.norm[3*ids[0]+2]>.99999)
        details.push([a,b,c])
      faces.push([a,b,c])
    }
    throat(id,faces,fail)
    const wanted=fine?expected[id].flatMap(w=>setLine(theme,w,1,1,true).sorts).reduce((n,{form:[,,,lid]})=>n+lid.length/3,0):0
    if(points.length!==wanted)fail('civic caps '+points.length+'/'+wanted)
    const usage=fine?(secondary[id]??[]).flatMap(w=>setLine(theme,w,1,1,true).sorts).reduce((n,{form:[,,,lid]})=>n+lid.length/3,0):0
    if(details.length!==usage)fail('duty caps '+details.length+'/'+usage)
    if(fine){
      sight(tag,faces,points)
      sight(tag+' duty',faces,details)
    }
    console.log(tag,'tri',faces.length,'vertices',g.pos.length/3,'caps',points.length,details.length,'extents',txt(low),txt(high))
    triangles+=faces.length
    lids+=points.length+details.length
    recordings.push({theme,id,fine,g,category:item.category})
  }
}

// Software depth buffer, used only on the hosted fixture. Side-by-side
// distant and close masks prove the engineering survives simplification.
function image(g,az,tilt,w){
  const c=Math.cos(az),s=Math.sin(az),u=Math.sin(tilt),v=Math.cos(tilt)
  const z=new Float32Array(w*w).fill(-Infinity)
  const rgb=new Float32Array(w*w*3)
  const vertex=[]
  for(let id=0;id<g.pos.length/3;id++){
    const [x,y,h]=at(g.pos,id),r=x*s+h*c,b=y-1.656
    vertex.push([w*(.5+(c*x-s*h)/4.45),w*(.5-(b*v-r*u)/4.45),r*v+b*u])
  }
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,e]=ids.map(k=>vertex[k])
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],e[0]))),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0],e[0])))
    const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],e[1]))),y1=Math.min(w,Math.ceil(Math.max(a[1],b[1],e[1])))
    const p=sub(b,a),q=sub(e,a),d=p[0]*q[1]-p[1]*q[0]
    if(d<.000001)continue
    const color=ids.map(j=>{
      const [x,y,h]=at(g.norm,j),cast=(x*s+h*c),left=x*c-h*s
      const l=g.finish[2*j+1]===70?1.3:.59+.53*Math.max(0,.79*y+.42*cast-.44*left)+.23*Math.max(0,cast)
      return g.tint.slice(4*j,4*j+3).map(v=>v*l*255)
    })
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1]
      const m=(rx*q[1]-ry*q[0])/d,n=(p[0]*ry-p[1]*rx)/d
      if(m<0||n<0||m+n>1)continue
      const depth=a[2]+m*p[2]+n*q[2],k=y*w+x
      if(depth<=z[k])continue
      z[k]=depth
      for(let j=0;j<3;j++)rgb[3*k+j]=color[0][j]*(1-m-n)+color[1][j]*m+color[2][j]*n
    }
  }
  return {w,z,rgb}
}
function compare(a,b){
  let hit=0,un=0
  for(let i=0;i<a.z.length;i++){
    const left=Number.isFinite(a.z[i]),right=Number.isFinite(b.z[i])
    hit+=left&&right?1:0;un+=left||right?1:0
  }
  return hit/un
}
for(const [turn,tilt] of [[0,0],[-.742,.269],[Math.PI/2,.108]]){
  const samples=recordings.map(p=>({...p,view:image(p.g,turn,tilt,126)}))
  for(let i=1;i<samples.length;i+=2){
    const a=samples[i],ratio=compare(samples[i-1].view,a.view)
    if(!Number.isFinite(ratio)||ratio<.887)flags.add(a.id+' distance silhouette '+turn+' '+ratio)
    if(Math.abs(turn)>1)continue
    for(const b of samples.slice(i+1)){
      if(!b.fine||b.category!==a.category)continue
      const common=compare(a.view,b.view)
      console.log(a.id,b.id,'common',common.toFixed(3))
      if(common>.9)flags.add(a.id+' silhouette match '+b.id+' '+common)
    }
  }
}
if(process.env.SHEET==='1'){
  const {createRequire}=await import('node:module')
  const sharp=createRequire(new URL('station.ts',root))('sharp')
  const size=+(process.env.PITCH??536),ss=2,w=size*ss
  for(const theme of themes){
    const models=recordings.filter(r=>r.theme===theme&&r.fine)
    const cells=[]
    for(const [j,[angle,tilt]]of [[0,.029],[-.624,.296],[2.437,.228]].entries())
      for(const [i,m]of models.entries()){
        const {rgb,z}=image(m.g,angle,tilt,w),data=Buffer.alloc(w*w*3,225)
        for(let k=0;k<z.length;k++)if(Number.isFinite(z[k])){
          let ao=0
          for(const off of [1,-1,w,-w,w+1,w-1,-w+1,-w-1]){
            if(z[k+off]>z[k]+.007)ao+=.047
            if(z[k+off*7]>z[k]+.055)ao+=.029
            if(z[k+off*26]>z[k]+.18)ao+=.019
          }
          for(let c=0;c<3;c++)data[k*3+c]=Math.max(0,Math.min(255,Math.round(rgb[k*3+c]*Math.max(.35,1-ao))))
        }
        const input=await sharp(data,{raw:{width:w,height:w,channels:3}}).resize(size,size).png().toBuffer()
        cells.push({input,left:i*size,top:j*size})
      }
    await sharp({create:{width:size*3,height:size*3,channels:3,background:'#dfdfdf'}})
      .composite(cells).png().toFile('service-'+theme+'.png')
  }
}
console.log({draws:recordings.length,triangles,lids,rays,openings,flags:flags.size})
for(const f of [...flags].slice(0,+(process.env.LIMIT??125)))console.log(f)
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1

