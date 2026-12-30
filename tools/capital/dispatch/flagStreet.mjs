// Hosted Node 24. PLATES=1 node tools/capital/dispatch/flagStreet.mjs seatplan/live.json
// Make an exact control in the same ward by pouring the former linear
// curb between the same end profiles, and omitting just the new infills.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { Works, root, library } from '../terrace/load.mjs'
const h=registerHooks({load(url,c,next){
  const r=next(url,c)
  if(url!==new URL('citykit/kerbs/setts.ts',root).href)return r
  const src=typeof r.source==='string'?r.source:new TextDecoder().decode(r.source)
  const observed=src.replace('export function kerbReturn(', 'function ramp(')
    .replace('export function reinstate(', 'function pour(')
  assert.notEqual(observed,src)
  return {...r,source:observed+
   '\nexport function kerbReturn(...a){return globalThis.observeKerb(ramp,a)}'+
   '\nexport function reinstate(...a){return globalThis.observeWalk(pour,a)}\n'}
}})
const {streetPlan}=await library('projectors/plan.ts')
const {garagePlot}=await library('garages/plan.ts')
const {accessLots}=await library('access/routes.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {way}=await library('../urban/pavement/surface.ts')
const {course}=await library('../urban/pavement/finish.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {winterLots,registerWinterSeats}=await library('access/frostSites.ts')
const {sub,dot,unit,cross}=await library('../vessel/geometry.ts')
h.deregister()
const plan=JSON.parse(readFileSync(process.argv[2],'utf8')),city=streetPlan(plan.capital??plan.site?.capital??plan)
const no=city.gate[6],theme=['alpine','badlands','ice'][no],prefix=['range','copper','frost'][no]
const ice=no===2,thermal=[.102,.112,.086][no],masks=sills(city)
const ids=[[194,202,223,217],[1798,100,1264,426],[201,298,508]][no]
const fixtures={},kit=inventory(theme),plates=process.env.PLATES==='1'
if(ice)registerWinterSeats(fixtures,i=>furnish(city.wards[i],city,kit))
const round=n=>+n.toFixed(6),point=(d,j)=>[d[j*3],d[j*3+1],d[j*3+2]]
const {abs,min,max}=Math,issues={},views=[],sheets=[]
let detritus=0,highest=0
let who,garage=0,street=0,ramps=0,samples=0,seats=0,hot=0,checked=0,total=0,growth=0,coverage=0
function flag(code,...values){
 const d=issues[code]??={n:0,where:[]}
 if(++d.n<4)d.where.push([who,...values])
}
function build(args,enabled){
 const g=new Works(),rows=[],shoes=[]
 globalThis.observeKerb=(fn,a)=>{
   const [press,,key,l,r,lift,rising,stock]=a
   if(!enabled)return press(r,rising?lift:0,stock)
   const marks=[]
   a[0]=(...q)=>{marks.push([q[0],q[1],q[3]??0]);press(...q)}
   fn(...a)
   shoes.push({l,r,rising,key,marks})
 }
 globalThis.observeWalk=(fn,a)=>{
   if(!enabled)return
   const [d,,l,r,,dx,dz,key]=a
   const shapes=[],cut=d.cut
   d.cut=function(points,color,treatment){
     if(treatment===course.patch||treatment===course.mastic)
       shapes.push({points:structuredClone(points),treatment})
     return cut.call(this,points,color,treatment)
   }
   try{fn(...a)}finally{delete d.cut}
   if(shapes.length)rows.push({l,r,dx,dz,key,shapes})
 }
 paving(g,...structuredClone(args))
 const iterator=prepareWorks(g,false,true)
 let result=iterator.next();while(!result.done)result=iterator.next()
 const {panel,data:{position:pos,indices:idx,normal:norm,color:tint,uv2}}=result.value
 const finish=new Float32Array(pos.length/3*2)
 for(let j=0;j<pos.length/3;j++){finish[2*j]=panel[4*j+3];finish[2*j+1]=panel[4*j+2]}
 return {pos,idx,norm,tint,panel,uv2,finish,rows,shoes}
}
function section(mesh,L,R,A,B){
 const {pos,idx,norm,panel,uv2}=mesh,surfaces=[]
 for(let j=0;j<idx.length;j+=3){
   const a=idx[j],b=idx[j+1],c=idx[j+2]
   if(norm[a*3+1]<.00001)continue
   const [x,h,z]=point(pos,a),[u,y,v]=point(pos,b),[s,k,t]=point(pos,c)
   if(max(x,u,s)<L||min(x,u,s)>R||max(z,v,t)<A||min(z,v,t)>B)continue
   const p=u-x,q=v-z,r=s-x,w=t-z,D=p*w-q*r
   if(abs(D)<1e-11)continue
   const kind=panel[4*a+2],rough=panel[4*a+3]
   const warm=[a,b,c].every(i=>panel[4*i]<-.5)
   const chart=kind===78&&abs(rough-.728)<.0001||kind===67&&abs(rough-.821)<.0001
   if(chart)for(const i of [a,b,c]){
     const flat=abs(norm[3*i+1])>.61,ax=flat?pos[3*i]:pos[3*i]*.849+pos[3*i+2]*.749
     if(abs(uv2[2*i]-ax/17.3)>.00001||abs(uv2[2*i+1]-pos[3*i+(flat?2:1)]/18.41)>.00001)
       flag('uv',i,kind,rough)
   }
   const ground=max(abs(y),abs(h),abs(k))<1e-7
   surfaces.push({x,z,p,q,r,w,D,kind,rough,warm,h,y:y-h,k:k-h,chart,ground})
 }
 return (x,z,ground=false)=>{
    let best,core=0
    for(const a of surfaces){
      if(ground&&!a.ground)continue
      const X=x-a.x,Z=z-a.z
      const i=(X*a.w-Z*a.r)/a.D,k=(Z*a.p-X*a.q)/a.D
      if(i< -1e-7||k< -1e-7||i+k>1.0000001)continue
      if(i>.000001&&k>.000001&&i+k<.999999)core++
      const y=a.h+a.y*i+a.k*k
      if(!best||y>best.y)best={y,kind:a.kind,warm:a.warm,chart:a.chart,rough:a.rough}
    }
    if(!best)flag('open',x,z)
    if(core>1&&(ground||B-A<.13))flag(ground?'multiple beds':'kerb overlap',x,z,core)
    return best??{}
 }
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
const sharp=plates&&createRequire(new URL('station.ts',root))('sharp')




const W=709,H=382,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}

async function study(i,required=false){
 const w=city.wards[i],q=garagePlot(city,w)
 const [X,Z,u,v,y,,cos,sin,,,zone,seed]=w
 const lots=accessLots(city,w),heat=ice?winterLots(fixtures,city,i,lots):lots
 const args=[theme,u,v,masks[i],false,zone-4,heat,seed]
 const before=build(args,false),after=build(args,true)
 const added=(after.idx.length-before.idx.length)/3
 total+=before.idx.length/3;growth+=added
 const record={i,delta:added,total:after.idx.length/3,knees:after.shoes.length,
   patches:after.rows.map(e=>[e.dx,e.dz,round(e.l),round(e.r),e.shapes.length])}
 who=i
 if(added>377||added*3>before.idx.length*.045)flag('budget',record)
 if(required)assert(q&&q.variant===3)
 const toWorld=([x,h,z])=>[X+cos*x+sin*z,y+h,Z+cos*z-sin*x].map(round)
 const view=async(name,row,from,at,fov)=>{
   if(views.some(a=>a.name===prefix+'-'+name))return
   views.push({name:prefix+'-'+name,from:toWorld(from),at:toWorld(at),fov,metric:true,wait:161})
   if(plates)for(const [column,s]of [before,after].entries())
      await shot(sheets,row,column,s,from,at,H*.5/W/Math.tan(.5*fov))
 }
 if(q){
   const {x,side,half}=q
   if(after.shoes.length!==2)flag('returns',record)
   for(const {l,r,rising,marks} of after.shoes){
     if(marks.length!==4||abs(l-r+1.51)>.0001||abs(marks.at(-1)[0]-r)>.00001||
       !marks.slice(1).every(([a,t],j)=>a>marks[j][0]&&(t>marks[j][1])===rising))
       flag('profile',l,r,rising,marks)
     ramps++
   }
   const dz=side,Z=dz*way,Y=dz*(way+.129)
   const rays=[before,after].map(o=>section(o,x-half-1.511,x+half+1.511,min(Y,Z),max(Y,Z)))
   for(const s of [-1,1]){
     let changed=0
     for(let i=0;i<108;i++)for(let j=0;j<29;j++){
       const a=x+s*(half+1.51*(i+.46)/108),z=dz*(way+.129*(j+.376)/29)
       const b=rays[0](a,z),n=rays[1](a,z)
       samples++
       if(n.y<-.000002||n.y>thermal+.000002||ice&&!n.warm)flag('envelope',a,z,n)
       if(abs(b.y-n.y)>.0008)changed++
     }
     if(changed<1220)flag('lost profile',s,changed)
     for(const d of [-.007,-.069,-.209])for(let j=0;j<41;j++){
       const a=x+s*(half+d),z=dz*(way+.129*(j+.416)/41)
       const n=rays[1](a,z)
       if(abs(n.y)>.000001||ice&&!n.warm)flag('flared kerb blocked',a,z,n)
       samples++
     }
   }
   if(required){
     const a=x-side*half
     await view('flag-return',0,[a+side*.819,.436,side*(way-1.447)],
       [a-side*.926,.054,side*(way+.231)],.645)
     await view('flag-street',3,[x-side*16.58,1.595,side*(way-1.328)],
       [x-side*(half+.281),.909,side*(way+2.76)],.959)
   }
 }
 for(const {dx,dz,l,r,shapes}of after.rows){
   const [shape]=shapes
   const [L,R]=[dx*shape.points[0][0],dx*shape.points[1][0]].sort((a,b)=>a-b)
   const [A,B]=[dz*shape.points[0][1],dz*shape.points[2][1]].sort((a,b)=>a-b)
   const rays=[before,after].map(s=>section(s,L-.05,R+.05,A-.05,B+.05))
   let poured=0,elastic=0
   const hit=(x,y)=>{
     // The unchanged collector can already have a leaf or fold of
     // tape at the heel. Require an exact match for every upper hit,
     // then a single zero-level pavement bed below it, on both draws.
     const a=rays[0](x,y),b=rays[1](x,y)
     if(abs(b.y-a.y)>1e-7)flag('visible change',x,y,a,b)
     if(b.y>1e-7||a.y>1e-7){
       if(ice||abs(y)<way+.129||abs(y)>way+.284||a.y>.032||!(a.kind===74||no===1&&a.kind===72)||
          a.kind!==b.kind||a.rough!==b.rough||a.warm!==b.warm||a.y!==b.y)
         flag('unmatched debris',x,y,a,b)
       detritus++
       highest=max(highest,b.y)
     }
     const old=rays[0](x,y,true),fresh=rays[1](x,y,true)
     samples++
     if(abs(fresh.y-old.y)>.000001||abs(fresh.y)>.000001)flag('level',x,y,old,fresh)
     if(old.warm!==fresh.warm)flag('heating changed',x,y,old,fresh)
     if(fresh.warm)hot++
     if(fresh.chart){
        if(old.kind!==78)flag('protected material',x,y,old,fresh)
        if(fresh.kind===67)elastic++
        if(fresh.kind===78)poured++
     }
   }
   for(let c=0;c<51;c++)for(let a=0;a<65;a++)hit(L+(R-L)*(c+.482)/51,A+(B-A)*(a+.51)/65)
   for(const part of shapes){
     const p=part.points
     hit(dx*p.reduce((q,t)=>q+t[0],0)/p.length,dz*p.reduce((q,t)=>q+t[1],0)/p.length)
   }
   if(poured<1931||elastic<1)flag('unreadable repair',poured,elastic)
   const donor=dx*(l+r)*.5,center=(L+R)*.5
   const adjacent=q&&dz===q.side&&Math.abs(donor-q.x)<18
   if(adjacent)garage++
   else street++
   if(required&&adjacent||!q){
     const base=adjacent?'flag-bay':'flag-walk',s=Math.sign(center-donor)
     await view(base,adjacent?1:2,[center+s*.65,1.656,dz*(way+3.336)],
       [donor*.463+center*.537,.013,dz*(way+.784)],1.048)
   }
   coverage+=(R-L)*(B-A)
   seats++
 }
 console.log('plot',record)
 checked++
}
for(const [index,i]of ids.entries())await study(i,index===0)
for(let i=ids[1]+1;!views.some(v=>v.name.endsWith('-walk'))&&checked<ids.length+8&&i<city.wards.length;i++){
 if(city.wards[i][10]>=4&&!garagePlot(city,city.wards[i]))await study(i)
}
console.log({theme,checked,detritus,highest,ramps,samples,hot,garage,street,seats,m2:round(coverage),growth,total,percent:round(100*growth/total),issues})
if(plates&&sheets.length)await plate(sheets,4,2,'flagStreet-'+theme+'.jpg')
writeFileSync('flagStreet-'+theme+'.json',JSON.stringify(views,null,2)+'\n')
console.log(JSON.stringify(issues),JSON.stringify(views))
assert(checked>=3&&samples>14000&&garage>=1&&street>=1&&ramps>=2&&views.length===4&&growth<total*.028)
assert.deepEqual(issues,{})
