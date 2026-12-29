// Hosted Node 24. Pass a real capital's seatplan/live.json. Compare the
// same occupied apron before, after and following actual vertex packing.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
import {registerHooks} from 'node:module'
// Compare fresh copies of the same ward with and without calling the
// specialist. Only this hosted Node process installs the measurement tap.
globalThis.__observeRain=[]
globalThis.__enableRain=true
const hook=registerHooks({load(url,ctx,next){
  const f=next(url,ctx)
  if(url!==new URL('citykit/kerbs/rainRun.ts',root).href)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const anchor='      const shade=mix(p.seam,p.walk,.36)'
  assert.ok(src.includes(anchor)&&src.includes('banks.push({dx,dz,x,key})'))
  const source=src.replace('banks.push({dx,dz,x,key})','if(!globalThis.__enableRain)return false\n      banks.push({dx,dz,x,key})')
    .replace(anchor,'      globalThis.__observeRain.push({dx,dz,x,key,door,sill,cover,seam,address:gate.address,r:gate.half})\n'+anchor)
  return {...f,source}
}})
const {metal}=await library('../port/metalwork.ts')
const [,knob,stock]=metal.tactile()
assert.ok(stock!==metal.footway()[2]&&knob!==metal.grate()[1])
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
function frame(i){
  const w=city.wards[i],[x,z,u,v,y,,c,s]=w
  const pose=(a,b,d)=>[x+a*c+d*s,y+b,z-a*s+d*c]
  const local=([a,b,d])=>[(a-x)*c-(d-z)*s,b-y,(a-x)*s+(d-z)*c]
  const lots=accessLots(raw,w),{street,cross}=setback(lots)
  const openings=lots.flatMap(l=>l.paths??[]).filter(q=>q.kind==='drive')
  return {i,w,u,v,y,mask:masks[i],lots,street,cross,openings,pose,local}
}
const {rainRun}=await library('kerbs/rainRun.ts')
const {Lines}=await library('../urban/pavement/lines.ts')
const {prepareWorks}=await library('../port/prepared.ts')
hook.deregister()
import {skins} from '../terrace/skins.mjs'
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




const W=687,H=387,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}


const issues=new Map(),views=[],sheets=[]
let key, rays=0, changes=0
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
      hot:panel&&[k,l,m].every(i=>panel[4*i]<-.5),stock:panel?panel[4*k+2]:src.finish[2*k+1],rough:panel?panel[4*k+3]:src.finish[2*k]})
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
      if(!pick||(horizontal?y<pick.y:y>pick.y))pick={y,hot:s.hot,stock:s.stock,rough:s.rough}
    }
    return pick
  }
}

// Only the x run shared by the observed room and casting. Exclude the
// crossing median, distant traffic and other side of the road.
function crop(g,{dx,dz,x,door,sill}){
  const map={...g,idx:[]}
  const l=min(x,door)-9,h=max(x,door)+9
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3)
    let x1=1e4,x2=-1e4,z1=1e4,z2=-1e4
    for(const i of ids){
      const u=g.pos[3*i]*dx,v=g.pos[3*i+2]*dz
      x1=min(u,x1);x2=max(u,x2);z1=min(v,z1);z2=max(v,z2)
    }
    if(x2<l||x1>h||z2<2.9||z1>sill+.22)continue
    map.idx.push(...ids)
  }
  return map
}

function area(g,pieces){
  let total=0
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3)
    const [a,b,c]=ids.map(k=>point(g.pos,k)),m=cross(sub(b,a),sub(c,a))
    const y=point(g.norm,ids[0])
    if(pieces&&hypot(...m)>1e-10&&dot(y,m)>=0)flag('winding',a,b,c,y)
    // Flanges with a vertical return have zero projection. Exclude
    // the few leaf and paper triangles resting on the clear verge.
    const z=abs(a[2])
    if(a[1]>0||b[1]>0||c[1]>0){
      if(z>way+.129005&&z<way+.283&&[a,b,c].every(p=>abs(p[2])>way+.129005))continue
    }
    total-=m[1]*.5
  }
  return total
}
function shell(g,b){
  const {pos:p,idx,norm:n,finish}=g
  for(const a of [p,n,finish])if(!a.every(Number.isFinite))flag('stream')
  const high=[0,0,0],low=[0,0,0]
  for(let i=0;i<p.length;i++){
    if(i%3===1&&(p[i]<-.0271||p[i]>.1021))flag('gauge',p[i])
  }
  const slice=crop({pos:p,idx,norm:n,finish},b)
  for(const hit of skins(slice,[{method:'surface',low,high,end:p.length/3}]))flag('overlap',hit)
}

function survey(g,b){
  const {x,key:hash,dx,dz,door,sill,cover,seam,r}=b
  const local=crop(g,b)
  const top=raycaster(local,dx,dz,false),front=raycaster(local,dx,dz,true)
  const point=(x,z,lo=-.0001,hi=.0001,kind,rough)=>{
    const v=top(x,z)
    if(!v||v.y<lo||v.y>hi||kind&&v.stock!==kind||rough!==undefined&&!(abs(v.rough-rough)<.00001))flag('contact',x,z,lo,hi,kind,v)
    return v?.y??0
  }
  const n=hash&2?9:11
  for(let i=0;i<n;i++){
    const u=x-.61+(i+.5)*1.22/n
    point(u,way-.166,-.0271,-.0269)
    point(u+.033,way-.166)
  }
  const methods=new Set()
  for(let j=0;j<137;j++){
    const u=x-4+8*(j+.341)/137
    for(const z of [3.027,3.269,4.677,5.413,5.57])point(u,z,-.0001,.0001,z===5.57?77:0)
    const v=point(u,way+.083,.08,.1021)
    const u1=door+(2*(j+.67)/137-1)*(r+.11)
    for(const q of [.026,.229,.25,.298,.31,.365,.421,.536,.784,1.82,2.742,4.068]){
      const zz=sill-q
      point(u1,zz,-.0052,.0001)
    }
    if(Math.abs(u1-door)<1.05)point(u1,sill-.31,-.0001,.0001,stock,knob)
    if(v<.0901)flag('body seam',u,v)
  }
  for(let i=0;i<82;i++){
    const u=x+(i+.31)*1.2/82-.6
    const a=front(u,.039)
    if(!a)flag('lost face',u)
    else methods.add(+(a.y-way).toFixed(2))
    point(u,way+.085,.1019,.1021)
    point(u,way+.303,-.0052,.0001)
    const j=cover+.94*(2*(i+.36)/82-1)
    for(const v of [-.334,-.211,-.133,-.043,.071,.161,.292,.392])point(j,seam+v,-.0052,.0001)
  }
  if(!methods.has(.08)||methods.size<2)flag('outlet closed',...methods)
  for(const q of [-.141,.141])point(cover+.448,seam+q,-.0051,-.0049)
}

async function pair(A,B,{dx,dz,x,door,sill,cover,seam},pose){
  const from=(a,b,c)=>[dx*a,b,dz*c]
  const viewsLocal=[
    ['rail',from(cover-2.21,1.51,seam-1.43),from(cover+.391,.02,seam),.951],
    ['channel',from(x-.992,.563,way-1.27),from(x,.023,way+.108),.801],
    ['door',from(door+1.02,1.003,sill-2.422),from(door,0,sill-.448),.585]
  ]
  for(const [i,[name,eye,target,focal]] of viewsLocal.entries()){
    await shot(sheets,0,i,A,eye,target,focal)
    await shot(sheets,1,i,B,eye,target,focal)
    views.push({name:'range-rain-'+name,metric:true,wait:164,from:pose(...eye),at:pose(...target),fov:2*Math.atan(.28125/focal)})
  }
}

function examine(dx,dz,style){
  const g=new Works(),d=new Lines([[across,way],[250,way],[250,33],[across,33]],0x333632)
  const list=[],x=85,street=13,j=dx*(x+8)
  const steps=[[j,dz*street],[j,dz*7.96]]
  if(style==='bend')steps[1][0]+=dx*2
  const lots=[{x:j,z:dz*35,u:style==='thin'?21:38,v:22,paths:[{address:97,source:'door',kind:'walk',half:1.51,steps}]}]
  if(style==='drive')lots.push({paths:[{source:'garage',address:49,kind:'drive',half:3.11,steps:[[x*dx,street*dz],[x*dx,way*dz]]}]})
  const q=rainRun(g,d,palette(theme),lots,list,dx,dz,x,street,621)
  if(q!==(town===0&&style==='broad'&&dx*dz<0))flag('lease filter',dx,dz,style,q)
}
key='fixtures'
for(const dx of [-1,1])for(const dz of [-1,1])for(const style of ['broad','thin','drive','bend'])examine(dx,dz,style)
const selected=town===0?[202,194,223,217]:town===1?[100]:[298]
for(const i of selected){
  key=i
  const {w,lots,street,pose,mask,u,v}=frame(i)
  const draw=enable=>{
    globalThis.__enableRain=enable
    globalThis.__observeRain=[]
    const source=new Works()
    paving(source,theme,u,v,mask,false,w[10]-4,lots,w[11])
    return source
  }
  const off=draw(false),on=draw(true)
  const chosen=globalThis.__observeRain
  const a=off.g,b=on.g
  const gain=(b.idx.length-a.idx.length)/3
  const diff=area(b,true)-area(a,false)
  console.log('Ward',i,{street,baseline:a.idx.length/3,tri:b.idx.length/3,gain,projectedDelta:diff,chosen})
  if(!chosen.length){
    if(i===202&&town===0)flag('missed camera seat',lots.filter(l=>abs(l.x+99)<4))
    if(gain!==0||b.pos.length!==a.pos.length||!b.pos.every((v,k)=>v===a.pos[k]))flag('changed control')
    continue
  }
  if(chosen.length>2||gain>1250*chosen.length||gain<275*chosen.length)flag('complexity',gain)
  if(abs(diff)>.00019)flag('area',diff)
  if(town!==0)flag('climate spill')
  for(const bay of chosen){
    shell(b,bay)
    survey(b,bay)
    changes++
    if(i===202&&bay.dx===-1&&bay.dz===1)await pair(a,b,bay,pose)
  }
  const {data,panel}=drain(prepareWorks(on,false,true))
  for(const bay of chosen)survey({idx:data.indices,pos:data.position,norm:data.normal,panel},bay)
}
if(sheets.length){
  await plate(sheets,2,3,'rainbank.jpg')
  writeFileSync('rainbank.json',JSON.stringify(views,null,2))
}
if(town===0&&(!changes||views.length!==3))flag('cinema not exercised',changes)
for(const [k,v] of issues)console.log(k,JSON.stringify(v))
console.log({site,changes,rays,issues:issues.size})
assert.equal(issues.size,0)
