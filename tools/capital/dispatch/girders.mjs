// Hosted Node 24. Examine the installed lamp base and both sides of the
// expressway guard at the sightlines most prominent behind the traffic.
// SHEET=1 THEMES=badlands node tools/capital/dispatch/girders.mjs
import { readFileSync } from 'node:fs'
import { createRequire, stripTypeScriptTypes } from 'node:module'
import { Works,library,root } from '../terrace/load.mjs'
const { spanLight }=await library('roadlights/mast.ts')
const { roadSwitch }=await library('roadlights/switch.ts')
const { deck }=await library('../urban/motorways/deck.ts')
const { dot,sub,unit,cross }=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const problems=new Map()
function fail(label,item=''){
  if(!problems.has(label))problems.set(label,item)
}
const check=(test,label,...note)=>{if(!test)fail(label,note)}
const key=p=>p.map(x=>+x.toFixed(5)).join(',')
const at=(a,i)=>a.slice(3*i,3*i+3)
const series=(a,b,t)=>a+(b-a)*t
const W=988,H=554,gap=3
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
function section(file,from,to){
  const t=readFileSync(new URL(file,root),'utf8')
  const i=t.indexOf(from),j=t.indexOf(to,i+1)
  if(i<0||j<0)throw Error('missing '+from)
  return stripTypeScriptTypes(t.slice(i,j).replace('export ',''))
}
const {appendSignLights}=await library('companies/spectrum.ts')
const sources=Function('appendSignLights','Kindling','EMBER','placeEmbers','candelaOf',section('urban/illuminance.ts','export function sources','type Point=')+';return sources')(appendSignLights,Kindling,EMBER,placeEmbers,candelaOf)
function extract(w,kind,lod,label,expected=6){
  const {pos,idx,norm,tint,finish}=w.g
  const portFace=new Float32Array(pos.length*4/3)
  for(let j=0;j<pos.length/3;j++){
    portFace[4*j+2]=finish[2*j+1]
    portFace[4*j+3]=finish[2*j]
  }
  const key='Expressway street lantern '+kind+'/'+lod
  const d={position:pos,normal:norm,color:tint,portFace}
  let dispose
  const mesh={name:'Urban • '+key,getVerticesData:k=>d[k],getIndices:()=>idx,
    setVerticesData(k,data,mutable,stride){if(!mutable||stride!==4)fail(label+' buffer');d[k]=data},
    updateVerticesData(k,data){d[k]=data},onDisposeObservable:{addOnce:f=>dispose=f}}
  const light=roadSwitch(),full=sources(mesh,w.lamps)
  if(!full||full.length!==expected*EMBER)throw Error(label+' emitter count '+full?.length/EMBER)
  const model={key,mesh,sources:full}
  function check(on){
    const lamps=d.portFace.filter((v,i)=>i%4===2&&v===70).length
    if(lamps!==(on?4*expected:0))fail(label+' lens stock '+on)
    if((model.sources?.length??0)!==(on?expected*EMBER:0))fail(label+' emission '+on)
  }
  light.install(model)
  check(false)
  if(light.update(.6)||light.update(-.004))fail(label+' day')
  if(!light.update(-.12))fail(label+' dusk')
  check(true)
  if(light.update(-.001)||!light.update(.003))fail(label+' hysteresis')
  check(false)
  dispose?.()
  if(light.update(-.96))fail(label+' disposal')
  return full
}

function placed(stock,{x,y,z,c=1,s=0,stretch=1}){
  const out=[]
  placeEmbers(stock,[c,0,-s,0,0,1,0,0,s*stretch,0,c*stretch,0,x,y,z,1],0,out)
  return out
}
// Direct horizontal illuminance (lux) of the actual installed sources,
// no reflected light, occlusion, exposure, fog or runtime light budget.
function lux(lamps,x,y,z){
  let sum=0
  for(let i=0;i<lamps.length;i+=EMBER){
    const a=x-lamps[i],b=y-lamps[i+1],c=z-lamps[i+2]
    const sq=a*a+b*b+c*c
    const dir=a*lamps[i+8]+b*lamps[i+9]+c*lamps[i+10]
    sum+=Math.max(0,dir)*Math.max(0,-b)*lamps[i+3]/(sq*sq)
  }
  return sum
}

// Recorded with six live lamps in kerbpowerd29 under masts.mjs,
// not the older four-lamp reference used in its throughput comparison.
const reference={
  ice:[60.41603,64.11455,69.23679,72.70142,74.24281,72.90921,69.31476,66.17454],
  badlands:[63.10474,66.94990,72.25264,75.80033,77.29278,75.80572,71.97385,68.66144],
  alpine:[62.22106,66.01821,71.26216,74.78335,76.29315,74.85750,71.10449,67.84905],
}
function flux(stock){
  const both=[-1,1].flatMap(s=>placed(stock,{x:s*27.5,y:0,z:0}))
  return [-12.19,-9.94,-6.18,-2.42,2.42,6.18,9.94,12.19].map(z=>lux(both,0,0,z))
}

// Orthographic chord intersections, using all generated triangles in
// the assembled model so a forgotten plate across a vent also counts.
let rays=0,lit=0
function trace({idx,pos},axis){
  const A=0,B=axis===2?1:2,N=[]
  for(let j=0;j<idx.length;j+=3){
    const p=at(pos,idx[j]),q=at(pos,idx[j+1]),r=at(pos,idx[j+2])
    const b=sub(q,p),c=sub(r,p),det=b[A]*c[B]-b[B]*c[A]
    if(Math.abs(det)<1e-12)continue
    N.push({p,b,c,det,l:Math.min(p[A],q[A],r[A]),h:Math.max(p[A],q[A],r[A]),
      low:Math.min(p[B],q[B],r[B]),high:Math.max(p[B],q[B],r[B])})
  }
  return (x,y,side=1)=>{
    rays++
    const hit=[]
    for(const {p,b,c,det,l,h,low,high} of N){
      if(x<l-1e-6||x>h+1e-6||y<low-1e-6||y>high+1e-6)continue
      const i=((x-p[A])*c[B]-(y-p[B])*c[A])/det,k=((y-p[B])*b[A]-(x-p[A])*b[B])/det
      if(i>=-1e-7&&k>=-1e-7&&i+k<=1.0000001)
        hit.push(side*(p[axis]+i*b[axis]+k*c[axis]))
    }
    return hit
  }
}
function details(g,theme,level){
  const cut=trace(g,2),top=trace(g,1),near=level===2,ice=theme==='ice',dry=theme==='badlands'
  const label=[theme,level].join('/')
  const ok=(test,key,...m)=>check(test,label+' '+key,...m)
  for(const s of [-1,1]){
    const out=(x,y,z0,z1)=>cut(x,y,s).filter(z=>z>=z0&&z<=z1)
    const median=(x,y)=>Math.max(...out(x,y,0,.445))
    const outer=(x,y)=>Math.max(...out(x,y,12.89,13.18))
    const width=ice?.423:dry?.569:.458,fy=((ice?2.841:dry?2.684:2.728)+1.631)*.5-.129
    const button=median((width-.144)*s,fy+.032)
    ok(Math.abs(button-(near?.218:.213))<.00005,'exposed switch pivot',s,button)
    const x=ice?(s>0?-14.96:-10.44):dry?(s>0?-16.3:-11.21):(s>0?-15.33:-10.78)
    for(let k=-5;k<=5;k++){
      const mouth=median(x+.047,.275+k*.005)
      ok(mouth>.285&&mouth<.324,'collector penetration',s,mouth)
      ok(Math.abs(median(x+.426,.275+k*.005)-.399)<.00005,'collector web',s)
    }
    if(!near)continue
    const bar=median(x,.278)
    ok(bar>.401&&bar<.416,'retaining bar',s,bar)
    for(const q of [-1,1]){
      for(const u of [-.009,.009]){
        const stud=top(q*1.101+u,s*.119).filter(y=>y>1.05&&y<1.415)
        ok(Math.abs(Math.max(...stud)-1.306)<.00005,'stud extension',q,s,u,stud)
      }
    }
    ok(Math.abs(outer(0,.52)-13.148)<.00005,'post through bolt',s,outer(0,.52))
    for(const center of dry?[-14,-6,6,14]:[-14,-10,-6,-2,2,6,10,14]){
      const v=dry?.565:ice?.976:Math.abs(center)===6||Math.abs(center)===14?.832:.759
      for(const u of dry?[-3,-1,1,3].map(q=>q*1.911/4):[-1.23,-.641,0,.513,1.15]){
        const px=center+u
        for(let j=-4;j<=4;j++){
          const z=out(px+.024*j,v+.003*j,12.884,13.103)
          ok(z.length===0,'open relief',s,px,v,j,z)
        }
        const wing=outer(px,dry?.697:ice?.837:v-.107)
        ok(wing>12.932&&wing<13.1,'edge material',s,px,wing)
      }
    }
  }
}

// Tangent light and a restrained contact term, with clipping before projection.
// A neutral visual inspection, separate from the runtime atmosphere and sky.
function image(parts,from,target,fov,outer){
  const f=unit(sub(target,from)),r=unit(cross(f,[0,1,0])),u=unit(cross(r,f))
  const focal=(W*711/1264)*.5/Math.tan(.5*fov),clip=.15
  const projected=([a,b,c])=>[W*.5+focal*a/c,H*.5-focal*b/c,1/c]
  const depth=new Float64Array(W*H).fill(Infinity),features=new Uint8Array(depth.length)
  const data=Buffer.alloc(3*depth.length,170)
  function draw(a,b,c,rgb,feature){
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<=1e-6)return
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),r=Math.min(W,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),d=Math.min(H,Math.ceil(Math.max(a[1],b[1],c[1])))
    for(let y=t;y<d;y++)for(let x=l;x<r;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(u[0]*dy-u[1]*dx)/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+y*W
      if(z>=depth[j])continue
      depth[j]=z
      features[j]=feature
      for(let f=0;f<3;f++)data[j*3+f]=rgb[f]
    }
  }
  for(const {w:{g},world,normal} of parts){
    const coords=[],shift=()=>0
    for(let i=0;i<g.pos.length;i+=3){
      const q=sub(world(g.pos.slice(i,i+3)),from)
      coords.push([dot(q,r),dot(q,u),dot(q,f)])
    }
    for(let k=0;k<g.idx.length;k+=3){
      const ids=[g.idx[k],g.idx[k+1],g.idx[k+2]]
      const v=ids.map(i=>coords[i])
      if(v.every(p=>p[2]<=clip))continue
      const poly=[]
      for(let j=0;j<3;j++){
        const a=v[j],b=v[(j+1)%3]
        if(a[2]>=clip)poly.push(projected(a))
        if((a[2]<clip)!==(b[2]<clip)){
          const t=(clip-a[2])/(b[2]-a[2])
          poly.push(projected([series(a[0],b[0],t),series(a[1],b[1],t),clip]))
        }
      }
      const n=normal(at(g.norm,ids[0])),view=Math.max(0,-dot(n,f))
      const light=.47+.49*Math.max(0,n[1])+.41*Math.max(0,.85*n[1]+.34*dot(n,r)-.42*dot(n,f))+.212*view
      const rgb=g.tint.slice(ids[0]*4,ids[0]*4+3).map(v=>Math.min(255,Math.round(255*v*light)))
      const [x,y,z]=ids.map(j=>at(g.pos,j)).reduce((a,v)=>a.map((s,k)=>s+v[k]/3),[0,0,0])
      const b=Math.abs(z-shift(x))
      const flag=outer?(b>12&&y>.14?1:0):b<.45&&y>.17?(y>.97?2:y>.471&&y<.76&&b>.268?3:1):0
      for(let j=1;j<poly.length-1;j++)draw(poly[0],poly[j],poly[j+1],rgb,flag)
    }
  }
  const count=[0,0,0,0]
  for(let j=0;j<depth.length;j++){
    count[features[j]]++
    if(!Number.isFinite(depth[j]))continue
    let ao=0
    for(const k of [-1,1,-W,W,-W-1,-W+1,W-1,W+1]){
      if(depth[j+k]<depth[j]-.014)ao+=.029
      if(depth[j+4*k]<depth[j]-.063)ao+=.019
      if(depth[j+17*k]<depth[j]-.25)ao+=.014
    }
    for(let k=0;k<3;k++)data[j*3+k]*=1-ao
  }
  return {data,count}
}


const poses=[
  [[1.1,2.125,3.525],[0,2,.161],.707,false],
  [[1.544,1.525,1.185],[.839,1.37,.077],.577,false],
  [[-.626,1.463,15.396],[0,.755,12.95],.621,true],
  [[1.61,1.227,10.398],[0,.713,12.54],.565,true],
  [[-13.17,1.053,16.209],[-14,.795,12.95],.583,true],
]
for(const theme of (process.env.THEMES||'alpine,ice,badlands').split(',')){
  const tiles=[],old=[]
  for(const small of [false,true])for(const lod of [0,1,2]){
    const label=[theme,small?'low':'high',lod].join('/')
    const w=new Works()
    spanLight(w,theme,lod,small)
    const lamps=extract(w,small?'underpass':'span',lod,label)
    if(lod===0)old[+small]=lamps
    const delta=Math.max(...lamps.map((v,k)=>Math.abs(v-old[+small][k])))
    check(delta<1e-5,label,'lod drift',delta)
    lit+=lamps.length/EMBER
    if(small)continue
    const row=flux(lamps)
    check(row.every((v,k)=>Math.abs(v-reference[theme][k])<.00005),label,'direct light changed',row)
    console.log(label,'lx',key(row),'source difference',delta)
    if(!lod)continue
    deck(w,theme,lod)
    details(w.g,theme,lod)
    if(lod===1||!sharp)continue
    const x=theme==='ice'?-14.96:theme==='badlands'?-16.3:-15.33
    const views=[...poses,[[x+.76,.856,1.928],[x,.455,.363],.627,false]]
    const identity=p=>p
    for(const [i,pose] of views.entries()){
      const {data,count}=image([{w,world:identity,normal:identity}],...pose)
      const seen=count[1]+count[2]+count[3]
      check(seen>35000,label+' coverage '+i,count)
      tiles.push({input:data,raw:{width:W,height:H,channels:3},left:i%2*(W+gap),top:Math.floor(i/2)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:W*2+gap,height:H*3+gap*2,channels:3,background:'#242628'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('girders-'+theme+'.jpg')
}
console.log({rays,lit,flags:problems.size,examples:[...problems].slice(0,18)})
if(problems.size)process.exitCode=1
