// node --test apps/web/tests/headhouses.test.mjs
// Check the same prototypes and trajectories that the desktop adapter uses.
// No window, GPU, packaged maps or live world required.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json')) {
      const data = JSON.parse(readFileSync(new URL(url), 'utf8'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(data) }
    }
    return next(url, context)
  },
})
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { install, headhouses } = await import('../src/sandbox/headhouses/index.ts')
const { survey, place } = await import('../src/sandbox/headhouses/plan.ts')
const { field } = await import('../src/sandbox/berths/reserve.ts')
const { pavement, serviceLanes } = await import('../src/sandbox/berths/connections.ts')
const { roadside } = await import('../src/sandbox/headhouses/roadside.ts')
const { pierGates } = await import('../src/sandbox/headhouses/access.ts')
const { entrances } = await import('../src/sandbox/districts/entrances.ts')
const { routes } = await import('../src/sandbox/districts/routes.ts')
const { initSync, landscape, site_plan } = await import('../src/pkg/gravity.js')
const { unpack } = await import('../src/sandbox/simulation/survey.ts')
const { decodeSite } = await import('../src/sandbox/simulation/sites.ts')
const { worldFor } = await import('../src/sandbox/simulation/worlds.ts')
const { elevation,soundingAt } = await import('../src/sandbox/simulation/relief.ts')
const {skybridge,skyport,skybridgeBounds,skyportBounds,chart}=await import('../src/sandbox/headhouses/urban.ts')
const { courtyard }=await import('../src/sandbox/districts/courtyard.ts')
const { county, courts, doors, terminal } = await import('../src/sandbox/districts/guides.ts')
const { destinations }=await import('../src/sandbox/headhouses/termini.ts')
const {overlook}=await import('../src/sandbox/headhouses/overlook.ts')
hooks.deregister()
initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})

const ports = [
  ['alpine','spaceport',27],
  ['ice','snowport',27],
  ['badlands','dustport',28],
]

function vertexBounds(model,pose) {
  const {pos,idx,norm}=model.g
  assert.equal(pos.length,norm.length)
  assert.ok(pos.length>0 && pos.length%3===0 && idx.length%3===0)
  const [x,y,z,turn=0,scaleX=1,scaleY=1,scaleZ=1]=pose
  assert.deepEqual([scaleX,scaleY,scaleZ],[1,1,1])
  const a=turn*Math.PI/2, c=Math.cos(a), s=Math.sin(a)
  let west=Infinity, east=-Infinity, north=Infinity, south=-Infinity, top=-Infinity
  for(let i=0;i<pos.length;i+=3){
    const u=x+c*pos[i]+s*pos[i+2]
    const v=z-s*pos[i]+c*pos[i+2]
    west=Math.min(west,u)
    east=Math.max(east,u)
    north=Math.min(north,v)
    south=Math.max(south,v)
    top=Math.max(top,y+pos[i+1])
  }
  assert.ok(Number.isFinite(west+east+north+south+top))
  assert.ok(norm.every(Number.isFinite))
  assert.ok(idx.every(i=>Number.isInteger(i)&&i>=0&&i<pos.length/3))
  return {west,east,north,south,top}
}

for(const [theme,mission,count] of ports){
  test(theme+' • both levels fit the flight envelope and meet the approach at true scale',()=>{
    const piers=survey(theme), gates=pierGates(theme)
    const chart=field(theme)
    assert.equal(piers.length,count)
    const central=decodeSite(site_plan(JSON.stringify(worldFor({mission})))).central
    for(const p of piers){
      const [x,z,u,v,h]=chart.piers[p.index]
      assert.ok(central.some(([a,b,w,d,y])=>a===x&&b===z&&w===u&&d===v&&h===y))
      const gate=gates[p.index]
      const {dx,dz}=gate
      assert.equal(Math.abs(dx)+Math.abs(dz),1)
      assert.deepEqual(gate,{x:x+u*dx,z:z+v*dz,dx,dz})
      assert.deepEqual(place(p,0,0,p.front-31).slice(0,3),[gate.x,0,gate.z])
      const yard=new Yard(new Works())
      install(yard,p)
      const heights=[-Infinity,-Infinity], tris=[0,0]
      let approach
      for(const {name,g,poses,detail} of yard.parts()){
        if(/^Headhouse • (terminal|freight|shelter)$/.test(name))approach={g,poses,detail}
        for(const level of [0,1]){
          const model=level && detail?new Works():g
          if(level)detail?.create(model)
          for(const pose of poses){
            const {west,east,north,south,top}=vertexBounds(model,pose)
            const excess=Math.max(x-u-west,east-x-u,z-v-north,south-z-v,top-h)
            assert.ok(excess<.001,theme+' pier '+p.index+' '+name+' overrun '+excess)
            heights[level]=Math.max(heights[level],top)
            tris[level]+=model.g.idx.length/3
          }
        }
      }
      for(const top of heights)assert.ok(Math.abs(top-h)<1e-5)
      assert.ok(tris[1]>tris[0] && tris[1]<155000)
      assert.ok(approach?.detail)
      for(const close of [false,true]){
        const model=close?new Works():approach.g
        if(close)approach.detail.create(model)
        const {pos}=model.g
        const seam=[]
        for(let i=0;i<pos.length;i+=3)if(Math.abs(pos[i+2]+31)<1e-7 && Math.abs(pos[i+1]-.08)<1e-7)seam.push(pos[i])
        for(const edge of [-7.5,-5.8,5.8,7.5])assert.ok(seam.some(v=>Math.abs(v-edge)<.001))
      }
    }
  })

  test(theme+' • piers, receiving docks and both sides of every fork reach a hub',()=>{
    const {lanes,gates}=pavement({theme})
    const {terraces,carrier,bays}=field(theme)
    const points=gates.map(({x,z})=>[x,z])
    for(const [x,z,,v] of terraces)points.push([x,z+v])
    if(carrier)points.push([carrier[0]+(theme==='ice'?1:-1)*carrier[2],carrier[1]])
    for(const [i,[x,z]] of bays.entries()){
      points.push(theme==='badlands'?[x,z-103]:i===0?[x-22.57,z+103]:[x+108,z])
    }
    const terminals=new Set(points.map(p=>p.join()))
    const links=new Map()
    const add=(a,b)=>{
      const key=a.join()
      let next=links.get(key)
      if(!next)links.set(key,next=new Set())
      assert.ok(!next.has(b.join()),'Duplicate roadway at '+key)
      next.add(b.join())
    }
    for(const {path} of lanes)for(let i=1;i<path.length;i++){
      const a=path[i-1], b=path[i]
      assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>.01)
      add(a,b)
      add(b,a)
    }
    const visited=new Set(entrances(theme).map(([x,z])=>[x,z].join()))
    for(const hub of visited)for(const other of links.get(hub)??[])visited.add(other)
    for(const terminal of terminals)assert.ok(visited.has(terminal),'Isolated station '+terminal)
    for(const [id,edges] of links){
      assert.ok(visited.has(id),'Unserved spur '+id)
      if(edges.size===1)assert.ok(terminals.has(id)||entrances(theme).some(([x,z])=>id===[x,z].join()),'Dead end '+id)
    }
    for(const {x,z,dx,dz} of gates){
      const to=links.get([x,z].join())
      assert.equal(to.size,1)
      const [u,v]=[...to][0].split(',').map(Number)
      assert.equal((u-x)*dz-(v-z)*dx,0)
      assert.ok((u-x)*dx+(v-z)*dz>6.1)
    }
  })

  test(theme+' • both margins follow the collision grade and clear flight areas',()=>{
    const world=worldFor({mission})
    const recipe=JSON.stringify(world)
    const site=decodeSite(site_plan(recipe))
    const {districts,roads}=site
    const terrain=unpack(landscape(recipe,false,0,0))
    const sound={base:terrain,site,port:true}
    const data={theme,seed:world.seed,port:true,districts,roads,axis:terrain.east,vertices:terrain.vertices}
    assert.deepEqual(serviceLanes({...data,port:false}),[])
    assert.deepEqual(serviceLanes({...data,districts:undefined}),[])
    const map=routes(data)
    const survey=field(theme)
    const {piers,terraces,pads,carrier,capital,bays}=survey
    const lots=[...piers,...terraces,...pads.map(([x,z])=>[x,z,80,80]),...bays.map(([x,z])=>[x,z,108,103])]
    if(carrier)lots.push([...carrier.slice(0,3),carrier[2]])
    if(capital)lots.push([capital.x,capital.z,capital.wing,capital.end])
    const lines=serviceLanes(data)
    assert.ok(lines.length>count)
    for(const {a,b,half,endHalf,service} of lines){
      const u=b[0]-a[0],v=b[1]-a[1],length=Math.hypot(u,v)
      assert.ok(Number.isInteger(service)&&service>=1 && service<=48)
      const n=Math.ceil(length/3)
      for(let i=0;i<=n;i++){
        const t=i/n,x=a[0]+u*t,z=a[1]+v*t
        const width=half+(endHalf-half)*t
        assert.ok(map.roadClearance(x,z)<=-width+.001)
        for(const off of [0,-width-1.7,width+1.7]){
          const east=x-off*v/length,south=z+off*u/length
          // Deck heights are authoritative inside the running lanes.
          // The overview interpolates relief over tens of metres.
          const h=elevation(terrain,east,south)
          if(off===0)assert.ok(Math.abs(map.deck(east,south)-180)<.015)
          assert.ok(Math.abs(h-180)<.08,theme+' grade '+h+' at '+[east,south])
          if(off!==0)assert.ok(Math.abs(h-elevation(terrain,x,z))<Math.abs(off)*.04)
          for(const [cx,cz,w,d] of lots)if(Math.abs(cx-east)<w-.001&&Math.abs(cz-south)<d-.001)
            assert.fail(theme+' lane '+[east,south]+' intrudes into '+[cx,cz])
        }
      }
    }
    const {pixels}=map.packing()
    const packed=new Set()
    for(let i=0;i<256*256;i++){
      const next=pixels[4*i],count=pixels[4*i+1]
      for(let j=0;j<count;j++){
        const k=4*(next+2*j)
        if(pixels[k+7]!==0)packed.add(pixels[k+7])
      }
    }
    assert.deepEqual(new Set([...packed].filter(n=>n>0)),new Set(lines.map(s=>s.service)))
    assert.equal(lines.filter(s=>Math.floor((s.service-1)/4)%4===2||s.service>32).length,bays.length+terraces.length)
    assert.equal(lines.filter(s=>Math.floor((s.service-1)/4)%4===3).length,Number(!!carrier))
    for(const code of packed)if(code<0){
      const ends=-16-code
      assert.ok(Object.values(courts).includes(code) || ends>0&&ends<16&&code===terminal(ends&3,ends>>2),theme+' code '+code)
    }
    // Every pier gate that a lane starts at has the marks of a gate.
    const at=new Set(pierGates(theme).map(({x,z})=>[x,z].join()))
    const marked=lines.filter(s=>(s.service-1&12)===doors.gate)
    assert.equal(marked.length,piers.length)
    assert.ok(marked.every(s=>at.has(s.a.join())))
    assert.ok(lines.some(s=>s.service-1&county))
    const paint=destinations(data,map.sections)
    assert.equal(paint.length,map.sections.length)
    assert.ok(paint.some(s=>s.service < -16))
    for(const [i,line] of paint.entries()){
      const source=map.sections[i]
      assert.ok(line.a===source.a&&line.b===source.b&&line.deck===source.deck)
      assert.equal(source.service,undefined)
      if(line.service)assert.ok(packed.has(line.service))
    }
    for(const d of districts)if(d.openGround&&!d.outpost){
      const {paths,door,arrivals}=courtyard(d)
      assert.equal(arrivals.length,d.blocks.length)
      for(const {block,kind,court,sill,half} of arrivals){
        const [x,z,w,h]=block
        const side=door.get(block)
        const inward=[Math.sin(side),Math.cos(side)]
        const [a,b]=court
        const [u,v]=sill
        const span=Math.hypot(u-a,v-b)
        assert.ok((u-a)*inward[0]+(v-b)*inward[1]>0)
        assert.ok(Math.abs((u-a)*inward[1]-(v-b)*inward[0])<.001)
        if(kind==='converter'){
          const axis=Math.abs(inward[0])>.5
          assert.ok(Math.abs((axis?Math.abs(x-w+8.1-u)-7.34:Math.abs(z-v)-6.05))<.001)
        }else{
          assert.ok(Math.abs(Math.max(Math.abs(x-u)-w,Math.abs(z-v)-h))<.001)
          assert.ok(Math.abs(span-half-.65)<.001)
        }
        const lead=paths.find(p=>p.b===sill)
        assert.equal(lead?.service,kind==='converter'?-5:kind==='porch'?-4:-3)
        assert.ok(packed.has(lead.service))
      }
      for(const {a,b,half,service} of paths){
        const len=Math.hypot(b[0]-a[0],b[1]-a[1])
        const n=Math.ceil(len/2.5)
        for(let i=0;i<=n;i++){
          const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n
          const h=soundingAt(sound,x,z)
          if(d.hub&&d.pad)assert.ok(Math.hypot(x-d.hub[0],z-d.hub[1])>d.pad+half-.001)
          for(const sign of [-1,1]){
            const u=x+(b[1]-a[1])*half*sign/len,v=z-(b[0]-a[0])*half*sign/len
            assert.ok(Math.abs(u-d.x)<=d.halfX+.001&&Math.abs(v-d.z)<=d.halfZ+.001)
            assert.ok(Math.abs(soundingAt(sound,u,v)-h)<half*.14+.001)
            if(service===-5)continue
            for(const [cx,cz,w,depth] of d.blocks)
              if(Math.abs(cx-u)<w-.001&&Math.abs(cz-v)<depth-.001)
                assert.fail(theme+' curb '+[u,v]+' inside '+[cx,cz,w,depth])
          }
        }
      }
    }
  })

  test(theme+' • detail streams in at the gate, shares prototypes and releases all geometry',()=>{
    const engine=new NullEngine()
    const scene=new Scene(engine)
    scene.useRightHandedSystem=true
    const root=new TransformNode('piers',scene)
    const eye=new FreeCamera('observer',new Vector3(0,2900,0),scene)
    const yard=new Yard(new Works())
    headhouses(yard,theme)
    roadside(yard,pavement({theme}))
    try{
      const orders=[...yard.parts()]
      assert.ok(orders.length<=count+18)
      const cost=orders.reduce((sum,{g,poses})=>sum+g.g.idx.length*poses.length/3,0)
      assert.ok(cost<160000,'Approach triangles '+cost)
      assert.ok(orders.some(({poses})=>poses.length>=count/2))
      const standing=raiseAtOnce(yard,root,{material:null,apron:null,street:null})
      eye.setTarget(Vector3.Zero())
      eye.getViewMatrix(true)
      standing.update(0)
      const coarse=scene.meshes.length
      const {x,z,dx,dz}=pierGates(theme)[0]
      eye.position.set(x+dx*4,1.74,z+dz*4)
      eye.setTarget(new Vector3(x,2,z))
      eye.getViewMatrix(true)
      standing.update(11)
      assert.ok(scene.meshes.length>coarse)
      const close=scene.meshes.filter(mesh=>mesh.name.includes(' • close')&&mesh.thinInstanceCount>0)
      assert.ok(close.length>=3)
      const active=close.reduce((n,m)=>n+m.getTotalIndices()*m.thinInstanceCount/3,0)
      assert.ok(active<320000,'Active close triangles '+active)
    }finally{
      root.dispose()
      assert.equal(scene.meshes.length,0)
      scene.dispose()
      engine.dispose()
    }
  })
}

function transformed(px,py,pz,[x,y,z,turn=0,sx=1,sy=1,sz=1,,grade=0]){
 const angle=turn*Math.PI*.5,c=Math.cos(angle),s=Math.sin(angle)
 const r=1/Math.hypot(1,grade)
 const v=(pz*sz-py*sy*grade)*r
 return [x+c*px*sx+s*v,y+(py*sy+pz*sz*grade)*r,z-s*px*sx+c*v]
}
function inside([x,y,z],boxes){
 return boxes.some(([u,v,w,d,floor,roof,c,s])=>
   y>=floor-.00001&&y<=roof+.00001&&
   Math.abs((x-u)*c-(z-v)*s)<=w+.00001&&Math.abs((x-u)*s+(z-v)*c)<=d+.00001)
}
function inspected(yard,count,check){
 const parts=[...yard.parts()]
 let cost=0
 for(const {name,g,poses,detail} of parts){
   assert.ok(!detail)
   const {pos,idx}=g.g
   cost+=idx.length/3*poses.length/count
   for(const pose of poses)for(let i=0;i<pos.length;i+=3){
      const p=transformed(pos[i],pos[i+1],pos[i+2],pose)
      if(!check(p,name))assert.fail(name+' outside '+JSON.stringify(p)+' at '+JSON.stringify(pose))
   }
 }
 return {draws:parts.length,cost}
}

for(const [theme] of ports){
 test(theme+' civic skybridge has fixed-width transit and support members at both slope limits',()=>{
   for(const close of [false,true]){
     const yard=new Yard()
     const boxes=[]
     for(const [i,length] of [chart.bridge.minimum,88,chart.bridge.maximum].entries()){
       const a=i*1.374-.553
       const p=[i*328,-4,38],q=[p[0]+Math.sin(a)*length,p[1]+(i-1)*.05*length,p[2]+Math.cos(a)*length]
       const info=skybridge(yard,p,q,theme,close)
       assert.deepEqual(info,skybridgeBounds(p,q,theme))
       assert.ok(info.half<=5)
       boxes.push(...info.boxes)
     }
     const {draws,cost}=inspected(yard,3,p=>inside(p,boxes))
     assert.equal(draws,4)
     assert.ok(cost<(close?33000:2600),String(cost))
   }
 })
 test(theme+' civic skyport leaves a complete flush surface and a clear 72 m landing zone',()=>{
   for(const close of [false,true]){
     const yard=new Yard()
     const p=[-36,202,343,.374,theme]
     const result=skyport(yard,...p,close,784659)
     const {boxes,deck,base,y,radius}=result
     assert.deepEqual(boxes,skyportBounds(...p).boxes)
     const {cost}=inspected(yard,1,([x,h,z])=>{
       if(h>y+.00001)return Math.hypot(x-p[0],z-p[2])>=radius&&inside([x,h,z],boxes)
       return h>=base-.00001&&deck.every(([u,v],i)=>{
         const [a,b]=deck[(i+1)%deck.length]
         return (a-u)*(z-v)-(b-v)*(x-u)>-.0001
       })
     })
     assert.ok(cost<(close?130000:6500),String(cost))
     const area=deck.reduce((sum,[x,z],i)=>{
       const [u,v]=deck[(i+1)%deck.length]
       return sum+(x*v-z*u)*.5
     },0)
     let coverage=0
     for(const {name,g} of yard.parts())if(name.includes('deck')||name.includes('number')){
       const {pos,idx}=g.g
       for(let n=0;n<idx.length;n+=3){
         const i=idx[n]*3,j=idx[n+1]*3,k=idx[n+2]*3
         if(pos[i+1]===0&&pos[j+1]===0&&pos[k+1]===0)
           coverage+=Math.abs((pos[i]-pos[k])*(pos[j+2]-pos[k+2])-(pos[j]-pos[k])*(pos[i+2]-pos[k+2]))*.5
       }
     }
     assert.ok(Math.abs(coverage-area)<.002,'Deck area mismatch '+coverage+' / '+area)
   }
 })
}

test('civic transport refuses bad plans before registering any geometry',()=>{
 const g=new Yard()
 for(const end of [[0,0,31.9],[0,0,125.1],[0,2,32],[NaN,0,100]])
   assert.throws(()=>skybridge(g,[0,0,0],end,'ice',true))
 assert.throws(()=>skyport(g,3,4,5,1,'alpine',false,-1))
 assert.equal([...g.parts()].length,0)
 skyport(g,0,0,0,0,'alpine',false,210)
 skyport(g,212,0,0,1,'alpine',false,3)
 assert.deepEqual([...g.parts()].map(({poses})=>poses.length).sort(),[1,1,2,2,2])
})

test('lift freight lanes meet full-width receiving doors within the outer wall at both detail levels',()=>{
 for(const theme of ['ice','badlands']){
   const yard=new Yard(new Works())
   const road=pavement({theme})
   roadside(yard,road)
   const {bays}=field(theme)
   let served=0
   for(const {name,g,poses,detail} of yard.parts()){
     if(!/(equipment transfer|lift receiving)$/.test(name))continue
     assert.ok(detail)
     const close=new Works()
     detail.create(close)
     for(const pose of poses){
       const [x,,z,turn]=pose
       const east=turn===1
       const front=east?2.031:.883
       const [u,,v]=transformed(0,0,front,pose)
       const lane=road.lanes.find(({path:[a]})=>Math.hypot(a[0]-u,a[1]-v)<.001)
       assert.ok(lane,'No lane at '+[x,z])
       assert.equal(lane.half,5.8)
       const [a,b]=lane.path
       assert.ok(Math.abs((b[0]-a[0])*(v-z)-(b[1]-a[1])*(u-x))<.001)
       for(const model of [g,close]){
         const {west,east,north,south,top}=vertexBounds(model,pose)
         assert.ok(bays.some(([x,z])=>west>=x-108-.001&&east<=x+108.001&&north>=z-103-.001&&south<=z+103.001))
         assert.ok(top<9)
         const {pos}=model.g
         const edges=[]
         for(let i=0;i<pos.length;i+=3)if(Math.abs(pos[i+2]-front)<.001)edges.push(pos[i])
         for(const s of [-1,1])assert.ok(edges.some(x=>Math.abs(x-5.8*s)<.001))
       }
       served++
     }
   }
   assert.equal(served,bays.length)
 }
})

for(const [theme] of ports){
 test(theme+' cliff overlook fits both its headroom profile and variable rock depth',()=>{
  const yard=new Yard(new Works())
  const depths=[2.1,14,91]
  const grades=[0,.034,-.069]
  for(const [i,d] of depths.entries()){
    const contact=overlook(yard,170*i,302,-78,0,theme,d,300.25,grades[i])
    assert.deepEqual(contact.edge,[170*i,300.25,-51])
    assert.equal(contact.base,302-d)
  }
  const parts=[...yard.parts()]
  assert.equal(parts.filter(b=>b.name.includes('threshold')).length,3)
  assert.equal(parts.length,14)
  for(const near of [false,true]){
    let cost=0
    const samples=new Map()
    for(const {name,g,poses,detail} of parts){
      const model=near&&detail?new Works():g
      if(near)detail?.create(model)
      const {pos,idx,norm}=model.g
      assert.ok(norm.every(Number.isFinite))
      cost+=poses.length*idx.length/(3*depths.length)
      for(const pose of poses){
        const i=Math.round(pose[0]/170)
        for(let p=0;p<pos.length;p+=3){
          const [east,h,south]=transformed(pos[p],pos[p+1],pos[p+2],pose)
          const x=east-170*i,y=h-302,z=south+78
          const weather=Math.abs(x)<=9.001&&z>=4.999&&z<=13.001
          const stair=z>22.001
          // The tapered shoulder is graded with the street. Its dark
          // return sits below that surface and can extend beyond the
          // veranda foundation. Keep the exposed step in its own bound.
          const approach=name.includes('threshold')||name.includes('stair')
          const fit=y>=(approach?-3.551:-depths[i]-.001)&&y<=(weather?5.501:1.321)&&
            z>=-22.001&&z<=27.001&&Math.abs(x)<=(stair?3.751:16.001)
          if(!fit)assert.fail(name+' beyond survey '+[x,y,z]+' depth '+depths[i])
          if(z>26.999&&norm[p+1]>.7){
            assert.ok(Math.abs(y+1.75-grades[i]*x)<.0001)
            samples.set(i,(samples.get(i)??0)+1)
          }
        }
      }
    }
    assert.equal(samples.size,depths.length)
    assert.ok(cost<(near?91000:7000),String(cost)+' triangles')
  }
 })
}
