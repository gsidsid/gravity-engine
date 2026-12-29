// Node 24. Read Frost's live seatplan. Rebuild the original camera across
// its real adjoining terrace, the fixed seat and the affine deck. The plate
// shows raw material and geometry, with scene lighting left to the client.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
const { sub,dot,cross,unit }=await library('../vessel/geometry.ts')
const point=(arr,k)=>arr.slice(3*k,3*k+3)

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






const {viaductBody,viaductBearing}=await library('../urban/viaducts.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {fitSpan,seat}=await library('../urban/viaducts/gussets.ts')
const {accessLots}=await library('access/routes.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {abs,min,max,hypot}=Math
const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
const live=source.capital??source.site?.capital??source
assert.equal(live.gate[6],2,'use the current Frost live.json')
const city=streetPlan(live),axes=new Float32Array(city.walks.length*4)
const masks=sills(city,axes)
const k=city.walks.findIndex(([x,y,z])=>hypot(x+10484.5198,z+1303.0033,y-772)<.02)
assert(k>=0)
const full=new Float32Array(16*city.walks.length)
const alternate=fitSpan(city.walks[k],k,axes,full)
assert(!alternate,'photographed span changed')
const span=full.subarray(k*16,k*16+16),joint=new Float32Array(16)
seat(joint,span,0,1)
const [ax,ay,az]=joint.slice(12)
const sites=[]
for(const [i,w] of city.wards.entries()){
  const [x,z,u,,y,,c,s]=w
  for(const sign of [-1,1]) {
    const distance=hypot(x+u*sign*c-ax,y-ay,z-u*sign*s-az)
    if(distance<.004)sites.push({distance,sign,w,i})
  }
}
assert.equal(sites.length,1)
const {distance,sign,w,i}=sites[0], [x,z,u,v,y,,c,s]=w
console.log('span',k,'ward',i,'bank',sign,'gap mm',distance*1000)
const terrace=[c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1]
const p=(m,a,b,d)=>[(m[12]-ax)+a*m[0]+d*m[8],(m[13]-ay)+b+d*m[9],(m[14]-az)+a*m[2]+d*m[10]]
const local=([a,b,d])=>[a-ax,b-ay,d-az]
const station=(a,b,d)=>p(joint,a,b,d)
const from=local([-10492.369,773.79,-1301.527]),at=local([-10491.697,772.015,-1304.32])
function append(mesh,matrix,make,label){
  const g=new Works(),id=mesh.pos.length/3
  make(g)
  const raw=g.g, X=matrix.slice(0,3),Y=matrix.slice(4,7),Z=matrix.slice(8,11)
  const columns=[cross(Y,Z),cross(Z,X),cross(X,Y)]
  const task=prepareWorks(g,label==='ward',true)
  let r=task.next()
  while(!r.done)r=task.next()
  const {panel,data}=r.value
  assert.equal(raw.idx.length,data.indices.length)
  for(let n=0;n<raw.pos.length/3;n++) {
    mesh.pos.push(...p(matrix,...point(data.position,n)))
    const [v,w,z]=point(raw.norm,n)
    mesh.norm.push(...unit([0,1,2].map(j=>columns[0][j]*v+columns[1][j]*w+columns[2][j]*z)))
    mesh.tint.push(...raw.tint.slice(4*n,4*n+4))
    mesh.finish.push(...[panel[4*n+3],panel[4*n+2]])
    mesh.heated.push(panel[4*n]<-.5)
    mesh.tag.push(label)
  }
  for(const j of raw.idx)mesh.idx.push(id+j)
}
function samples(t){
  const stripes=[]
  for(let j=0;j<t.idx.length;j+=3) {
    const ids=t.idx.slice(j,j+3)
    const [a,b,c]=ids.map(n=>point(t.pos,n)),u=sub(b,a),v=sub(c,a)
    if(min(a[1],b[1],c[1])>.043||max(a[1],b[1],c[1])<-.002)continue
    const den=u[0]*v[2]-u[2]*v[0]
    if(den<1e-13)continue
    const tag=t.tag[ids[0]],heated=ids.every(n=>t.heated[n]),stock=t.finish[2*ids[0]+1]
    stripes.push({a,u,v,den,tag,heated,stock})
  }
  return ([x,,z])=>{
    let y=-Infinity,r
    for(const {a,u,v,den,tag,heated,stock} of stripes){
      const i=((x-a[0])*v[2]-(z-a[2])*v[0])/den
      const j=((z-a[2])*u[0]-(x-a[0])*u[2])/den
      if(i< -1e-7||j< -1e-7||i+j>1.0000001)continue
      const h=a[1]+i*u[1]+j*v[1]
      if(h>y){r={tag,heated,stock,h};y=h}
    }
    return r
  }
}
const seams=[
  [from,at,.85],
  [station(7.158,.847,-1.243),station(6.433,.476,.076),.792],
  [station(7.789,.726,-.885),station(7.738,.027,.203),.856],
]
const W=680,H=382,margin=4,layers=[],issues=[]
for(const detail of [false,true]) {
  const draw={pos:[],norm:[],tint:[],finish:[],idx:[],heated:[],tag:[]}
  append(draw,span,g=>viaductBody(g,9.8,0,'ice',detail),'deck')
  append(draw,joint,g=>viaductBearing(g,9.8,0,'ice',detail),'seat')
  append(draw,terrace,g=>paving(g,'ice',u,v,masks[i],false,w[10]-4,accessLots(live,w),w[11]),'ward')
  const hit=samples(draw),counts={ward:0,deck:0,seat:0}
  let high=0
  for(const d of [-1,1])for(const x of [1.51,2.35,3.19,5.834,6.865,7.067,7.299,7.83,8.349,8.766])
    for(const z of [-.41,-.175,-.134,-.018,-.004,-.002,.002,.026,.042,.075,.139,.203,.237,.271,.277,.28,.289,.417]){
      const q=hit(station(x*d,0,z))
      const label=z<0?'ward':z<.278?'seat':'deck'
      if(!q||q.tag!==label||!q.heated||q.h<-.0001||q.h>.0057||
        x===7.299&&q.stock!==79||
        x===5.834&&(label!=='seat'||detail&&z!==.139)&&q.stock!==77)issues.push({detail,d,x,z,q,label})
      if(q){counts[q.tag]++;high=max(high,q.h)}
    }
  console.log({detail,counts,high})
  for(const [j,[eye,target,angle]] of seams.entries()){
    const {data}=image(draw,eye,target,.5*H/W/Math.tan(angle/2),W*2,H*2)
    const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
    layers.push({input,left:(W+margin)*j,top:detail?H+margin:0})
  }
}
const create={width:W*3+2*margin,height:2*H+margin,channels:3,background:'#253138'}
await sharp({create}).composite(layers).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('purlinWard.jpg')
console.log('purlinWard',issues.length,'issues',issues.slice(0,12))
assert(distance<.0015)
if(issues.length)process.exitCode=1
