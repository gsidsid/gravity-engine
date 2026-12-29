// Hosted Node 24. Pass the same seatplan/live.json as frostWalks.
// Test the final portFace channels, including split prototypes and the
// first-frame avenue while the worker is still preparing a real court.
import { readFileSync } from 'node:fs'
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
function check(label,q,x,z,ice,stock,height=.002){
  ++totals.checks
  if(!q||Math.abs(q.height)>height||ice&&!q.warm||stock&&q.stock!==stock)
    flag('surface '+label,terse([x,z]),q,stock)
}
function stone(q,theme,detail=false){
  ++totals.slabTags
  const rough=detail?.728:theme==='ice'?.793:theme==='badlands'?.778:.753
  if(!q||q.stock!==78||Math.abs(q.rough-rough)>1e-5)flag('slab tag',q,theme,rough)
}
function bridgeStock(theme){
  const ice=theme==='ice', sections=[]
  for(const lod of [0,1,2]){
    const build=g=>lod===0?viaductProxy(g,9.8,0,theme):viaductBody(g,9.8,0,theme,lod===2)
    const id=theme+' bridge lod '+lod
    const [full,a,b]=[0,1,-1].map(cut=>geometry(id+' split '+cut,build,ice,cut))
    if(!lod&&full.triangles>84)flag('excess fallback geometry',full.triangles)
    for(const s of sides)stone(full.probe(s*7.83,12.131),theme,lod===2)
    const nominal=200*(divider-promenade+(lod?rail:9.8-.68))
    if(Math.abs(full.floorArea-a.floorArea-b.floorArea)>.002||
       Math.abs(nominal-full.floorArea)>.002||Math.abs(a.floorArea-b.floorArea)>.002)
      flag('gusset area mismatch',id,full.floorArea,a.floorArea,b.floorArea,nominal)
    for(const s of sides)for(const x of [.131,2.35,3.221,5.834,6.027,7.319,7.83,8.51]){
      const lateral=s*x, seam=-50*lateral/9.8
      for(const z of [-49.973,-28.15,seam-.002,seam+.002,37.097,49.973]){
        const p=full.probe(lateral,z), q=(z<seam?a:b).probe(lateral,z)
        const expected=x===.131||x===5.834?77:x===2.35||x===3.221?76:x===7.319?79:0
        check('road bridge',p,lateral,z,ice,expected)
        check('split bridge',q,lateral,z,ice,expected)
        if(p&&q&&(p.stock!==q.stock||Math.abs(p.height-q.height)>.0001))flag('cut changed finish',id,lateral,z,p,q)
      }
    }
    if(lod){
      const seat=geometry(id+' expansion',g=>viaductBearing(g,9.8,0,theme,lod===2))
      for(const s of sides)for(const x of [2.35,5.834,7.319,7.832])
        for(const z of [.061,.131,.213])check('joint',seat.probe(s*x,z),s*x,z,ice,0,.037)
    }
    if(ice)for(const kind of [1,2]){
      const gal=geometry(id+' passage '+kind,g=>lod===0?viaductProxy(g,4.5,kind,theme):
        viaductBody(g,4.5,kind,theme,lod===2),true,1,4.5)
      check('covered walk',gal.probe(.062,-14.33),.062,-14.33,true)
    }
    sections.push(full)
  }
  console.log('stock',theme,sections.map(x=>x.triangles))
  return sections
}

// Unproject the bright strip between the two illuminated sections in
// Frost fleet-reefer.jpg (#237), using its recorded 1264 x 711 optics.
// This is an intersection with the actual affine plate, not the ground.
function photo(city,axes,stock){
  const eye=[-10495.796471857342,776.5416678,-1265.3840932726462]
  const at=[-10490.317345059077,773.38386,-1272.7516425559181]
  const f=355.5/Math.tan(.8515324895055802*.5)
  const unit=v=>{const m=Math.hypot(...v);return v.map(t=>t/m)}
  const d=unit(at.map((a,j)=>a-eye[j])),r=unit([-d[2],0,d[0]])
  const v=[-r[2]*d[1],r[2]*d[0]-r[0]*d[2],r[0]*d[1]]
  const candidates=[]
  const frames=new Float32Array(city.walks.length*16)
  for(const [i,row] of city.walks.entries()){
    if(row[7]!==0||Math.abs(row[1]-772)>8||Math.hypot(row[0]-eye[0],row[2]-eye[2])>300)continue
    const tail=fitSpan(row,i,axes,frames), a=frames.subarray(i*16,i*16+16)
    let samples=0,hits=[]
    for(const [x,y] of [[250,177],[283,179],[311,178],[327,181],[360,175],[228,183]]){
      const dir=d.map((k,j)=>k+r[j]*(x-632)/f+v[j]*(355.5-y)/f)
      for(const m of tail?[a,tail]:[a]){
        const X=eye[0]-m[12],Z=eye[2]-m[14],det=m[0]*m[10]-m[8]*m[2]
        const z=(x,z)=>(m[0]*z-m[2]*x)/det
        const t=(m[13]-eye[1]+z(X,Z)*m[9])/(dir[1]-z(dir[0],dir[2])*m[9])
        const q=X+t*dir[0],h=Z+t*dir[2]
        const u=(q*m[10]-h*m[8])/det,k=z(q,h)
        if(t<0||Math.abs(u)>divider||Math.abs(k)>50||tail&&(m===a?1:-1)*(u*50+k*9.8)>0)continue
        hits.push(terse([x,y,u,k,m[13]+k*m[9]]))
        samples++
        for(const mesh of stock)check('photo',mesh.probe(u,k),u,k,true,0,.049)
        break
      }
    }
    if(samples)candidates.push({i,row:terse(row),samples,hits})
  }
  candidates.sort((a,b)=>b.samples-a.samples)
  console.log('Frost 237 rays',JSON.stringify(candidates.slice(0,2)))
  if((candidates[0]?.samples??0)<4)flag('floating band not resolved to one actual bridge',candidates)
  else totals.frostPhoto+=candidates[0].samples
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
function run(file){
  const raw=JSON.parse(readFileSync(file,'utf8'))
  const base=raw.capital??raw.site?.capital??raw
  const city=streetPlan(base), theme=['alpine','badlands','ice'][city.gate[6]]
  if(!theme||process.env.THEMES&&!process.env.THEMES.split(',').includes(theme))return
  const ice=theme==='ice', axes=new Float32Array(4*city.walks.length)
  const masks=sills(city,axes)
  const actual=city.walks.filter(w=>!w[7])
  if(!actual.length||actual.some(row=>Math.abs(row[6]-9.8)>.001))flag('road profile changed',theme)
  const draw=preview(city,theme,masks)
  if(!profiles.has(theme))profiles.set(theme,bridgeStock(theme))
  const stock=profiles.get(theme)
  const live=ice&&!file.includes('alternate')&&city.wards.some(w=>Math.abs(w[4]-772)<.05&&Math.hypot(w[0]+10490,w[1]+1273)<350)
  if(live)photo(city,axes,stock)
  const selected=new Set(), drives=new Set(), slots=[]
  let farMax=0,standMax=0,closeMax=0,closeStands=0
  for(const [wi,w] of city.wards.entries()){
    const [,,u,v,,,,,,n,use]=w
    if(use<4||use>7||!n)continue
    const through=masks[wi]&10
    if(!through)continue
    if(live&&(wi===4319||wi===4320)) selected.add(wi)
    if(selected.size<3)selected.add(wi)
    if(ice&&drives.size<3){
      const lots=accessLots(base,w)
      for(const lot of lots)for(const p of lot.paths??[]){
        if(p.kind==='drive'&&!drives.has(p.source)){
          selected.add(wi)
          drives.add(p.source)
        }
      }
    }
    if(wi%113!==0&&!selected.has(wi))continue
    const low=draw(wi,1460)
    farMax=Math.max(farMax,low.tris);standMax=Math.max(standMax,low.calls)
    ++totals.stock
    const throughTest=(surface,high)=>{
      for(const d of sides){
        const end=(masks[wi]>>(d<0?2:0))&3
        if(end!==2)continue
        const x=(u-.063)*d
        for(const sign of sides){
          for(const [a,paint] of [[.132,77],[2.35,76],[4.22,76],[5.85,77],[7.316,79],[7.86,78]]){
            if(!high&&!ice&&a>way)continue
            const y=a*sign
            check(high?'mouth':'proxy',surface.probe(x,y),x,y,ice,paint)
          }
          for(const back of [1.99,6.71,13.4]){
            const a=(u-back)*d,b=sign*7.825
            const q=surface.probe(a,b)
            check('walking edge',q,a,b,ice)
            if(q?.stock===76)flag('traffic lanes in pedestrian space',wi,a,b)
          }
        }
      }
    }
    throughTest(low,false)
    if(!selected.has(wi))continue
    const lots=accessLots(base,w)
    const near=geometry('paving '+theme+' '+wi,g=>paving(g,theme,u,v,masks[wi],false,use-4,lots,w[11]))
    ++totals.real
    throughTest(near,true)
    if(v>57)for(const d of sides){
      stone(near.probe(d*1.24, d*38.071),theme)
      stone(low.probe(d*1.24, d*38.071),theme)
    }
    slots.push([wi,masks[wi],low.tris,low.calls,near.triangles])
    if(!ice)continue
    const proxy=draw(wi,15), cached=draw(wi,10)
    throughTest(proxy,false)
    closeMax=Math.max(closeMax,proxy.tris)
    closeStands=Math.max(closeStands,proxy.calls)
    if(proxy.tris!==cached.tris||proxy.calls!==cached.calls)flag('unstable preview',wi)
    if(proxy.tris-low.tris!==2*(proxy.calls-low.calls)||proxy.tris>960)
      flag('excess near vertex cost',wi,[low.tris,low.calls],[proxy.tris,proxy.calls])
    const {street,cross}=setback(lots)
    for(const sign of sides){
      for(let k=0;k<38;k++){
        const a=(across+1.467+(u-across-3.509)*(k+.49)/38)*sign
        for(const side of sides){
          if(street>9)for(const offset of [way+.062,way+.851,7.899,8.614,street-.29]){
            const b=offset*side
            check('curb low',low.probe(a,b),a,b,true)
            check('curb high',near.probe(a,b),a,b,true,0,.087)
          }
          const x=side*(cross-.43),z=sign*(11.671+(v-15.72)*k/38)
          check('return low',low.probe(x,z),x,z,true)
          check('return high',near.probe(x,z),x,z,true)
        }
      }
    }
    for(const h of lots)for(const path of h.paths??[]){
      if(path.kind!=='drive'){
        // The planner stops on the collector centre. The face to the
        // central promenade must also be clear, down both jamb lines.
        const [x,z]=path.steps.at(-1)
        const along=Math.abs(Math.abs(z)-way-path.half-.34)<.001
        for(const k of [.083,.391,.702,.965])for(const q of [-.43,0,.43]){
          const a=along?x+q:Math.sign(x)*(across+(Math.abs(x)-across)*k)
          const b=along?Math.sign(z)*(way+(Math.abs(z)-way)*k):z+q
          check('collector '+path.source,near.probe(a,b),a,b,true,0,along?.087:.002)
          if(Math.abs(a)<cross-.001||Math.abs(b)<street-.001)
            check('interim collector '+path.source,proxy.probe(a,b),a,b,true)
          ++totals.heatedDoors
        }
        continue
      }
      ++totals.drives
      const [[a,b],[x,z]]=path.steps
      for(let j=0;j<47;j++)for(const orth of [-.954,0,.954]){
        const f=(j+.47)/47
        const r=a+(x-a)*f+path.half*orth,t=b+(z-b)*f
        check('drive '+path.source,near.probe(r,t),r,t,true)
        if(Math.abs(t)<street-.001){
          check('interim drive '+path.source,proxy.probe(r,t),r,t,true)
          ++totals.exposedDrives
        }
      }
    }
  }
  console.log('streets',file,theme,{roads:actual.length,farMax,standMax,closeMax,closeStands,drives:[...drives],slots})
  ++totals.plans
}
const profiles=new Map()
for(const arg of process.argv.slice(2).filter(s=>s.endsWith('.json')))run(arg)
assert.ok(totals.plans&&totals.stock&&totals.real,'supply a city plan')
console.log('deice totals',totals,'flags',issues.size)
for(const [name,failures] of issues)console.log(name,JSON.stringify(failures))
if(issues.size)process.exitCode=1
