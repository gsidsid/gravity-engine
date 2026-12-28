// Hosted only, Node 24. Run from the actual address and roof dispatcher.
// Capture the original two factory banks and their replacements separately.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'

const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const {yard}=await library('../urban/admiralty/works.ts')
const {inspection}=await library('interline/customs/inspection.ts')
const older="import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'\nimport { metal } from '../../../port/metalwork'\nimport { inscription } from '../../../urban/estates/front'\nimport { X, Y, Z, type Axes } from '../../../vessel/geometry'\nimport { cast, slab, weld } from '../../fabric/armour'\nimport { returnWall } from '../../harbours/reveal'\nimport { hands, ochre, rim, steel } from '../section'\n\nconst axis:Axes=[Z,X,Y]\nconst blue=metal.optic(0x58c9df),amber=metal.optic(0xffac46)\nconst iris=metal.glass(0x14323e),focus=metal.optic(0xd2eadc)\nconst brass=metal.turned(0xa87c52),rubber=metal.elastic(0x101c23)\nconst white=metal.ceramic(0xdbded1),oxide=metal.enamel(0x783421)\n\n// A through D in increasing road Z. A head reads the same axle at entry\n// and exit, so the ID is the same on its reverse and its lane pedestal.\nexport function laneId(z:number){return z< -7.2?'A':z<0?'B':z<7.2?'C':'D'}\n\nexport function badge(r:Yard,id:string,x:number,y:number,z:number,h:number){\n  const w=h*1.319\n  r.box(ink,x,y,z-.036,w,h,.153,r.fine?.049:0)\n  if(!r.mid)return\n  inscription(r.g,id,[x-h*.123,y,z+.032],h*.714,h*.895,focus,true,true,.024)\n  r.box(ochre,x+h*.431,y,z+.044,h*.126,h*.69,.057)\n}\n\n// Spun metal barrel, recessed inspection ring and a convex front element.\n// The active face points down the road. There is no downward luminaire.\nexport function objective(r:Yard,x:number,y:number,z:number,b:number,warm=false){\n  const {t,mid,fine}=r,n=fine?14:mid?9:6\n  const barrel=warm?brass:rim,diode=warm?amber:blue\n  if(!mid){\n    t.pipe(iris,[x,y,z-b*.21],[x,y,z+b*.554],b,6,b*.854)\n    t.pipe(diode,[x,y,z+b*.472],[x,y,z+b*.586],b*.44,6)\n    return\n  }\n  t.turn(barrel,[x,y,z],[\n    [-b*.28,b],[b*.479,b],[b*.662,b*.817],[b*.662,b*.736],[b*.278,b*.736],\n  ],n,axis)\n  t.turn(diode,[x,y,z],[\n    [b*.389,b*.773],[b*.544,b*.762],[b*.544,b*.568],[b*.353,b*.562],\n  ],n,axis)\n  t.turn(iris,[x,y,z],[[b*.446,b*.612],[b*.59,b*.429],[b*.635,0]],n,axis)\n  if(fine){\n    t.pipe(focus,[x-b*.231,y+b*.197,z+b*.538],[x-b*.231,y+b*.197,z+b*.653],b*.096,6)\n    t.pipe(ink,[x,y,z+b*.559],[x,y,z+b*.664],b*.218,10)\n  }\n}\n\n// A pendulous camera and a separate rangefinder share a through axle.\n// The two trunnions enter the yoke rather than ending at the fairing.\nfunction pendulum(r:Yard,back:Yard,id:string){\n  const {box,t,mid,fine}=r\n  const h=7.322\n  box(r.service,0,8.66,0,2.799,.487,1.51,mid?.131:0)\n  t.pipe(rib,[-1.343,h,0],[1.343,h,0],.237,mid?10:6)\n  t.pipe(r.hull,[-.223,h,-.729],[-.223,h,.729],.773,mid?12:8)\n  box(steel,.779,h+.116,0,.741,.926,1.337,mid?.116:0)\n  for(const k of hands){\n    const x=k*1.228\n    box(steel,x,7.923,0,.325,1.764,.599,mid?.058:0)\n    if(mid){\n      t.pipe(rubber,[x,h,0],[x+k*.239,h,0],.323,10)\n      t.pipe(zinc,[x+k*.167,h,0],[x+k*.321,h,0],.177,8)\n    }\n  }\n  for(const a of [r,back]){\n    const k=a===r?1:-1\n    a.t.pipe(cast,[-.223*k,h,.629],[-.223*k,h,.821],.623,mid?12:6)\n    objective(a,-.223*k,h,.812,.553)\n    // Align below the 8.715 m boom and above the lens shade.\n    badge(a,id,0,8.467,.764,.427)\n    if(!mid)continue\n    a.box(ink,.776*k,h+.119,.671,.629,.812,.166)\n    objective(a,.776*k,h+.192,.738,.244,true)\n    a.box(focus,.778*k,h-.118,.753,.368,.093,.066)\n    a.box(weld,-.215*k,h+.638,.821,1.268,.129,.773,.042)\n    if(fine)for(const k of hands)\n      a.box(white,k*.951,8.666,.733,.416,.098,.086)\n  }\n}\n\n// The polar lock carries two heated apertures in a single replaceable\n// ceramic jacket. The horizontal slot below them is the de-icing return.\nfunction jacket(r:Yard,back:Yard,id:string){\n  const {box,mid,fine}=r\n  box(r.service,0,8.213,0,1.883,1.436,1.621,mid?.172:0)\n  slab(r,[0,7.369,2.817,1.556,[.375,.375,.237,.237]],-.917,.913,r.hull,mid?.12:0)\n  for(const a of [r,back]){\n    a.box(ink,0,7.429,.905,2.471,1.074,.227,mid?.106:0)\n    for(const k of hands)objective(a,k*.563,7.424,1.012,.457,k<0)\n    badge(a,id,0,8.431,.821,.494)\n    if(!mid)continue\n    // A short heated return behind the ID sightline, with separate\n    // extended snow shoes over the two apertures. From a driver's eye\n    // the old single lip hid the bottom half of the lane character.\n    a.box(white,0,7.993,.747,2.499,.134,.626,.032)\n    for(const k of hands){\n      a.box(white,k*.834,8.018,1.192,.911,.164,.611,.041)\n      a.box(steel,k*.834,7.969,1.474,.771,.087,.119,.018)\n      if(fine){\n        for(const j of hands)\n          a.box(rubber,k*.834+j*.224,8.101,1.262,.041,.024,.304,.009)\n      }\n    }\n    a.box(rubber,0,6.763,.901,1.819,.186,.24)\n    a.box(amber,0,6.759,1.033,1.597,.056,.067)\n    for(const k of hands){\n      const u=k*1.142\n      a.box(steel,u,7.337,.978,.184,1.321,.263)\n      if(fine)for(const v of hands)\n        a.t.pipe(zinc,[u,7.392+v*.411,1.054],[u,7.392+v*.411,1.196],.067,6)\n    }\n  }\n}\n\nfunction purge(r:Yard,back:Yard,id:string){\n  const {box,mid,t,fine}=r\n  // The lower optics ride in a dustproof sliding drawer. Paint is worn\n  // back to bare steel where the runners touch the lower stop.\n  box(oxide,0,7.353,0,2.573,1.523,1.582,mid?.172:0)\n  box(cast,0,8.493,0,2.133,.813,1.717,mid?.122:0)\n  for(const k of hands){\n    const u=k*1.266\n    box(r.hull,u,7.898,0,.377,1.977,.663,mid?.096:0)\n    if(!mid)continue\n    t.pipe(brass,[u,7.269,-.793],[u,7.269,.793],.267,fine?12:8)\n    t.pipe(weld,[u,7.554,0],[u,8.896,0],.234,8)\n    box(steel,u,8.366,0,.531,.219,.809)\n  }\n  for(const a of [r,back]){\n    a.box(rubber,0,7.354,.764,2.324,1.263,.287,mid?.092:0)\n    objective(a,-.086,7.349,.896,.558,true)\n    // The distant sightline just clears the leading soffit flange.\n    badge(a,id,0,8.417,.866,.462)\n    if(!mid)continue\n    // A shallow centre lip over the amber barrel drains to the two\n    // longer ejector chutes. The serial plate keeps its original mount.\n    a.box(ochre,0,7.979,.896,2.482,.117,.528,.027)\n    a.box(steel,0,7.964,1.162,.983,.086,.154,.019)\n    for(const k of hands){\n      a.box(ochre,k*.85,8.011,1.216,.785,.168,.478,.033)\n      if(fine){\n        a.box(steel,k*.85,7.973,1.443,.642,.061,.103,.014)\n        a.box(rubber,k*.85,8.091,1.222,.454,.027,.279,.009)\n      }\n    }\n    a.box(steel,.834,7.317,.936,.447,1.123,.261,.057)\n    a.box(ink,.839,7.332,1.064,.336,.941,.152)\n    a.box(weld,-.885,7.374,.958,.374,1.179,.214)\n    for(let j=-1;j<=1;j++){\n      a.box(j===0?blue:focus,.84,7.33+j*.285,1.137,.181,.146,.067)\n      a.box(ink,-.886,7.311+j*.223,1.058,.279,.102,.074)\n    }\n    for(const k of hands){\n      const u=k*1.276\n      a.t.pipe(rubber,[u,7.268,.742],[u,7.268,.874],.171,8)\n      a.box(rim,k*.735,6.732,.759,.476,.116,.163)\n      if(fine){\n        a.t.pipe(zinc,[u,7.268,.848],[u,7.268,.948],.083,6)\n        a.box(ochre,k*.846,8.541,.829,.215,.352,.122)\n      }\n    }\n  }\n}\n\nexport function inspection(d:Yard,s:-1|1,z:number){\n  const a=returnWall(d,s*5.612,z,s),b=returnWall(d,s*5.612,z,s<0?1:-1)\n  const id=laneId(z)\n  if(d.dry)purge(a,b,id)\n  else if(d.ice)jacket(a,b,id)\n  else pendulum(a,b,id)\n}\n"
const oldURL=new URL('citykit/interline/customs/inspection.ts?prior',root).href
const hook=registerHooks({load(url,ctx,next){
  if(url!==oldURL)return next(url,ctx)
  return {format:'module',source:stripTypeScriptTypes(older),shortCircuit:true}
}})
const {inspection:prior}=await import(oldURL)
hook.deregister()
const point=(arr,k)=>arr.slice(3*k,3*k+3)
const who=p=>p.method+'('+p.low.map((x,j)=>((x+p.high[j])/2).toFixed(3)).join(',')+')'
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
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


let flags=0,draws=0
const W=556,H=398,gap=4,tiles=[]
for (const [row,theme]of ['alpine','ice','badlands'].entries())for(const level of [0,1,2]){
 const beams=[]
 for (const [v,make] of [prior,inspection].entries()){
  const w=new Works(),t=w.g,done=capture(w)
  make(yard(w,theme,level),1,-9.9)
  const parts=done(),hits=skins(t,parts),free=islands(t,parts),issues=new Set()
  const low=[1e4,1e4,1e4],high=[-1e4,-1e4,-1e4]
  for(const q of parts)for(let k=0;k<3;k++){
    low[k]=Math.min(low[k],q.low[k])
    high[k]=Math.max(high[k],q.high[k])
  }
  const {pos,norm,idx}=t
  for(let i=0,p=0;i<idx.length;i+=3){
    const ids=idx.slice(i,i+3),[a,b,c]=ids.map(j=>point(pos,j))
    const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n)
    while(p+1<parts.length&&parts[p].end<=ids[0])p++
    if(!(d>1e-13)||ids.some(k=>!(dot(n,point(norm,k))<-.32*d)))issues.add('winding '+who(parts[p]))
  }
  for(const h of hits)issues.add('conflict '+h)
  for(const g of free)issues.add('island '+g.length+' '+g.slice(0,4).map(who).join(' '))
  if(v){
    const base=beams[0]
    for(let i=0;i<3;i++)if(low[i]<base.low[i]-.00001||high[i]>base.high[i]+.00001)issues.add('exceeds envelope '+i)
    const errors=[...issues].filter(h=>!base.issues.has(h))
    flags+=errors.length
    console.log(theme,level,'triangles',base.cost,'->',idx.length/3,'bounds',low,high,'legacy',base.issues.size,'unchanged',[...issues].length-errors.length,'new issues',errors.length)
    if(level===2)for(const s of issues)if(base.issues.has(s))console.log('legacy',s)
    for(const e of errors)console.log(e)
    draws++
  }
  beams.push({low,high,cost:idx.length/3,issues})
  if(level===2)for(let n=0;n<2;n++){
    if(n===1&&!v)continue
    const target=[5.612,7.717,-9.9],from=n?[8.531,4.156,-6.276]:[19.41,1.42,-10.51]
    const {data}=image(t,from,target,n?1.409:4.061,W*2,H*2)
    const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:(v+n)*(W+gap),top:row*(H+gap)})
  }
 }
}
const create={width:3*(W+gap)-gap,height:3*(H+gap)-gap,channels:3,background:'#101921'}
await sharp({create}).composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('prism.jpg')
console.log({draws,flags})
if(flags)process.exitCode=1
