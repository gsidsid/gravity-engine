// Hosted Node 24. SHEET=1 emits one plate with upper-rear, tail and
// recovery-side views for the in-service tug fleets and four plow issues.
import {createRequire} from 'node:module'
import {Works,root,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {Rig}=await library('../motorpool/shop.ts')
const {motor,fleet}=await library('../motorpool/index.ts')
const {sub,cross,dot,unit}=await library('../vessel/geometry.ts')
const {transom,pintle}=await library('mobility/heavy/pintleTug.ts')
const {leadTray}=await library('mobility/heavy/pintleLines.ts')
const {auxiliary}=await library('mobility/heavy/pintlePlant.ts')
const {hatch,port,scuttles}=await library('mobility/heavy/pintlePlow.ts')
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
const sets=[
  [{site:'range',role:'tug',variant:1,paint:0x9ab0a1},0],
  [{site:'range',role:'tug',variant:0,paint:0xcac3b3,heightLimit:3.57},-1],
]
for(const [site,n] of [['frost',17],['copper',21]]){
  let first=true
  for(let i=0;i<n;i++){
    const o=fleet(site,i)
    if(o.role==='tug'){sets.push([o,first?(site==='frost'?1:2):-1]);first=false}
    else if(o.role==='plow')sets.push([o,o.variant%4===0?3:4+o.variant%4])
  }
}
const flags=new Set(),plates=[]
const at=(p,i)=>p.slice(3*i,3*i+3)
const fmt=p=>p.map(v=>+v.toFixed(5)).join(',')
const face=(g,i)=>g.idx.slice(i,i+3).map(j=>at(g.pos,j))
const key=([a,b,c])=>a.map((v,j)=>Math.round((v+2*b[j]+3*c[j])*1e7)).join(',')
const lens=(g,j)=>Math.floor((-4-g.uv[2*j+1])*.5)
let draws=0,rays=0,labels=0,slide=Infinity
const inspect=new Set()

function tags(options){
  const w=new Works(),r=new Rig(w,options.role,options),g=w.g
  const keys=new Map()
  const draw=(name,fn)=>{
    const n=g.idx.length
    fn(r)
    for(let i=n;i<g.idx.length;i+=3)keys.set(key(face(g,i)),name)
  }
  if(r.role==='tug'){
    draw('pintle',pintle); draw('transom',transom)
    draw('leads',leadTray); draw('plant',auxiliary)
  }else{
    draw('hatch',hatch)
    for(const s of [-1,1])draw('port'+s,r=>port(r,s))
    if(r.id%4===0)draw('scuttles',scuttles)
  }
  return {keys,r}
}

function verify(w,r,parts,names,tag){
  const g=w.g,{pos,idx,norm}=g,targets=[],added=[]
  const tug=r.role==='tug'
  const low=tug?[-1.255,1.101,-3.34]:[-1.593,1.441,-4.65]
  const high=tug?[1.309,2.221,1.512]:[1.593,r.id%4===0?3.197:2.823,-1.679]
  const steps=new Set()
  let printed=0
  for(let i=0,k=0;i<g.idx.length;i+=3){
    const name=names[i/3]
    const tri=face(g,i),[a,b,c]=tri,j=idx[i]
    while(k<parts.length-1&&parts[k].end<=j)k++
    if(!name){
      if(lens(g,j)===6&&a[2]<r.f.tail&&a[1]<1.2)
        targets.push(a,b,c,a.map((x,k)=>(x+b[k]+c[k])/3))
      continue
    }
    const p=parts[k]
    if(!p.method.includes('NEW@'))p.method='NEW@'+name+'-'+p.method
    const u=sub(b,a),v=sub(c,a),n=cross(u,v),len=Math.hypot(...n)
    if(!(len>1e-12)||idx.slice(i,i+3).some(k=>!(dot(n,at(norm,k))<-.5*len)))
      flags.add(tag+' winding '+name+' '+fmt(a))
    for(const q of tri){
      if(!q.every((v,k)=>v>=low[k]-.0001&&v<=high[k]+.0001))
        flags.add(tag+' extent '+name+' '+fmt(q))
      // Upper work is clear of the complete return path of the moving
      // track by height, with the registration behind the last roller.
      if(q[2]>r.f.axles[0]-r.f.wheel-.136){
        const gap=q[1]-2*r.f.wheel
        slide=Math.min(slide,gap)
        if(gap<.101)flags.add(tag+' track '+name+' '+fmt(q))
      }
    }
    if(r.near&&(name==='hatch'||name==='transom')&&tri.every(p=>
       Math.abs(p[2]+(tug?3.299:4.555))<.0001))printed++
    added.push({a,u,v,name})
    steps.add(name)
  }
  if(r.near&&printed<8)flags.add(tag+' registration '+printed)
  labels+=printed
  // Keep prior engine body findings separate. Check the new faces both
  // against each other and against the actual host, including the deck.
  const clashes=skins(g,parts)
  for(const s of clashes)if(s.includes('NEW@'))flags.add(tag+' '+s)
  const floating=islands(g,parts)
  for(const group of floating){
    const items=group.filter(p=>p.method.includes('NEW@'))
    if(items.length)flags.add(tag+' detached '+group.length+' '+items.slice(0,3).map(
      p=>p.method+' '+fmt(p.low.map((v,k)=>(v+p.high[k])*.5))).join('/'))
  }
  if(targets.length<4)flags.add(tag+' missing tail lamps')
  for(const x of [-4.9,0,4.9])for(const y of [1.56,3.4,6.7])for(const t of targets){
    const eye=[x,y,r.f.tail-5.25],ray=sub(t,eye)
    rays++
    for(const {a,u,v,name} of added){
      const p=cross(ray,v),det=dot(p,u)
      if(Math.abs(det)<1e-13)continue
      const delta=sub(eye,a),q=cross(delta,u)
      const e=dot(delta,p)/det,f=dot(ray,q)/det,k=dot(v,q)/det
      if(e<0||f<0||e+f>1||k<=0||k>=.9999998)continue
      flags.add(tag+' brake '+fmt(t)+' '+name);break
    }
  }
  return {newTri:added.length,oldOverlaps:clashes.filter(s=>!s.includes('NEW@')).length,
    oldIslands:floating.filter(g=>!g.some(p=>p.method.includes('NEW@'))).length,printed,steps}
}

// Geometry sheet in neutral workshop light. Interpolate the emission,
// finish and actual vertex normals. This intentionally omits the dynamic
// per-fleet repainting pass so the die's own highlights can be judged.
function project(g,names,config,w){
  const [look,eye,width]=config
  const h=Math.round(w*.57),pitch=w/width
  const right=unit(cross([0,1,0],eye)),out=unit(eye),up=cross(out,right)
  const depth=new Float32Array(w*h).fill(-Infinity)
  const ownership=new Array(w*h),data=sheet?Buffer.alloc(w*h*3,196):null
  const points=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),look)
    points.push([.5*w+dot(p,right)*pitch,.5*h-dot(p,up)*pitch,dot(p,out)])
  }
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>points[j])
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(x0>=x1||y0>=y1)continue
    const u=sub(b,a),v=sub(c,a),d=u[0]*v[1]-u[1]*v[0]
    if(d<1e-7)continue
    const owner=names[i/3]
    const normals=sheet?ids.map(j=>at(g.norm,j)):null
    const stock=g.finish[ids[0]*2+1],pulse=lens(g,ids[0])
    const colour=sheet?g.tint.slice(ids[0]*4,ids[0]*4+3):null
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1]
      const j=(dx*v[1]-dy*v[0])/d,k=(dy*u[0]-dx*u[1])/d
      if(j<0||k<0||j+k>1)continue
      const z=a[2]+j*u[2]+k*v[2],p=y*w+x
      if(z<=depth[p])continue
      depth[p]=z;ownership[p]=owner
      if(!sheet)continue
      const n=unit(normals[0].map((q,m)=>q*(1-j-k)+normals[1][m]*j+normals[2][m]*k))
      const nd=Math.max(0,dot(n,out)),ry=2*nd*n[1]-out[1]
      const sun=Math.max(0,.807*n[1]-.266*dot(n,right)+.487*nd)
      const shiny=stock===72?.69:stock===65?.83:stock===66?.9:.16
      const shade=.34+.165*nd+.524*sun
      const sky=Math.max(0,ry)*.15+.43*Math.exp(-420*(ry-.196)**2)+.17*Math.exp(-34*(ry+.248)**2)
      const light=[5,6,9].includes(pulse)
      for(let m=0;m<3;m++){
        const v=light?colour[m]*1.33:colour[m]*shade+shiny*(sky+.117*(1-nd)**3)*(.84+.08*m)
        data[p*3+m]=Math.round(Math.min(255,Math.max(0,v*255)))
      }
    }
  }
  const visible=new Map()
  for(let i=0;i<depth.length;i++){
    const name=ownership[i]
    if(name)visible.set(name,(visible.get(name)??0)+1)
    if(!sheet||!Number.isFinite(depth[i]))continue
    let ao=0
    for(const off of [-1,1,w,-w,w-1,w+1,-w-1,-w+1]){
      if(depth[i+off]>depth[i]+.009)ao+=.039
      if(depth[i+off*7]>depth[i]+.049)ao+=.026
      if(depth[i+off*17]>depth[i]+.094)ao+=.013
    }
    for(let j=0;j<3;j++)data[3*i+j]*=Math.max(.34,1-ao)
  }
  return {w,h,visible,data}
}


const views={
  tug:[
    [[0,1.241,-1.901],[0,.136,-1],3.947],
    [[0,1.779,-1.854],[-.09,.815,-1],3.488],
    [[0,1.504,-1.247],[.874,.581,-.837],5.291],
    [[0,1.431,-1.321],[-.721,.43,-.873],5.35],
  ],
  plow:[
    [[0,1.793,-3.862],[0,.148,-1],4.981],
    [[0,2.336,-3.423],[.172,.787,-1],4.534],
    [[0,2.03,-2.47],[-.759,.483,-1],5.864],
    [[0,1.836,-3.833],[.876,.327,-1],4.794],
  ],
}
for(const [o,slot] of sets)for(const detail of ['road','near']){
  const tag=[o.site,o.role,o.variant,detail].join('/')
  const w=new Works(),record=capture(w),g=w.g,options={...o,detail}
  motor(w,o.role,options)
  const parts=record()
  const {keys,r}=tags(options)
  const remaining=new Set(keys.keys()),names=[]
  for(let i=0;i<g.idx.length;i+=3){
    const k=key(face(g,i))
    names.push(keys.get(k));remaining.delete(k)
  }
  if(remaining.size)flags.add(tag+' missing registration '+remaining.size+'/'+keys.size)
  if(![g.pos,g.norm,g.tint,g.finish,g.uv].every(v=>v.every(Number.isFinite)))flags.add(tag+' data')
  const {steps,...metrics}=verify(w,r,parts,names,tag)
  if(metrics.newTri>(r.near?10000:1200))flags.add(tag+' hardware budget '+metrics.newTri)
  const visible={},direct={}
  for(const [angle,config] of views[o.role].entries()){
    const high=slot>=0&&sheet&&r.near&&(slot<4?angle<3:angle===2)
    const view=project(g,names,config,high?1372:376)
    for(const [name,n] of view.visible){
      visible[name]=(visible[name]??0)+n
      if(angle===0)direct[name]=n
    }
    if(high){
      const input=await sharp(view.data,{raw:{width:view.w,height:view.h,channels:3}}).resize(724,412).png().toBuffer()
      plates.push({input,left:(slot<4?angle:slot-5)*732,top:Math.min(slot,4)*420})
    }
  }
  for(const name of steps){
    if(!(visible[name]>18))flags.add(tag+' invisible '+name)
    if(/^(transom|pintle|hatch|port|plant)/.test(name)&&!(direct[name]>8))
      flags.add(tag+' buried tail '+name)
  }
  const name=o.site+'/'+o.role
  if(detail==='near'&&!inspect.has(name))console.log(tag,'approach pixels',direct)
  if(detail==='near')inspect.add(name)
  console.log(tag,'assembled',g.idx.length/3,JSON.stringify(metrics))
  draws++
}
if(sheet){
  if(plates.length!==15)flags.add('sheet panels '+plates.length)
  await sharp({create:{width:2188,height:2092,channels:3,background:'#141d22'}})
    .composite(plates).png().toFile('pintle.png')
}
for(const f of [...flags].slice(0,90))console.log('FAIL',f)
console.log({draws,rays,labels,slide,issues:flags.size})
if((flags.size||!rays||inspect.size!==4)&&process.env.STRICT!=='0')process.exitCode=1
