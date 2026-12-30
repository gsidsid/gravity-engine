// Hosted only. THEMES=ice PLATES=1 node tools/capital/dispatch/porticoFinish.mjs
import assert from 'node:assert/strict'
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,dot,cross,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'ice,alpine,badlands').split(',')
const flags=new Set(),xyz=p=>p.map(x=>+x.toFixed(4)).join(',')
const ref=p=>p.method+'('+xyz(p.low.map((x,k)=>(x+p.high[k])/2))+')'
const at=(a,i)=>a.slice(3*i,3*i+3)
const runs=[]
globalThis.porticoSpan=(t,name,call)=>{
  const first=t.pos.length/3,k=t.idx.length
  call()
  runs.push({first,end:t.pos.length/3,tri:(t.idx.length-k)/3,name})
}
const hook=registerHooks({load(url,ctx,next){
  const a=next(url,ctx)
  if(!url.endsWith('/urban/fronts/passage.ts'))return a
  let src=Buffer.from(a.source).toString()
  for(const [f,tag] of [['porticoFloor(b)','floor'],['porticoShoe(bearing, first)','collar']]){
    assert(src.includes(f),'missing '+f)
    src=src.replace(f,'globalThis.porticoSpan(t,"'+tag+'",()=>'+f+')')
  }
  return {...a,source:src}
}})
const {passage}=await library('../urban/fronts/passage.ts')
hook.deregister()
const {address}=await library('../urban/fronts/site.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {arcadeSeat}=await library('fitout/supports.ts')

function clips(path,box){
  for(const [i,[min,max]] of box.entries())for(const sign of [1,-1]){
    const out=[],edge=sign===1?min:max
    for(let r=0;r<path.length;r++){
      const p=path[r],q=path[(r+1)%path.length],x=sign*(p[i]-edge),y=sign*(q[i]-edge)
      if(x>=0)out.push(p)
      if((x>=0)!==(y>=0))out.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)))
    }
    if(!out.length)return false
    path=out
  }
  return !!path.length
}
function aperture(id,g,summary) {
  const {pos,idx,norm,tint,finish,flats}=g
  let lenses=0
  for(const [i,length] of flats){
    if(length!==4||finish[2*i+1]!==70||Math.abs(norm[3*i])<.3||norm[i*3+1]>=-.15)continue
    if(pos[i*3+2]<18.9||pos[i*3+2]>20.93||pos[i*3+1]<1.08||pos[i*3+1]>2.37)continue
    lenses++
    const normal=at(norm,i),p=at(pos,i),d=sub(at(pos,i+1),p),h=sub(at(pos,i+3),p)
    const area=Math.hypot(...cross(d,h)),rgb=tint.slice(i*4,i*4+3)
    const flux=area*(normal[1]<-.52?16200:2150)*Math.max(...rgb)**2
    const cd=14600*(1-Math.exp(-flux/14600))
    summary.lo=Math.min(summary.lo,cd)
    summary.hi=Math.max(summary.hi,cd)
    if(!(cd>34&&cd<340))flags.add(id+' task light '+cd.toFixed(1)+' cd')
    const wind=[]
    for(let j=0;j<idx.length;j+=3){
      if(idx[j]>=i&&idx[j]<i+4)continue
      const a=at(pos,idx[j]),b=at(pos,idx[j+1]),c=at(pos,idx[j+2])
      if(Math.min(a[1],b[1],c[1])>p[1]+h[1]+.001||Math.max(a[1],b[1],c[1])<p[1]-.421)continue
      const e=sub(b,a),f=sub(c,a),g=cross(normal,f),det=dot(e,g)
      if(Math.abs(det)>1e-10)wind.push({a,e,f,g,det})
    }
    let covered=0
    for(const u of [.12,.3,.5,.7,.88])for(const v of [.18,.5,.82]){
      const x=p.map((a,k)=>a+d[k]*u+h[k]*v)
      let blocked=false
      for(const {a,e,f,g,det} of wind){
        const l=sub(x,a),s=dot(l,g)/det
        if(s<0||s>1)continue
        const q=cross(l,e),t=dot(normal,q)/det
        if(t<0||s+t>1)continue
        const dist=dot(f,q)/det
        if(dist>1e-6&&dist<.42){blocked=true;break}
      }
      if(blocked){
        covered++
        if(u===.5&&v===.5)flags.add(id+' optic centre covered '+xyz(x))
      }
    }
    if(covered>3)flags.add(id+' optic covered '+covered+'/15')
    summary.rays+=15
    summary.covered+=covered
  }
  return lenses
}

const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=960,height=540
async function plate({g,eye,target,fov,start,end,key}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const fitted=j>=start&&j<end||runs.some(r=>r.first<=j&&j<r.end)
    const triangle=[vertices[j],vertices[m],vertices[n]],near=.12
    if(triangle.every(q=>q[2]<near))continue
    const polygon=[]
    for(let u=0;u<3;u++){
      const a=triangle[u],b=triangle[(u+1)%3]
      if(a[2]>=near)polygon.push(a)
      if((a[2]>=near)!==(b[2]>=near)){
        const t=(near-a[2])/(b[2]-a[2])
        polygon.push(a.map((x,k)=>x+t*(b[k]-x)))
      }
    }
    // Long lintels can extend past the eye. Clip them at the camera
    // instead of dropping a complete building-wide triangle.
    const corners=polygon.map(([x,y,d])=>[w*.5+k*x/d,h*.5+k*y/d,1/d])
    for(let ix=2;ix<corners.length;ix++){
    const a=corners[0],b=corners[ix-1],c=corners[ix]
    const p=sub(b,a),q=sub(c,a),d=p[0]*q[1]-p[1]*q[0]
    if(d<.000001)continue
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),u=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),v=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(l>=u||t>=v)continue
    const colour=[j,m,n].map(x=>{
      const normal=at(g.norm,x)
      const level=g.finish[2*x+1]===70?1.31:.693+.51*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return g.tint.slice(x*4,x*4+3).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      visible[index]=fitted?1:0
      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const pixels=Buffer.alloc(w*h*3,214)
  for(let i=0;i<w*h;i++)if(z[i]){
    let ao=0
    for(const off of [-1,1,-w,w,w+1,w-1,-w+1,-w-1]){
      if(z[i+off]>z[i]+.012*z[i]**2)ao+=.035
      if(z[i+off*8]>z[i]+.079*z[i]**2)ao+=.025
      if(z[i+off*26]>z[i]+.227*z[i]**2)ao+=.022
    }
    for(let k=0;k<3;k++)pixels[i*3+k]=Math.max(0,Math.min(255,Math.round((1-ao)*rgb[3*i+k])))
  }
  const area=visible.reduce((a,b)=>a+b,0)/(ss*ss)
  console.log(key,'visible new pixels',area);if(area<200)flags.add(key+' poor visibility '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}



const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.00014&&a.high[k]>=b.low[k]-.00014)
const rootPart=p=>p.parent===p?p:rootPart(p.parent)
const poses=[
  [[-15.10608,1.65,25.715],[5.35698,4.17,25.40083],1.018,'324i'],
  [[-9.332,1.64,22.16],[-4.724,.879,19.85],1.026,'leg'],
  [[-7.11,1.418,20.528],[-4.71,1.007,19.94],1.12,'cheek'],
  [[-6.99,1.62,22.987],[-5.34,.158,21.082],.912,'trench'],
  [[-17.477,1.646,19.552],[-4.022,.783,20.213],.987,'aisle'],
  [[-26.17,1.604,23.621],[-26.196,.261,16.894],.915,'doors']
]
for(const theme of themes)for(const lod of [0,1,2]){
  const id=theme+'/'+lod,fail=(...args)=>flags.add(id+' '+args.join(' '))
  const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,4,lod)
  runs.length=0
  passage(b)
  if(!lod){assert(!runs.length);continue}
  assert.equal(runs.length,5)
  const {g}=w,{pos,norm,idx}=g
  const all=done(),added=[],host=[]
  const {first,end,tri:total}=runs[4]
  const ends=runs.reduce((v,q)=>v+q.tri,0)
  if(ends>(lod===1?1450:5600))fail('triangle budget',ends)
  for(const q of all){
    const span=runs.find(r=>q.start>=r.first&&q.end<=r.end)
    if(!span){host.push(q);continue}
    q.new=span.name;q.method='new.'+q.new+'.'+q.method
    added.push(q)
  }
  const mates=all.filter(q=>q.new||added.some(p=>near(p,q)))
  const fixed={};fixed.parent=fixed
  const triangles=[]
  const take=[]
  const door=(b.side+b.edge)*.5+.2845*(b.edge-b.side)
  let k=0,area=0,contactCount=0,bond=0
  for(const p of mates){p.parent=p.new?p:fixed;p.tris=[]}
  for(let i=0;i<idx.length;i+=3){
    const v=idx.slice(i,i+3),[a,c,d]=v.map(j=>at(pos,j))
    if(Math.min(a[1],c[1],d[1])<2.502&&clips([a,c,d],[[-3.2,3.2],[.04,2.5],[-b.v,b.v]]))fail('walk',xyz(a))
    if(Math.max(a[2],c[2],d[2])>b.front+.21&&Math.min(a[1],c[1],d[1])<=2.33)
      for(const x of [door,-door])if(clips([a,c,d],[[x-1.26,x+1.26],[.04,2.32],[b.front+.21,b.v]]))fail('door',xyz(a))
    while(k<mates.length&&v[0]>=mates[k].end)k++
    if(k===mates.length||v[0]<mates[k].start)continue
    const part=mates[k],q=tri(a,c,d)
    part.tris.push(q);take.push(...v)
    if(!part.new)continue
    const n=Math.hypot(...q.n)
    if(n<1e-10||v.some(j=>dot(q.n,at(norm,j))>-.618*n))fail('normal',ref(part))
    if(part.low[1]<-1e-6||part.high[2]>b.v||part.low[2]<b.front||part.high[0]>b.u||part.low[0]<-b.u)fail('bounds',ref(part))
    if(part.new==='floor'){
      if(part.high[1]>.018)fail('height',ref(part))
      if(q.n[1]>1e-9)fail('up',ref(part))
      if(q.n[1]<-1e-9){
        area-=q.n[1]*.5;triangles.push(q)
        if(q.low[1]<1e-6&&q.high[1]>.014&&-q.n[1]/n<.9963)fail('ramp grade',ref(part))
      }
      if(part.low[1]<1e-6)bond++
    }else{
      if(part.low[1]<.02)fail('pedestal seating',ref(part))
      if(part.low[1]>2.5)continue
      const [x,,z]=part.low.map((q,i)=>(q+part.high[i])*.5)
      const seat=arcadeSeat(b,Math.sign(x),Math.abs(x)>15)
      if(part.low[0]<seat.x-.926||part.high[0]>seat.x+.926||part.low[2]<seat.z-.911||part.high[2]>seat.z+.891)
        fail('outside support',ref(part))
    }
  }
  for(const hit of skins({pos,idx:take},mates))if(hit.includes('new.'))fail('overlap',hit)
  for(const p of added)for(const q of mates){
    const a=rootPart(p),c=rootPart(q)
    if(a===c||!near(p,q))continue
    if(!p.tris.some(t=>near(t,q)&&q.tris.some(u=>contact(t,u))))continue
    if(a===fixed)c.parent=fixed
    else a.parent=c
    if(!q.new)contactCount++
  }
  for(const p of new Set(added.map(rootPart))){
    if(p===fixed)continue
    const loose=added.filter(q=>rootPart(q)===p)
    if(loose.every(q=>q.low[1]>.0001))fail('loose',loose.length,...loose.slice(0,4).map(ref))
  }
  // Paving closes a rectangle around four plinth seats. Outside the
  // heated city each copper skirt and storm boot drains to grade.
  const omitted=4*(b.ice?0:b.dry?1.492:1.546)*1.626
  const expected=2*(b.u-.307)*(b.v-b.front-.027)-omitted
  if(bond<8||Math.abs(area-expected)>1e-4||contactCount<4)fail('coverage',area,expected,contactCount,bond)

  // Coverage of the walking field, exact gully cutouts and transitions.
  // Sampling offsets avoid shared tile edges, which are tested by skins.
  let steps=0,covered=0
  function sample(x,z){
    let hits=0
    for(const q of triangles){
      const {low,high,a,b,c}=q
      if(x<low[0]||x>high[0]||z<low[2]||z>high[2])continue
      const u=(b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0])
      const v=(c[0]-b[0])*(z-b[2])-(c[2]-b[2])*(x-b[0])
      const w=(a[0]-c[0])*(z-c[2])-(a[2]-c[2])*(x-c[0])
      if(u>0&&v>0&&w>0)hits++
    }
    if(hits!==1&&flags.size<80)fail('cover',hits,xyz([x,0,z]))
    steps++
    covered+=hits
  }
  for(let x=-33.35481;x<33.41;x+=.09827)for(let z=b.front+.0318;z<b.v-.016;z+=.06423){
    const seat=arcadeSeat(b,Math.sign(x),Math.abs(x)>15)
    if(theme!=='ice'&&Math.abs(seat.x-x)<(b.dry?.746:.773)&&z>seat.z-.79&&z<seat.z+.836)continue
    sample(x,z)
  }
  const light={lo:Infinity,hi:0,rays:0,covered:0}
  const lenses=aperture(id,g,light)
  if(lenses!==4)fail('lens count',lenses)
  if(lod===2&&sharp){
  const inputs=[]
  for(const [j,[eye,target,fov,name]] of poses.entries()){
    const input=await plate({g,eye,target,fov,start:first,end,key:id+'/'+name})
    inputs.push({input,left:j%2*width,top:Math.floor(j/2)*height})
  }
  await sharp({create:{width:width*2,height:height*3,channels:3,background:'#47423e'}})
    .composite(inputs).jpeg({quality:95}).toFile('portico-'+theme+'.jpg')
  }
  const up=norm.slice(3*first,3*end).filter((v,j)=>j%3===1&&v>.7).length
  const count=[0,0,0,0,0],prepared=prepareWorks(w,false,true)
  let drift=0,leaks=0
  const old=g.content().uv.slice(),metres=pos.slice()
  let flow
  do{flow=prepared.next()}while(!flow.done)
  const {data:{uv,indices},panel}=flow.value
  let heat=0,mixed=0
  const zone=new Int8Array(uv.length/2).fill(-1)
  for(let i=0;i<zone.length;i++){
    const u=uv[i*2],v=uv[2*i+1],row=panel[i*4+2]
    if(i>=first&&i<end&&panel[i*4]===-1)heat++
    if(!(v< -121&&v> -273.05&&u<-.5&&((row>=64&&row<=68)||row===72||row===74)))continue
    const sheet=Math.floor((7-v)/16),base=v+sheet*16+4
    if(![12,14,16].includes(sheet))continue
    if(!(Math.abs(base+1)<.01||base>4.05&&base<6.95))continue
    if(lod!==2||Math.fround(old[2*i])!==u||Math.abs(old[2*i+1]+16*sheet+4-base)>.00002)drift++
    if(!(i>=first&&i<end)){
      const x=Math.abs(metres[3*i]),z=metres[3*i+2],y=metres[3*i+1]
      const f=arcadeSeat(b,1,x>15)
      if(Math.abs(x-f.x)>1.6||Math.abs(z-f.z)>1.12||y>7.19)leaks++
    }
    zone[i]=sheet-8
    count[Math.floor(zone[i]/2)]++
  }
  for(let j=0;j<indices.length;j+=3){
    const m=zone[indices[j]]
    if(m!==zone[indices[j+1]]||m!==zone[indices[j+2]])mixed++
  }
  if(mixed||leaks||drift||lod===2&&count.slice(2).some(n=>n<52))fail('stock chart',count,mixed,drift,leaks)
  if(heat!==(b.ice?up:0))fail('frost tracing',heat,end-first)
  console.log(id,{added:ends,ground:total,overall:idx.length/3,contactCount,area,steps,covered,heat,count,lenses,light})

}
console.log([...flags].slice(0,70))
console.log({issues:flags.size})
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
