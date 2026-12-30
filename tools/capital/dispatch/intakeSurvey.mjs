// Hosted Node 24. PLATES=1 THEMES=ice node tools/capital/dispatch/intakeSurvey.mjs seatplan/live.json
// Compare the garage wall to kerbwalk1404. Build the legacy wall once in
// isolation, then measure each active placement through the street worker.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
const legacy=String.raw`function baseline(...args){
// All the equipment is on the immobile side of the ramp. The 3.5 m
// headroom plate allows for a moving vehicle cresting the upper floor.
function marker(b:Yard,x:number,y:number,z:number,w:number,h:number){
  const {box,sign,mid}=b
  box(b.frame,x,y,z-.264,w+.151,h+.112,.362,.038)
  box(b.paint,x,y,z-.103,w+.053,h-.037,.153,.016)
  if(!mid)return
  sign('P',x,y,z,w,h,paper,b.paint,true)
  box(iron,x,y-h*.5-.42,z-.292,w-.095,.719,.481,.041)
  sign('3.5 M',x,y-h*.5-.398,z-.048,w-.215,.57,b.light,iron,true)
}

// Tall anchor cheeks pick up the ends of the gate girder. The cavity
// between each pair holds a perforated retainer and a concrete downstand.
function abutment(b:Yard,a:number,d:number){
  const {t,box,v,mid,fine}=b
  const width=d-a,x=(a+d)*.5
  const n=b.family===99?1:b.family===100?2:3
  const step=(width-.914)/n
  box(b.skin,x,7.606,v-1.318,width+.063,1.741,2.454)
  box(b.earth,x,4.461,v-1.732,width-.194,.727,1.858)
  box(b.frame,x,1.652,v-1.898,width-.839,1.683,1.376)
  for(let j=0;j<=n;j++){
    const q=x+step*(j-n*.5)
    box(b.stone,q,3.68,v-1.462,.919,7.325,2.247)
    box(b.skin,q,1.111,v-1.414,1.27,2.146,2.573,.071)
    if(!mid)continue
    box(b.frame,q,4.504,v-.399,.78,1.522,.341,.052)
    for(const h of [4.133,4.919]){
      t.pipe(steel,[q,h,v-.308],[q,h,v-.159],.267,fine?16:8)
      if(!fine)continue
      t.pipe(seal,[q,h,v-.204],[q,h,v-.127],.212,14)
      t.pipe(nickel,[q,h,v-.144],[q,h,v-.069],.09,6)
      for(const s of sides)
        box(iron,q+s*.261,h+.241,v-.231,.072,.08,.047,.012)
    }
    if(fine)for(const hand of sides){
      const u=q+hand*.298
      t.pipe(iron,[u,2.609,v-.381],[u,2.609,v-.323],.043,8)
      t.pipe(iron,[u,3.284,v-.382],[u,3.284,v-.329],.043,8)
    }
  }
  // A deep service slot under the sheltered walkway. A galvanized
  // integral channel empties into the drain at the left-most footing.
  for(let i=0;i<n;i++){
    const q=x+step*(i-(n-1)*.5)
    box(b.earth,q,5.787,v-1.924,step-1.03,1.948,1.332)
    if(!mid)continue
    box(iron,q,1.718,v-1.209,step-1.278,1.402,.213)
    const rows=fine?7:3
    for(let j=0;j<rows;j++)
      box(steel,q,1.143+j*1.154/(rows-1),v-1.038,step-1.356,fine?.063:.117,.269)
    box(b.frame,q,6.643,v-.964,step-1.174,.342,1.526)
    box(b.light,q,6.483,v-.647,step-1.688,.084,.194)
    if(fine)for(const hand of sides)
      box(b.frame,q+hand*step*.353,1.704,v-.937,.083,1.334,.127)
  }
  // Slip bearings are exposed above the recess, with a real reveal
  // between the vertical load spreader and the illuminated face.
  const p=d-step*.5-.451
  box(b.skin,p,5.944,v-1.048,3.633,3.526,1.669)
  marker(b,p,6.294,v-.116,3.071,2.321)
  if(!fine)return
  formedTube(t,steel,[[a+.413,6.153,v-.417],[a+.913,6.167,v-.579],
    [a+.972,1.031,v-.564],[a+.94,.687,v-1.712]],.096,.217,9)
  for(const h of [1.788,3.087,5.673])
    box(iron,a+.901,h,v-.614,.36,.119,.338,.021)
}

// The frost room has a common hot plenum with a separate return for each
// cartridge. Hinged insulated doors protect the local thaw pump and drain.
function melt(b:Yard,a:number,d:number){
  const {box,v,t,mid,fine}=b
  const x=(a+d)*.5,w=d-a
  const n=b.family===99?2:b.family===100?3:4
  const spacing=(w-.684)/n
  box(b.frame,x,4.221,v-1.833,w-.127,8.216,1.842,.113)
  box(b.paint,x,7.871,v-1.348,w+.117,1.016,2.336,.067)
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)*.5)*spacing,l=spacing-.176
    box(b.skin,u,3.914,v-1.289,l,6.751,1.573,.148)
    box(b.frame,u,1.881,v-.653,l-.258,2.417,.588,.062)
    if(!mid)continue
    b.lid(b.stone,u,1.894,v-.286,l-.439,2.205,.266,.108)
    const h=5.319,z=v-.394
    if(i!==n-1){
      box(iron,u,h,z-.133,l-.612,3.222,.297,.072)
      const rows=fine?9:4
      for(let j=0;j<rows;j++)
        box(j%3===0?b.skin:steel,u,h-1.251+j*2.497/(rows-1),z+.041,
          l-.837,fine?.108:.189,.179,.023)
      if(fine)for(const s of sides)
        box(b.frame,u+s*(l*.5-.533),h,z+.129,.108,3.251,.176,.016)
    }
    for(const hand of sides){
      const q=u+hand*(l*.5-.657)
      box(b.paint,q,1.761,v-.277,.203,.773,.143,.024)
      if(fine){
        t.pipe(steel,[q,1.411,v-.184],[q,2.106,v-.184],.059,8)
        for(const y of [1.497,2.039])
          box(nickel,q,y,v-.224,.169,.083,.129,.011)
      }
    }
  }
  marker(b,x+(n-1)*.5*spacing,5.851,v-.229,Math.min(3.01,spacing-.526),2.154)
  if(!mid)return
  const face=v-.774
  box(b.frame,x,.338,face,w-.317,.557,1.097,.037)
  box(iron,x,.186,v-.159,w-.741,.196,.285,.032)
  box(b.light,x,.558,v-.232,w-.926,.061,.147)
  t.pipe(iron,[a+.382,7.412,v-.552],[d-.354,7.412,v-.552],.204,10)
  if(!fine)return
  for(let i=0;i<n;i++){
    const q=x+spacing*(i-(n-1)*.5)
    t.pipe(nickel,[q-.189,7.412,v-.552],[q+.192,7.412,v-.552],.249,12)
    box(b.light,q,3.213,v-.503,spacing-.859,.067,.111)
    for(let j=0;j<8;j++)box(steel,q+spacing*(j-3.5)*.114,.192,v-.057,.079,.133,.087)
  }
}

// Dust collection at the tyre wash. A tangential intake feeds each
// cyclone, which discharges into the sealed bin under its own gate valve.
// The catwalk bends around the return duct instead of covering the ramp.
function dust(b:Yard,a:number,d:number){
  const {box,t,v,fine,mid,paint}=b
  const rust=metal.grit(0x8e5637)
  const w=d-a,span=w-3.769
  const n=b.family===99?1:b.family===100?2:4
  const step=span/n,cz=v-1.309
  box(iron,a+span*.5,7.674,v-1.786,span+.326,1.342,1.673,.083)
  box(b.earth,d-1.701,4.25,v-1.412,3.372,8.452,2.341,.197)
  box(b.frame,d-1.725,6.449,v-.317,3.022,2.744,.267)
  marker(b,d-1.734,6.134,v-.113,2.804,2.106)
  for(let i=0;i<n;i++){
    const x=a+step*(i+.5)
    box(iron,x,1.272,v-1.451,step-.641,2.476,2.214,.094)
    box(rust,x,1.354,v-.472,step-1.012,1.814,.478,.041)
    t.pipe(b.frame,[x,2.279,cz],[x,4.164,cz],.293,mid?11:6,.78)
    t.pipe(paint,[x,4.109,cz],[x,6.771,cz],.801,fine?18:9)
    t.pipe(steel,[x,6.723,cz],[x,7.323,cz],.597,fine?14:8)
    if(!mid)continue
    for(const h of [4.334,6.502])
      t.pipe(iron,[x,h,cz],[x,h+.169,cz],.877,fine?18:9)
    box(rust,x+.653,6.192,cz-.692,.742,.594,1.579,.071)
    box(seal,x,2.65,cz,1.139,.299,.918,.053)
    for(const s of sides){
      box(ochre,x+s*.611,.833,v-.237,.227,.628,.148,.018)
      if(fine){
        const a=x+s*1.238
        t.pipe(iron,[a,.452,v-.343],[a,2.181,v-.343],.068,8)
        t.pipe(steel,[a,1.213,v-.282],[a,1.741,v-.282],.051,7)
      }
    }
    if(!fine)continue
    formedTube(t,steel,[[x,2.672,cz-.168],[x-.896,2.672,cz-.127],
      [x-.963,3.712,cz-.124],[x-.944,3.744,cz-1.238]],.052,.161,9)
    for(const j of [1.079,1.428,1.773])box(steel,x,j,v-.222,.552,.066,.092)
  }
  if(!mid)return
  const l=a+.278,r=d-3.291
  box(b.frame,(l+r)*.5,3.156,v-.533,r-l,.246,.797)
  box(ochre,(l+r)*.5,3.081,v-.142,r-l-.116,.119,.104)
  const m=n*2+1
  for(let j=0;j<=m;j++){
    const x=l+.118+(r-l-.236)*j/m
    box(iron,x,3.748,v-.207,.099,1.187,.122)
    if(!fine)continue
    t.beam(steel,[x,2.897,v-2.533],[x,3.087,v-.298],.128,.093)
    box(nickel,x,3.611,v-.142,.132,.266,.071)
  }
  for(const y of [3.687,4.258])
    t.pipe(steel,[l,y,v-.164],[r,y,v-.164],.052,8)
  if(fine){
    const x=d-1.831
    box(b.frame,x,2.216,v-.285,1.774,3.074,.258,.041)
    b.lid(rust,x,2.177,v-.108,1.581,2.793,.131,.106)
    for(let j=0;j<7;j++)box(iron,x,1.013+j*.171,v-.086,1.147,.053,.097)
  }
}

function intake(b:Yard,edge:number){
  const {v,u}=b
  const a=-u+.584,d=edge-.396
  b.slab(b.stone,-u+.387,edge,-v+.316,v-2.441,0,8.811)
  b.box(b.earth,(d+a)*.5,.194,v-1.439,d-a+.243,.384,2.428)
  if(b.ice)melt(b,a,d)
  else if(b.dry)dust(b,a,d)
  else abutment(b,a,d)
}

 return intake(...args)
}`
const hook=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url!==new URL('citykit/garages/intake.ts',root).href)return f
  let text=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const edit=text.replace('export function intake(', 'function inspected(')
  assert.notEqual(text,edit)
  return {...f,source:edit+'\nexport '+legacy+
   '\nexport function intake(...q){return globalThis.intakeCapture(inspected,q)}\n'}
}})
const {sub,dot,unit,cross}=await library('../vessel/geometry.ts')
const {baseline}=await library('garages/intake.ts')
const {drawStreet}=await library('../view/streetModels.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {garagePlot,rampX,rampHalf}=await library('garages/plan.ts')
const {property}=await library('garages/parcel.ts')
const {yard}=await library('garages/yard.ts')
const {building,address}=await library('../urban/chart.ts')
const {way}=await library('../urban/pavement/surface.ts')
hook.deregister()
const point=(a,i)=>[a[3*i],a[3*i+1],a[3*i+2]]
const finish=f=>{let q=f.next();while(!q.done)q=f.next();return q.value}
const photos=process.env.PLATES==='1'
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
const sharp=photos&&createRequire(new URL('station.ts',root))('sharp')




const W=730,H=405,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}


const plan=process.argv[2]?.endsWith('.json')&&JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=plan&&(plan.capital??plan.site?.capital??plan)
const live=plan&&['alpine','badlands','ice'][city.gate[6]]
const edge=rampX-rampHalf
const sites={alpine:[194,2244,100],ice:[201,1981,99],badlands:[1798,22763,101]}
const views=(theme,f,L)=>{
 const {u,v}=property(f)
 const right=theme==='ice'?-19.978:theme==='alpine'?-21.721:-24.711
 const local=[
 ['approach',[-7.707,1.417,v+L+3.144],[-14.22,.37,v+L-2.4],.89],
 ['flank',[-15.3,1.554,v+3.316],[right,1.814,v-.6],.797],
 ['head', [right-1.01,1.658,v+4.692],[right,1.62,v-.216],.721],
 ['anchor',[-19.42,1.136,v+1.685],[-18.932,1.245,v-.383],.928],
 ['gallery',[-u+1.332,1.515,v+4.934],[-19.16,2.129,v-.509],.834],
 ['upper',[right+.893,1.737,v+7.174],[right,3.661,v-.841],1.008]]
 return local
}
if(city){
 const [j,i,f]=sites[live],w=city.wards[j],q=garagePlot(city,w)
 assert(q&&q.i===i&&q.family===f&&q.variant===3,'garage site changed')
 const [x,z,,,y,,c,s]=building(w,address(city,i))
 const door=([a,h,d])=>[x+c*a+s*d,y+h,z-s*a+c*d].map(v=>+v.toFixed(6))
 const prefix={alpine:'range',ice:'frost',badlands:'copper'}[live]
 const poses=views(live,f,q.edge-way).map(([name,from,at,fov])=>({
  name:prefix+'-intake-'+name,metric:true,from:door(from),at:door(at),fov,wait:181
 }))
 writeFileSync('intakeFace-'+live+'.json',JSON.stringify(poses,null,2)+'\n')
 console.log(live,'#399 site',j,i,q.edge,JSON.stringify(poses))
}
const problems=new Map()
const issue=(tag,...detail)=>{
 if(!problems.has(tag))problems.set(tag,[])
 const out=problems.get(tag)
 if(out.length<4)out.push(detail)
}
const box=()=>[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]]
function measure(fn,[b,limit]){
 const {t}=b,lo=t.pos.length/3,first=t.idx.length,sign=b.sign,markers=[]
 assert.equal(limit,edge)
 b.sign=(...args)=>{markers.push(args);return sign(...args)}
 fn(b,limit)
 b.sign=sign
 const hi=t.pos.length/3,last=t.idx.length,lum=[],bounds=box(),raw=t.content()
 for(let i=lo;i<hi;i++){
   const p=point(t.pos,i)
   for(let a=0;a<3;a++){
     bounds[0][a]=Math.min(bounds[0][a],p[a]);bounds[1][a]=Math.max(bounds[1][a],p[a])
   }
   if(raw.finish[2*i+1]===70)lum.push(...p,...point(t.norm,i),...raw.tint.slice(i*4,i*4+4))
 }
 return {lo,hi,first,last,tri:(last-first)/3,markers,lum,bounds}
}
// Orthographic sampling from outside the box. Measure the actual variation
// through covers, stops, shanks and lips, not occluded backing geometry.
function profile(tag,source,r,u,v){
 // Use centres of cells covering the whole cast wall. The wall starts at
 // -u+.387. The old .368+.038/2 landed exactly on that edge, susceptible
 // to projection roundoff on all three unchanged baseline walls.
 const xmin=-u+.387,xmax=edge
 const cols=Math.ceil((xmax-xmin)/.038),rows=61
 const X=x=>(x-xmin)*cols/(xmax-xmin),Y=y=>(y-.382)/.042
 const d=new Float64Array(cols*rows).fill(Infinity),m=new Int16Array(d.length)
 for(let j=r.first;j<r.last;j+=3){
   const indices=source.idx.slice(j,j+3)
   const [p,q,t]=indices.map(i=>{const [x,y,z]=point(source.pos,i);return [X(x),Y(y),v-z]})
   const a=sub(q,p),b=sub(t,p),det=a[0]*b[1]-a[1]*b[0]
   if(Math.abs(det)<1e-10)continue
   const left=Math.max(0,Math.floor(Math.min(p[0],q[0],t[0])))
   const right=Math.min(cols,Math.ceil(Math.max(p[0],q[0],t[0])))
   const bottom=Math.max(0,Math.floor(Math.min(p[1],q[1],t[1])))
   const top=Math.min(rows,Math.ceil(Math.max(p[1],q[1],t[1])))
   const stock=source.finish[2*indices[0]+1]
   for(let y=bottom;y<top;y++)for(let x=left;x<right;x++){
     const x0=x+.5-p[0],y0=y+.5-p[1],h=(x0*b[1]-y0*b[0])/det,k=(y0*a[0]-x0*a[1])/det
     if(h< -1.e-10||k< -1.e-10||h+k>1+1.e-10)continue
     const z=p[2]+h*a[2]+k*b[2],index=x+cols*y
     if(z<d[index]){d[index]=z;m[index]=stock}
   }
 }
 const bins=new Set(),material=new Set()
 for(let i=0;i<d.length;i++)if(d[i]<1.73){bins.add(Math.floor(d[i]*100));material.add(m[i])}
 if(!d.every(Number.isFinite)||Math.min(...d)<-.0001)issue(tag+' missed building',d.filter(Number.isFinite).length,d.length)
 return [d.length,bins.size,material.size]
}
function mesh(w){
 const {pos,norm,tint,finish}=w.g.content()
 return {pos,norm,tint,finish,idx:w.g.idx}
}
let draws=0,samples=0,metal=0,hot=0
for(const theme of (process.env.THEMES??(live||'alpine,ice,badlands')).split(',')){
 const [j,,target]=sites[theme]
 const shots=[]
 for(const family of [99,100,101])for(const level of [0,1,2]){
   const {u,v}=property(family)
   const old=new Works(),o=measure(baseline,[yard(old,theme,family,level),edge])
   const bp=profile('legacy '+theme+family,mesh(old),o,u,v)
   for(const variant of [1,2,3]){
    const tag=[theme,family,variant,level].join('/'),g=new Works()
    let count=0,r
    globalThis.intakeCapture=(fn,p)=>{r=measure(fn,p);count++}
    drawStreet(g,{theme,family,variant,level})
    draws++
    assert.equal(count,1,tag+' active')
    assert.deepEqual(r.markers,o.markers,tag+' unaffected lettering')
    assert.deepEqual(r.lum,o.lum,tag+' unaffected illum')
    const [l,h]=r.bounds
    if(l[0]<-u||h[0]>edge+.00001||l[1]<-.00001||h[1]>8.81101||h[2]>v+.00001||l[2]<-v)issue(tag+' footprint',r.bounds)
    const source=mesh(g),test=profile(tag,source,r,u,v)
    samples+=test[0]
    if(level===2&&(test[1]<10||test[2]<4))issue(tag+' relief',bp,test)
    if(r.tri-o.tri>[520,3400,7500][level])issue(tag+' triangle growth',r.tri-o.tri)
    if(variant===3&&family===target&&photos){
      const local=views(theme,family,theme===live?garagePlot(city,city.wards[j]).edge-way:6.93)
      const show=level===2?[1,2,3,4,5,0]:[1,5]
      for(const [i,key] of show.entries()){
        const [,from,at,fov]=local[key]
        await shot(shots,level===2?2+Math.floor(i/2):level,i%2,source,from,at,.5*H/W/Math.tan(fov*.5))
      }
    }
    const {panel,data:{position:P,normal:N}}=finish(prepareWorks(g,false,true))
    const station=-(384+(theme==='ice'?32:theme==='badlands'?64:0)+v)
    let warm=0,coils=0,returnBlades=0
    for(let i=r.lo;i<r.hi;i++){
      const stock=panel[4*i+2],chart=panel[4*i+1],heat=panel[i*4]
      if((stock>=64&&stock<=68)||stock===72||stock===74){
        if(chart!==station)issue(tag+' registration',i,stock,chart,station)
        metal++
      }
      if(heat<-.5){
        const [x,y,z]=point(P,i)
        if(theme!=='ice'||level===0||N[i*3+1]<=.7||x>=edge||z>v||z<v-.497||y<.813||y>6.837||y>2.7&&y<3.71)
           issue(tag+' heat escape',x,y,z,N[3*i+1])
        warm++
        if(y<2.7)coils++
        if(y>3.71)returnBlades++
      }
    }
    if(theme==='ice'&&level>0&&(!coils||!returnBlades))issue(tag+' inactive return',coils,returnBlades)
    hot+=warm
    if(variant===3)console.log(tag,{old:o.tri,tri:r.tri,delta:r.tri-o.tri,oldDepth:bp[1],depth:test[1],stocks:test[2],coils,returnBlades})
   }
 }
 if(photos)await plate(shots,5,2,'intakeFace-'+theme+'.jpg')
}
console.log({draws,samples,metal,hot,failures:problems.size})
for(const [tag,data]of problems)console.log(tag,data)
assert(draws>=27&&metal>0&&samples>150000)
assert.equal(problems.size,0)
