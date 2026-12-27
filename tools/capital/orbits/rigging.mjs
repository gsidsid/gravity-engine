// Hosted Node 24. Build each real construction lot once, and draw the
// added assembly separately to identify its exact range in that lot.
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { construction } = await library('buildsites/index.ts')
const { rigging } = await library('buildsites/rigging.ts')
const { bench } = await library('buildsites/yard.ts')
const { cranes } = await library('buildsites/derrick.ts')
const { dot,cross,sub } = await library('../vessel/geometry.ts')

// Each [xmin,xmax,ymin,ymax,zmin,zmax] is a *local* bay on a surveyed
// floor or across two steel beams. Separate reservations for the winch,
// sheet metal and the truss prevent the equipment drifting between levels.
const bays={
  103:[
    [31.15,53.16,107.151,110,-4.42,6.16],
    [34.11,57.69,114.656,115.18,-25.87,-12.53],
    [8.12,21.28,128.4,131.98,-15.02,-2.91],
  ],
  105:[
    [4.45,20.5,144.4,151.37,-21.1,12.2],
    [22.87,25.72,144.4,149.79,-24.2,12.2],
    [-15.1,-4.33,144.4,146.27,-1.55,7.67],
  ],
  110:[
    [-35.8,-20.2,71.4,75.47,-13.1,3.1],
    [-11.25,7.13,32.9,35.68,.86,5.74],
    [-13.55,-9.21,32.9,35.54,-20.57,-5.12],
  ],
}
const protectedAreas={
  103:[['east core',[5.3,26.7,90,128.4,-19.6,1.6]],['clear aisle',[27,30.9,107.15,110.6,-24,10]]],
  105:[['hoist lane',[-3.65,4.1,144.4,148,-21,14]],['cassette sweep',[22.12,47,143,155,-11.63,-.37]]],
  110:[['distributor hose',[23,27,39,52,-14,-10]],['pour',[14,43,32.9,43,-22,11]],['aisle',[-14,12,32.9,36,-3.54,-.08]]],
}
const eps=1e-5, indices=[0,1,2], point=(a,j)=>a.slice(j*3,j*3+3)
const fit=(p,b)=>indices.every(i=>p.low[i]>=b[2*i]-eps&&p.high[i]<=b[2*i+1]+eps)
const meets=(p,b)=>indices.every(i=>p.low[i]<b[2*i+1]-eps&&p.high[i]>b[2*i]+eps)
const label=p=>p.method+'@'+indices.map(k=>((p.high[k]+p.low[k])*.5).toFixed(4)).join(',')
let drawings=0, failures=0
for(const family of [103,105,110]) for(const theme of ['alpine','ice','badlands']) {
  const sizes=[],result=[]
  for(const lod of [0,1,2]){
    const assembled=new Works(), finish=capture(assembled)
    construction(assembled,theme,family,lod)
    const parts=finish(),g=assembled.g
    const isolated=new Works(),read=capture(isolated)
    const yard=bench(isolated,theme,family,lod)
    rigging(yard)
    const count=read().length, fresh=parts.slice(-count)
    const issues=[], first=g.pos.length-isolated.g.pos.length
    if(!count||fresh[0].start*3!==first||isolated.g.pos.some((v,i)=>Math.abs(v-g.pos[first+i])>eps))
      issues.push('assembly not placed at surveyed position')
    const seen=bays[family].map(()=>0), plate=bays[family].map(()=>false)
    const {loadX,loadY,z}=cranes[family]
    const reach=family===103?9.84:family===105?5.8:8.34
    const load=[loadX-reach,loadX+reach,loadY-.42,yard.h,z-2.66,z+2.66]
    for(const p of fresh) {
      const i=bays[family].findIndex(box=>fit(p,box))
      if(i<0) issues.push('outside work bay '+label(p))
      else {
        seen[i]++
        if(Math.abs(p.low[1]-bays[family][i][2])<eps) plate[i]=true
      }
      if(meets(p,load)) issues.push('in suspended load '+label(p))
      for(const [name,box] of protectedAreas[family]) if(meets(p,box))issues.push(name+' blocked '+label(p))
    }
    if(!seen.every(Boolean)||!plate.every(Boolean)) issues.push('missing deck contact '+plate)
    const lot=[-yard.u,yard.u,0,yard.h,-yard.v,yard.v]
    for(const p of parts)if(!fit(p,lot))issues.push('lot overflow '+label(p))
    const {pos,norm,idx,uv}=isolated.g
    if(![pos,norm,uv,isolated.g.shades].every(a=>a.every(Number.isFinite)))issues.push('invalid buffer')
    let bad=0
    for(let i=0;i<idx.length;i+=3) {
      const [a,b,c]=idx.slice(i,i+3),p=point(pos,a)
      const normal=cross(sub(point(pos,b),p),sub(point(pos,c),p)),area=Math.hypot(...normal)
      if(!(area>1e-9)||[a,b,c].some(j=>dot(normal,point(norm,j))>-.89*area))bad++
    }
    if(bad)issues.push('area/winding '+bad)
    // Include the original site, not just the new rigging. The plate
    // datum is above ground, so require contact all the way to grade.
    issues.push(...skins(g,parts))
    islands(g,parts)
    const root=p=>{while(parts[p.root]!==p)p=parts[p.root];return p}
    const ground=new Set(parts.filter(p=>p.low[1]<eps).map(root))
    if(ground.size!==1) issues.push('ground roots '+ground.size)
    for(const p of fresh)if(!ground.has(root(p)))issues.push('disconnected '+label(p))
    if(issues.length) console.log(family,theme,lod,issues.length,issues.slice(0,18))
    failures+=issues.length
    sizes.push(idx.length/3)
    result.push(g.idx.length/3)
    drawings++
  }
  console.log({family,theme,added:sizes,total:result})
}
console.log({drawings,failures})
if(drawings!==27||failures)process.exitCode=1
