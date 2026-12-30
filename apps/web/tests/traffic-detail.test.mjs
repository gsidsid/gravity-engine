import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { finish } from '../src/sandbox/view/slices.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { silhouette } = await import('../src/sandbox/urban/fleet/silhouette.ts')
const { carriageways } = await import('../src/sandbox/urban/carriageways.ts')
const { roadDetail, useSilhouette } = await import('../src/sandbox/urban/fleet/roadDetail.ts')
const { trackFlight } = await import('../src/sandbox/renderer/motionDetail.ts')
const { look, seen, adopt } = await import('../src/sandbox/view/detail.ts')
const { coachSlot, coachworks, chassis } = await import('../src/sandbox/citykit/mobility/workshop/identity.ts')
const { registerDye } = await import('../src/sandbox/citykit/mobility/workshop/dyes.ts')
const { fleet, spec } = await import('../src/sandbox/urban/fleet.ts')
const { axles, lamps } = await import('../src/sandbox/urban/fleet/schedule.ts')
const { campFleet } = await import('../src/sandbox/urban/fleet/bodyworkCamp.ts')
const { campAxles, campLamps } = await import('../src/sandbox/urban/fleet/bodyworkCampFrame.ts')
const { coupeLamps } = await import('../src/sandbox/citykit/mobility/workshop/coupePlan.ts')
hooks.deregister()

test('a distant profile preserves the emitter stations, wheel axes and catalogue paint after upload', () => {
  for (const theme of ['alpine','badlands','ice']) for (let i=0;i<spec.length+coachworks.length+2;i++) {
    const camp=i>=spec.length+coachworks.length, id=camp ? i-coachworks.length : i
    const body=new Works()
    silhouette(body,theme,id,camp)
    if (!camp) registerDye(body,id)
    const {panel,data}=finish(prepareWorks(body))
    const drawing=camp ? campLamps[id-6] : id===17 ? coupeLamps : lamps[chassis(id)]
    const stations=camp ? campAxles[id-6] : axles[chassis(id)]
    const emitters=[0,0,0], rotors=new Set()
    let frontPane=0,sidePanes=0
    for (let j=1;j<data.uv.length;j+=2) {
      const tag=data.uv[j], z=data.position[(j-1)/2*3+2]
      if (tag< -23.5 && tag> -43) rotors.add((-32-tag).toFixed(3))
      else if (tag===-10||tag===-11) {
        const slot=(Math.abs(data.uv[j-1])-.25)*32
        assert.equal(Math.floor(slot),camp ? id : chassis(id))
        if (data.uv[j-1]<0) sidePanes++
        else if (z>0) frontPane++
      } else if (tag===-14||tag===-15) {
        assert.ok(Math.abs(z-drawing[2])<1e-4)
        emitters[0]++
      } else if (tag===-16||tag===-17) {
        assert.ok(Math.abs(z-drawing[3])<1e-4)
        emitters[1]++
      } else if (tag===-22||tag===-23) emitters[2]++
    }
    assert.deepEqual(rotors,new Set(stations.map(z=>z.toFixed(3))))
    assert.deepEqual(emitters,[8,8,16])
    assert.equal(sidePanes,8)
    assert.equal(frontPane,4)
    if (id===0||id===4||id>=10)
      assert.ok(panel.some((v,j)=>j%4===0 && v===(id<10 ? id+220 : id)),theme+' slot '+id)
    assert.ok(data.indices.length/3<=340)
  }
})

test('braking prepares finer vehicles without promoting them before the speed band changes', () => {
  const scene={}, original=seen()
  try {
    look(.8,720)
    const normal=roadDetail(scene)
    trackFlight(scene,0,[550,0,0])
    const fast=roadDetail(scene)
    assert.ok(fast.shown<normal.shown)
    assert.ok(!useSilhouette(227**2,0,fast.far))
    assert.ok(useSilhouette(257**2,0,fast.far))
    assert.ok(!useSilhouette(257**2,0,normal.far))
    assert.ok(!useSilhouette(257**2,7,fast.far,true))
    trackFlight(scene,.25,[300,0,0])
    const easing=roadDetail(scene)
    assert.equal(easing.shown,fast.shown)
    assert.equal(easing.warm,normal.shown)
    look(.22,720)
    const zoom=roadDetail(scene)
    assert.equal(zoom.shown,1)
    assert.ok(!useSilhouette(480**2,0,zoom.far))
  } finally {
    adopt(original)
  }
})

test('a single car survives speed, zoom and near inspection exchanges without a missing or duplicate instance', () => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('test',scene)
  const material = new StandardMaterial('test',scene)
  const original = seen()
  try {
    look(.8,720)
    const roads=finish(carriageways(root,{wards:[],walks:[]},'badlands',{material},{visible:()=>true},[]))
    const eye={x:0,y:0,z:0}, n=29
    const slot=coachSlot(0,n,true)
    const p={x:0,y:0,z:0,dx:0,dz:1,wheel:6,yaw:.3,bend:.02,signal:1,brake:.6,grade:.03}
    const car={p,id:0,number:n,range:280**2}
    let t=0
    function frame() {
      roads.update(t+=.05,eye,[car])
      const active=scene.meshes.filter(m=>m.name.startsWith('Urban • traffic ')&&m.isVisible)
      assert.equal(active.length,1)
      const [draw]=active
      assert.equal(draw.thinInstanceCount,1)
      assert.ok(draw.name.startsWith('Urban • traffic '+slot+'/'))
      return draw.name.split('/').at(-1).split(' ')[0]
    }
    assert.equal(frame(),'0')
    trackFlight(scene,t,[500,0,0])
    assert.equal(frame(),'profile')
    look(.23,720)
    assert.equal(frame(),'0')
    look(.8,720)
    car.range=11**2
    let lod=frame()
    assert.notEqual(lod,'profile')
    for (let i=0;i<100&&lod!=='2';i++) lod=frame()
    assert.equal(lod,'2')
    // A full street cannot push people out of the distant or parked
    // rosters when their own slots shift to a lower drawing at speed.
    const moving=Array.from({length:282},(_,i)=>({...car,range:(i<5 ? 42 : i<40 ? 176 : 217)**2}))
    const parked=Array.from({length:27},(_,i)=>({
      x:10,y:0,z:2,c:1,s:0,number:i,id:slot,range:(i<2 ? 28 : i<9 ? 80 : 115)**2,
    }))
    for (const speed of [500,0]) {
      trackFlight(scene,t,[speed,0,0])
      roads.update(t+=.05,eye,moving,parked)
      const active=scene.meshes.filter(m=>m.name.startsWith('Urban • traffic ')&&m.isVisible)
      assert.equal(active.reduce((n,m)=>n+m.thinInstanceCount,0),moving.length+parked.length)
      assert.equal(active.reduce((n,m)=>n+m.metadata.parked,0),parked.length)
    }
    roads.dispose()
    assert.ok(!scene.meshes.some(m=>m.name.startsWith('Urban • traffic ')))
  } finally {
    adopt(original)
    scene.dispose()
    engine.dispose()
  }
})

// Orthographic masks in vehicle metres at 14 texels/m, intentionally
// oversampling the 8–14 pixel exchange. Both passes share one origin.
function mask(body, yaw, pitch) {
  const { pos:p, idx } = body.g
  const image = new Uint8Array(128*128)
  const screen = new Float32Array(p.length/3*2)
  for (let i=0, j=0; i<p.length; i+=3) {
    const x=p[i]*Math.cos(yaw)+p[i+2]*Math.sin(yaw)
    const z=p[i+2]*Math.cos(yaw)-p[i]*Math.sin(yaw)
    const y=p[i+1]*Math.cos(pitch)+z*Math.sin(pitch)
    screen[j++]=64+x*14
    screen[j++]=64-y*14
  }
  for (let i=0;i<idx.length;i+=3) {
    const a=2*idx[i], b=2*idx[i+1], c=2*idx[i+2]
    const ax=screen[a], ay=screen[a+1], bx=screen[b], by=screen[b+1], cx=screen[c], cy=screen[c+1]
    const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
    if (Math.abs(det)<1e-9) continue
    const left=Math.ceil(Math.min(ax,bx,cx)), right=Math.floor(Math.max(ax,bx,cx))
    const top=Math.ceil(Math.min(ay,by,cy)), bottom=Math.floor(Math.max(ay,by,cy))
    for (let y=top;y<=bottom;y++) for (let x=left;x<=right;x++) {
      if (image[y*128+x]) continue
      const v=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det
      const w=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/det
      if (v>=0&&w>=0&&v+w<=1) image[y*128+x]=1
    }
  }
  return image
}

test('projected profiles cover the same road silhouette across the fleet', () => {
  const views = [[0,0],[Math.PI/2,0],[.3,.35],[1,.4],[0,Math.PI/2],[0,.8],[.9,.9],[0,-.2],[Math.PI,.1]]
  const municipal = spec.length+coachworks.length
  for (let i=0;i<municipal+2;i++) {
    const old = new Works(), next = new Works()
    if (i<municipal) fleet(old,'badlands',i,0)
    else campFleet(old,'badlands',i-municipal,0)
    silhouette(next,'badlands',i<municipal ? i : i-municipal+6,i>=municipal)
    assert.ok(next.g.idx.length*10 < old.g.idx.length)
    let mean=0
    for (const [yaw,pitch] of views) {
      const a=mask(old,yaw,pitch), b=mask(next,yaw,pitch)
      let both=0,total=0
      for (let k=0;k<a.length;k++) {
        if (a[k]&&b[k]) both++
        if (a[k]||b[k]) total++
      }
      const overlap=both/total
      assert.ok(overlap>.80,[i,yaw,pitch,overlap].join(' '))
      mean+=overlap/views.length
    }
    assert.ok(mean>.85,[i,mean].join(' '))
  }
})
