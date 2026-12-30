// Hosted only. Project the free-spanning steel from a close inspection
// and from the Ordo street camera in Range 356. The latter replays the
// 553 m elevated crossing seen in 227. No vehicles or traffic light poles.
import {registerHooks,createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const survey={"road":[[7850.057898836386,553,8805.423223034766,5272,2],[8174.335540741892,553,8564.466772695283,5272,1],[8201.791055961898,553,8544.550871071224,0,0],[8229.697896533871,553,8525.242360204547,0,0],[8258.036374277588,553,8506.514743868875,0,0],[8286.786801012828,553,8488.341525837825,0,0],[8315.929488559364,553,8470.696209885013,0,0],[8345.444748736976,553,8453.552299784065,0,0],[8375.312893365444,553,8436.883299308594,0,0],[8405.51423426454,553,8420.662712232224,0,0],[8436.029083254041,553,8404.864042328574,0,0],[8466.837752153731,553,8389.46079337126,0,0],[8497.92055278338,553,8374.426469133905,0,0],[8529.257796962767,553,8359.734573390126,0,0],[8560.829796511673,553,8345.358609913545,5273,3],[8593.25586249452,553,8330.992597720453,0,0],[8625.884805316553,553,8316.899615873366,0,0],[8658.695729412191,553,8303.051543254453,0,0],[8691.667739215854,553,8289.420258745875,0,0],[8724.77993916196,553,8275.977641229802,0,0],[8758.01143368493,553,8262.6955695884,0,0],[8791.341327219181,553,8249.545922703834,0,0],[8824.748724199133,553,8236.500579458272,0,0],[8858.212729059209,553,8223.53141873388,0,0],[8891.712446233823,553,8210.610319412825,0,0],[8925.226980157398,553,8197.709160377271,0,0],[8958.735435264354,553,8184.799820509386,0,0],[8992.216915989107,553,8171.854178691338,0,0],[9025.65052676608,553,8158.844113805291,0,0],[9059.01537202969,553,8145.7415047334125,0,0],[9092.290556214357,553,8132.5182303578695,0,0],[9125.4551837545,553,8119.146169560827,0,0],[9158.488359084537,553,8105.597201224453,0,0],[9191.369186638893,553,8091.843204230912,5103,3],[9224.430729409267,553,8077.702868194641,0,0],[9257.293664567138,553,8063.295247310193,0,0],[9289.936408777587,553,8048.5912948641735,0,0],[9322.337378705684,553,8033.561964143188,0,0],[9354.47499101651,553,8018.178208433842,0,0],[9386.327662375143,553,8002.410981022742,0,0],[9417.873809446652,553,7986.231235196492,0,0],[9449.09184889612,553,7969.6099242416985,0,0],[9479.960197388618,553,7952.518001444967,0,0],[9510.457271589225,553,7934.926420092903,0,0],[9540.561488163019,553,7916.806133472112,0,0],[9570.251263775073,553,7898.128094869201,0,0],[9599.505015090466,553,7878.863257570774,0,0],[9628.30115877427,553,7858.982574863437,0,0],[9656.618111491565,553,7838.457000033797,5105,1],[10014.607785476359,553,7572.450621688724,5105,2]],"axis":[0.8026674304591759,0.5964268572759479],"from":[9037.347316715852,511.297595,8034.708493640663],"at":[9040.622619203068,510.88436,8038.202367432665],"fov":0.8664014715108437}
const mission=process.argv[2]||''
const themes=mission.includes('spaceport')?['alpine']:mission.includes('snowport')?['ice']:mission.includes('dustport')?['badlands']:(process.env.THEMES||'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=1264,height=711
const flags=new Set()
const at=(p,j)=>p.slice(j*3,j*3+3)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const roles={trestleBay:1,runningFlange:2,diagonal:3,needle:3}
const marks={'trestleBay':['trestleBay'],'shearPlate':['diagonal','needle','runningFlange']}
const ranges=new WeakMap()
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 for(const [file,names] of Object.entries(marks)){
   if(url!==new URL('citykit/mobility/ordinary/'+file+'.ts',root).href)continue
   let src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   for(const name of names){
     const edit=src.replace('export function '+name+'(', 'function cast_'+name+'(')
     if(edit===src)throw Error(name+' not captured')
     src=edit+'\nexport function '+name+'(...args){return globalThis.noteMark("'+name+'",cast_'+name+',args)}\n'
   }
   return {...f,source:src}
 }
 return f
}})
globalThis.noteMark=(name,fn,args)=>{
 const g=args[0].g,low=g.pos.length/3
 fn(...args)
 if(!ranges.has(g))ranges.set(g,[])
 ranges.get(g).push([low,g.pos.length/3,roles[name]])
}
const {deck}=await library('../urban/motorways/deck.ts')
const {web,tendon}=await library('../urban/motorways/tendon.ts')
const {trusses,fall,footing}=await library('../urban/motorways/section.ts')
const {profiles}=await library('mobility/ordinary/curvature.ts')
const {cap,fork}=await library('../urban/motorways/bearings.ts')
hook.deregister()
async function plate({g,eye,target,fov,key,live=false,project=p=>p}){
  const ss=live?2:1,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const center=(h>>1)*w+(w>>1)
  let through
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(project(at(g.pos,i)),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const role=g.group[j]
    const tip=at(g.pos,j)
    const group=role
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
    // Long chords can extend past the eye. Clip them at the camera
    // instead of dropping a complete span-wide triangle.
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
      const level=g.finish[2*x+1]===70?1.26:.617+.57*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return g.tint.slice(x*4,x*4+3).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      if(index===center)through=[role||'host',fmt(eye.map((p,k)=>p+f[k]/depth)),fmt(tip)]
      visible[index]=group
      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const hits=new Array(5).fill(0)
  for(const g of visible)hits[g]++
  console.log(key,"pixels on pressure bay, flange, knee, active marker",hits.slice(1).map(v=>v/(ss*ss)),through)
  const minimum=live?[0,250,250,250,3]:[0,750,750,750,10]
  for(let i=1;i<5;i++)if(hits[i]<minimum[i]*ss*ss)flags.add(key+' low coverage on role '+i+' ('+hits[i]+')')
  if(!sharp)return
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
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(1152).jpeg({quality:84}).toFile(key+'.jpg')
}


// Replay the same tensor used by urban/motorways. A prototype's X
// direction carries the span skew and optional fall. Y changes web depth.
function builder(theme){
 const g={pos:[],norm:[],tint:[],finish:[],idx:[],group:[]}
 function add(fn,lod,profile,u,y,v,dx,dz,c,s,offset=0,rise=0,squeeze=1,shear=0){
   const w=new Works(),b=w.g,den=c*dx-s*dz
   if(fn===deck)fn(w,theme,lod,0,0,profile)
   else fn(w,theme,lod)
   const count=b.pos.length/3,first=g.pos.length/3
   const roles=new Uint8Array(count)
   for(const [a,z,gp] of ranges.get(b)||[])roles.fill(gp,a,z)
   for(let i=0;i<count;i++){
     const x=b.pos[3*i],h=b.pos[3*i+1],q=b.pos[3*i+2]+shear*(h+17)
     g.pos.push(u+dx*x+s*q,y+offset+squeeze*h+rise*x,v+dz*x+c*q)
     const nz=b.norm[i*3+2],ny=(b.norm[i*3+1]-shear*nz)/squeeze,nx=b.norm[i*3]-rise*ny
     g.norm.push(...unit([(nx*c-dz*nz)/den,ny,(dx*nz-s*nx)/den]))
     g.tint.push(b.tint[i*4],b.tint[i*4+1],b.tint[i*4+2],b.tint[i*4+3])
     g.finish.push(b.finish[i*2],b.finish[i*2+1])
     g.group.push(fn===tendon&&b.finish[i*2+1]===70?4:roles[i])
   }
   for(const id of b.idx)g.idx.push(id+first)
 }
 function section(a,z,lod,profile,...mount){
   const d=(a+z)*.5
   add(deck,lod,profile,...mount)
   if(!d)return
   add(tendon,lod,0,...mount,-12.55-d,(a-z)/36)
   if(d>=1.32)add(web,lod,0,...mount,-12.55,0,d/16)
 }
 return {g,add,section}
}
function alignment(theme){
 const {road,axis:[c,s],from}=survey
 const {intervals,panels}=trusses(road),bows=profiles(road,c,s)
 const {g,add,section}=builder(theme)
 const path=mission.includes('spaceport')?mission:null
 const plan=path?JSON.parse(readFileSync(path,'utf8')):null
 const city=plan?.capital??plan?.site?.capital??plan
 let cuts=0,sockets=0
 for(let i=1;i<road.length;i++){
   const [a,,b]=road[i-1],[x,y,z,owner,role]=road[i]
   const len=intervals[i]-intervals[i-1],n=Math.max(1,Math.round(len/36))
   const dx=(x-a)/(n*36),dz=(z-b)/(n*36)
   const distance=(u,v)=>Math.hypot(from[0]-u,from[1]-y,from[2]-v)
   if(role===3&&distance(x,z)<251){
     const ward=city?.wards?.[owner-1]
     add(cap,1,0,x,y,z,c,-s,c,s)
     if(ward)add(fork,1,0,x,y,z,c,-s,c,s,0,0,1,-footing(ward,x,z)/22)
     sockets++
   }
   for(let k=0;k<n;k++){
     const lo=k/n,hi=(k+1)/n,mid=(lo+hi)*.5
     const u=a+(x-a)*mid,v=b+(z-b)*mid,d=distance(u,v)
     if(d>251)continue
     const t=panels[i]
     section(fall(t,lo),fall(t,hi),d<162?2:1,n===1?bows[i]:0,u,y,v,dx,dz,c,s)
     cuts++
   }
 }
 console.log('actual 356a axis and fall',{cuts,sockets,withBearingFoot:!!city})
 if(cuts<7||sockets!==1)flags.add('survey framing')
 return g
}
const bend=([x,y,z])=>[x,y-(x*x+z*z)/2e6,z]
for(const t of themes){
 for(const d of [1,2]){
    const {g,section}=builder(t)
    section(16.375,18.55,d,0,0,0,0,1,0,1,0)
    await plate({g,eye:d===1?[-5.75,-13.52,-50.3]:[9.83,-19.7,50.57],target:[0,-14.4,0],
                 fov:.874,key:'trestle-'+t+'-'+d})
 }
 if(t==='alpine'){
   await plate({g:alignment(t),eye:bend(survey.from),target:bend(survey.at),project:bend,
     fov:survey.fov,key:'trestle-356',live:true})
 }
}
console.log('issues',flags.size,[...flags])
if(flags.size)process.exitCode=1
