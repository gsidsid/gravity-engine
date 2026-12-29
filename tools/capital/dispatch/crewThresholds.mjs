// Hosted Node 24. Pass the active Frost seatplan/live.json.
// Test the final portFace channels, including split prototypes and the
// first-frame avenue while the worker is still preparing a real court.
import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { Works, library } from '../terrace/load.mjs'
const { streetPlan } = await library('projectors/plan.ts')
const { accessLots } = await library('access/routes.ts')
const { sills, paving } = await library('../urban/terraces.ts')
const { avenues } = await library('../urban/pavement/avenue.ts')
const { way, across } = await library('../urban/pavement/surface.ts')
const { setback } = await library('../urban/pavement/survey.ts')
const { viaductBody, viaductBearing, viaductProxy } = await library('../urban/viaducts.ts')
const { fitSpan, divide } = await library('../urban/viaducts/gussets.ts')
const { prepareWorks } = await library('../port/prepared.ts')
const { divider, promenade, rail } = await library('mobility/passage.ts')
const issues = new Map(), sides = [-1, 1]
const totals = { plans: 0, sections: 0, triangles: 0, hotCuts: 0, caps: 0,
  stock: 0, real: 0, drives: 0, checks: 0, frostPhoto: 0, heatedDoors: 0, exposedDrives: 0, steep: 0, slabTags: 0 }
function flag(reason,...data){
  const group = issues.get(reason) ?? { count:0, samples:[] }
  if (++group.count <= 4) group.samples.push(data)
  issues.set(reason,group)
}
function drain(it){
  for(;;){ const next = it.next(); if(next.done) return next.value }
}
const terse = a => a.map(x => +x.toFixed(4))
const point = (p,k) => [p[3*k],p[3*k+1],p[3*k+2]]
function geometry(id,build,hot=false,cut=0,width=9.8){
  const g = new Works()
  build(g)
  const first = g.g.pos.length / 3
  if(cut) divide(g,width,cut<0)
  const mesh = drain(prepareWorks(g,false,true))
  const { data: { position:p, normal:n, indices:ix }, panel } = mesh
  const rows = []
  totals.sections++
  totals.triangles += ix.length/3
  let projectedArea=0, floorArea=0, decks=0, coldCaps=0, heatedCuts=0
  for(let j=0;j<ix.length;j+=3){
    const a=ix[j],b=ix[j+1],c=ix[j+2]
    // Also include the pressed cheeks of the true 129 mm casting.
    // They are steeper than the normal floor cut but a vertical probe
    // still hits their top surface and the conductor wraps both sides.
    const up=Math.min(n[3*a+1],n[3*b+1],n[3*c+1])
    const bevel=up>0&&up<.7&&id.startsWith('paving ')&&[a,b,c].every(k=>
      Math.abs(p[3*k+2])>=way-.00001&&Math.abs(p[3*k+2])<=way+.12901)
    if(up<.7&&!bevel)continue
    const [x,y,z]=point(p,a), [X,Y,Z]=point(p,b), [u,v,w]=point(p,c)
    const rx=X-x,rz=Z-z,sx=u-x,sz=w-z
    const det=rx*sz-rz*sx
    if(!Number.isFinite(det)) throw Error('invalid vertex '+id)
    if(Math.abs(det)<1e-11) continue
    const warm=[a,b,c].map(i=>panel?.[i*4]<-.5)
    const ready=warm.every(Boolean)
    if(bevel){
      totals.steep++
      if(id.startsWith('paving ice ')&&!ready)flag('cold curb return',id,j,terse([x,y,z]))
    }
    if(ready && Math.max(a,b,c)>=first) heatedCuts++
    if(hot&&warm.some(Boolean)&&!ready)flag('heat interpolates within triangle',id,j,terse([x,y,z]))
    if(Math.min(y,Y,v)>.78){
      if(hot&&ready)flag('warm parapet or roof',id,j,terse([x,y,z]))
      if(!ready)coldCaps++
    }
    if(Math.min(y,Y,v)>.11 || Math.max(y,Y,v)<-.04) continue
    const stock=panel?.[4*a+2], rough=panel?.[4*a+3]
    // Compare only the actual y=0 plate. Clipping a sloped return
    // beneath the deck to a diagonal changes how many of its faces
    // intersect the near-grade sample window, not the plate area.
    const floor=Math.max(Math.abs(y),Math.abs(Y),Math.abs(v))<.00001
    if(floor)floorArea+=Math.abs(det)*.5
    if(hot&&floor){
      decks++
      if(!ready) flag('snow on bridge plate',id,stock,terse([x,y,z]))
    }
    projectedArea+=Math.abs(det)*.5
    rows.push({x,y,z,rx,rz,sx,sz,det,ry:Y-y,sy:v-y,ready,stock,rough,
      l:Math.min(x,X,u)-.00001,r:Math.max(x,X,u)+.00001,
      bottom:Math.min(z,Z,w)-.00001,top:Math.max(z,Z,w)+.00001})
  }
  totals.hotCuts+=heatedCuts
  totals.caps+=coldCaps
  if(hot&&(!decks||!coldCaps||(cut&&!heatedCuts)))flag('missing thermal boundary',id,decks,coldCaps,heatedCuts)
  return { id, projectedArea, floorArea, triangles:ix.length/3,
    probe(x,z){
      let out
      for(const q of rows){
        if(x<q.l||x>q.r||z<q.bottom||z>q.top)continue
        const s=((x-q.x)*q.sz-(z-q.z)*q.sx)/q.det
        const t=((z-q.z)*q.rx-(x-q.x)*q.rz)/q.det
        if(s<-.00001||t<-.00001||s+t>1.00001)continue
        const h=q.y+s*q.ry+t*q.sy
        if(out&&h<=out.height+.00002)continue
        out={height:h,warm:q.ready,stock:q.stock,rough:q.rough,id}
      }
      return out
    }
  }
}
const area=(u,v)=>4*u*v-2*(u/28)*(v/17)
function preview(city,theme,masks){
  const pieces = new Map()
  let calls
  const draw = avenues({
    part(name,build){return {name,build}},
    stand({name,build},x,y,z,c,s,sx=1,sy=1,sz=1){
      let mesh=pieces.get(name)
      if(!mesh){mesh=geometry(name,build);pieces.set(name,mesh)}
      if(!(sx>0&&sz>0&&sy===1))flag('zero-sized fallback part',name,x,z,sx,sz)
      calls.push({x,z,c,s,sx,sz,mesh})
    }
  },theme,city)
  return function at(i,range){
    calls=[]
    draw(i,masks[i],range)
    const stands=calls
    const [x,z,u,v,,,c,s]=city.wards[i]
    const deck=stands.reduce((n,p)=>n+p.sx*p.sz*p.mesh.projectedArea,0)
    if(Math.abs(deck-area(u,v))>.03)flag('fallback area',i,area(u,v),deck)
    if(stands.length>53)flag('excess fallback placements',i,stands.length)
    return {
      calls:stands.length,
      tris:stands.reduce((n,p)=>n+p.mesh.triangles,0),
      probe(a,b){
        const X=x+a*c+b*s,Z=z-a*s+b*c
        let result
        for(const part of stands){
          const A=X-part.x,B=Z-part.z
          const q=part.mesh.probe((A*part.c-B*part.s)/part.sx,(B*part.c+A*part.s)/part.sz)
          if(q){
            if(result)flag('overlapping fallback surfaces',i,terse([a,b]),result.id,q.id)
            result=q
          }
        }
        return result
      }
    }
  }
}

const { registerWinterSeats, winterLots } = await library('access/frostSites.ts')
const { crewLinks } = await library('access/frostCrews.ts')
const { arcadeLinks } = await library('access/frostArches.ts')
const { address } = await library('../urban/chart.ts')
const { furnish, inventory } = await library('../urban/fittings.ts')
const { addressModel } = await library('../urban/models.ts')
const src=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=src.capital??src.site?.capital??src,street=streetPlan(city)
assert.equal(city.gate[6],2)
const masks=sills(city),fallback=preview(street,'ice',masks)
const reg={},kit=inventory('ice'),visited=new Set(),doors=[],lobbies=[]
const {abs,max,min,hypot}=Math
const crew=new Set()
let portals=0,aprons=0,fronts=0,detail=0,calls=0,tris=0,active=0,hot=0,tests=0
let seatIndex=-1,seats=[]
registerWinterSeats(reg,i=>{assert.equal(seatIndex,i);return seats})
for(const road of city.motorways){
  const [,,,,,,c,s]=city.wards[road[0][3]-1]
  for(const [x,y,z,id,kind] of road)if(kind===1||kind===2){
    const i=id-1,[e,n,u,v,,,a,b]=city.wards[i]
    visited.add(i)
    for(const hand of [-1,1]){
      const p=x-e+hand*16.068*s,q=z-n+hand*16.068*c
      const X=p*a-q*b,Z=p*b+q*a
      const site=crewLinks(city,i).find(t=>abs(t.x-X)<.0001&&t.z*Z>0)
      if(!site||abs(site.z-Z)>=site.v||site.u<1.81)flag('motorway contact',i,X,Z,site)
      if(site)crew.add(site)
      portals++
    }
  }
}
assert.equal(crew.size,portals)
for(let i=0;i<city.wards.length;i++){
  const w=city.wards[i],[,,u,v,,,c,s,first,n,use,seed]=w
  if(use<4||use>7||!n)continue
  if(!visited.has(i)){
    let relevant=false
    for(let j=first;j<first+n&&!relevant;j++){
      const f=address(city,j)[5]
      relevant=f===54||f===126
    }
    if(!relevant)continue
  }
  const lots=accessLots(city,w),streetEdge=setback(lots).street
  const pads=[...crewLinks(city,i),...arcadeLinks(city,w,streetEdge,lots)]
  if(!pads.length)continue
  const near=fallback(i,11.3),far=fallback(i,1460)
  calls=max(calls,near.calls);tris=max(tris,near.tris)
  if(near.tris-far.tris!==2*(near.calls-far.calls)||near.tris>960)flag('fallback cost',i,near.tris,far.tris)
  const hasArch=pads.some(p=>p.arcade)
  if(hasArch)fronts++
  const photo=i===4319||i===4320
  if(hasArch){
    const placed=furnish(w,street,kit)
    const seen=new Set()
    for(const {piece:p,x,z,y,turn} of placed){
      if(y!==0)continue
      const [edge,back,front]=p.clear
      const half=p.width*.5+edge,depth=(p.depth+front+back)*.5
      const X=x+[0,1,0,-1][turn]*(front-back)*.5
      const Z=z+[1,0,-1,0][turn]*(front-back)*.5
      const u=turn%2?depth:half,v=turn%2?half:depth
      for(const pad of pads)if(pad.arcade&&abs(pad.x-X)<pad.u+u+.019&&abs(pad.z-Z)<pad.v+v+.019)
        flag('blocked shop walk',i,p.id,pad.arcade,[X,Z,u,v])
      if(i===4319&&x>181&&z< -18&&z> -27)
        seen.add(p.id)
    }
    if(i===4319)for(const id of ['street-furniture-night-canteen','cafe life-foundry-pickle-press','daily-life-mill-cart'])
      if(!seen.has(id))flag('shop cluster lost',id,[...seen])
  }
  let high
  if(photo||(hasArch?fronts<=6:visited.has(i)&&i%31===0)){
    seatIndex=i;seats=furnish(w,street,kit)
    const order=structuredClone(['ice',u,v,masks[i],false,use-4,winterLots(reg,city,i,lots),seed])
    const heat=order[6][0].landings
    if(heat.filter(p=>p.crew||p.arcade).length!==pads.length)flag('worker order',i)
    high=geometry('paving ice '+i,g=>paving(g,...order))
    detail++
    if(photo){
      console.log('scene',i,JSON.stringify(pads))
      const bench=seats.filter(o=>o.y===0&&abs(o.x)>u-29&&abs(o.z)<56)
      console.log('seat clearance',i,JSON.stringify(bench.map(o=>[o.piece.id,...terse([o.x,o.z,o.piece.width,o.piece.depth]),o.turn])))
    }
  }
  function sample(x,z,label){
    const f=near.probe(x,z)
    if(!f?.warm||abs(f.height)>.0001)flag('cold fallback',i,label,terse([x,z]),f)
    if(high){
      const q=high.probe(x,z)
      if(!q?.warm||abs(q.height)>.0001)flag('cold inlay',i,label,terse([x,z]),q)
      hot++
    }
    tests++
  }
  for(const p of pads){
    const sx=Math.sign(p.x),sz=Math.sign(p.z)
    const [m,n]=p.arcade==='walk'?[3,91]:p.arcade?[23,5]:[7,39]
    for(let a=0;a<m;a++)for(let b=0;b<n;b++){
      const x=p.x+p.u*(2*(a+.27)/m-1),z=p.z+p.v*(2*(b+.64)/n-1)
      sample(x,z,p.arcade??'crew')
    }
    if(p.crew){
      aprons++
      for(const a of [-1.741,-1,0,1,1.74])sample(p.x+a,sz*16.037,'shutter')
    }
    if(!photo)continue
    if(p.crew){
      const clear=high.probe(p.x,sz*(16.524-1.119))
      if(clear?.stock!==79)flag('missing heating drain',i,clear)
      const control=high.probe(p.x-sx*3.21,sz*10.21)
      if(control?.warm)flag('over-clear outside approach',i,p.x,p.z)
    }
    if(p.arcade==='goods'||p.arcade==='sill'){
      const j=p.z>0?53229:53234,[x,z,a,d,,family,variant,turn]=address(city,j)
      const ct=turn===2?-1:1
      const shell=x+sx*(a-(family===54?.398:.6))
      const local=(e,k)=>[ct*(e-x),ct*(k-z)]
      for(const level of [1,2]){
        const k=family+'-'+level
        if(!lobbies[k])lobbies[k]=geometry(k,g=>addressModel(g,'ice',family,variant,level))
        const check=(d,expected)=>{
          const [X,Z]=local(shell-sx*d,p.z)
          const tile=lobbies[k].probe(X,Z)
          if(!tile?.warm||abs(tile.height-expected)>.0002)flag('threshold level',k,terse([X,Z]),tile,expected)
        }
        const market=family===54||p.z>-30
        const recess=market?3.154:3.787,depth=market?1.281:1.654
        for(const d of [.069,.322,.82,1.33,1.78]){
          const track=p.arcade==='sill'&&d>=recess-depth*1.073
          check(d,track?.085:.044)
        }
        if(p.arcade==='sill'){
          check(recess-depth*.956,.085)
          check(recess-depth*.51,.074)
          check(recess-depth*.155,.066)
          check(recess-depth*.29,level===2?.08:.074)
        }
      }
      sample(shell+.021*sx,p.z,'top of apron')
    }
    if(p.arcade==='walk')continue
    const pose=(a,b,d)=>[w[0]+a*c+d*s,w[4]+b,w[1]-a*s+d*c]
    if(p.crew){
      if(p.x>0)continue // Other end of the same ward, already probed.
      doors.push({name:'frost-crew-'+(p.z>0?'west':'east'),metric:true,wait:143,
        from:pose(p.x-sx*2.083,1.584,sz*8.4),at:pose(p.x,.85,sz*16.271),fov:.981})
    }else if(p.arcade==='goods'||(p.z<0&&!doors.some(d=>d.name==='frost-crew-arcade'))){
      doors.push({name:'frost-crew-'+(p.arcade==='goods'?'goods':'arcade'),metric:true,wait:167,
        from:pose(p.x+sx*2.137,1.68,p.z-sz*6.62),at:pose(p.x-sx*(p.u+1.46),1.06,p.z),fov:1.112})
    }
  }
}
writeFileSync('crewViews.json',JSON.stringify(doors,null,2))
for(const [tag,rows] of issues)console.log(tag,JSON.stringify(rows))
console.log('Service trace',JSON.stringify({portals,aprons,fronts,detail,calls,tris,hot,tests,doors:doors.map(v=>v.name)}))
assert.ok(portals===aprons&&portals>600&&fronts>0&&doors.length===4)
assert.equal(issues.size,0)
