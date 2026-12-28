// CITY_ARCHIVE_ROOT=artifacts/port-packages node --test tests/sector-cover.test.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join } from 'node:path'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { WardEnvelope } from '../src/sandbox/view/wardEnvelope.ts'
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
const { bayCover } = await import('../src/sandbox/view/citySight.ts')
const { stands, apronDatum } = await import('../src/sandbox/berths/operations.ts')
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { districts } = await import('../src/sandbox/urban/horizon.ts')
const { address, building } = await import('../src/sandbox/urban/chart.ts')
const { plazaPlan } = await import('../src/sandbox/citykit/projectors/survey.ts')
const { retired } = await import('../src/sandbox/citykit/projectors/plan.ts')
const { sillSteps } = await import('../src/sandbox/urban/terraces.ts')
const { crossings } = await import('../src/sandbox/urban/viaducts/spans.ts')
const { section } = await import('../src/sandbox/urban/galleries/section.ts')
hooks.deregister()

function individual(covered, eye, w, height) {
  const [x,z,u,v,y,d] = w
  return covered(x-eye.x, z-eye.z, Math.sqrt(u*u+v*v), y-d, y+height)
}

test('projectors, emitters, deep foundations and open sky retain the individual walk', () => {
  const { x,z } = stands('ice').find(b => b.capital)
  const eye = { x, y:apronDatum+30, z }
  const covered = bayCover('ice', apronDatum, eye)
  const normal = [x+5700,z,120,100,apronDatum,40]
  const group = new WardEnvelope()
  assert(!group.hidden(eye, covered))
  group.add(normal,140,false)
  assert(group.hidden(eye, covered))
  group.add(normal,140,true)
  assert(!group.hidden(eye, covered))
  for (const [ward,height] of [[[x+610,z,30,10,apronDatum,20],80],
    [[...normal.slice(0,5),4500],140], [normal,4500]]) {
    const mixed = new WardEnvelope()
    mixed.add(normal,140,false)
    mixed.add(ward,height,false)
    assert(!individual(covered,eye,ward,height))
    assert(!mixed.hidden(eye,covered))
  }
})

test('a sector cut implies every individual cut, including near seams and the bay limits', () => {
  for (const theme of ['badlands','ice']) for (const b of stands(theme).filter(b => b.type === 'bay')) {
    let hidden=0,kept=0
    for (const k of [-1,0,1]) {
      const eye = { x:b.x+k*(b.capital ? b.capital.u-10 : 55), y:apronDatum+b.deck+19,
        z:b.z-k*(b.capital ? b.capital.v-10 : 55) }
      const covered = bayCover(theme,apronDatum,eye)
      assert(covered)
      for (let t=0;t<512;t++) {
        const x=eye.x+Math.sin(t)*((t*193)%29000), z=eye.z+Math.cos(t)*((t*193)%29000)
        const group=new WardEnvelope()
        let all=true
        for (let i=0;i<11;i++) {
          const w=[x+Math.sin(i*11)*745,z+Math.cos(i*7)*743,1+i*33,178-i*11,170+i*23,30+i*12]
          const height=(t*i*13)%620
          group.add(w,height,false)
          all=individual(covered,eye,w,height)&&all
        }
        if (!group.hidden(eye,covered)) { kept++; continue }
        assert(all)
        hidden++
      }
    }
    assert(hidden>0 && kept>0)
  }
})

// Replay the ward selection only. Keep the real bridge and gallery heights
// in the frustum bounds. No construction, upload or GPU time is modelled.
if (process.env.CITY_ARCHIVE_ROOT) for (const theme of ['badlands','ice']) {
  test(theme+' archived ward lists match during turns and zooms inside the bay', t => {
    const bytes = gunzipSync(readFileSync(join(process.env.CITY_ARCHIVE_ROOT,theme,'districts.bin')))
    const [version,,,,plan] = JSON.parse(bytes.toString('utf8',4,bytes.readUInt32LE(0)))
    assert.equal(version,1)
    const city=plan.capital, { wards,walks }=city
    const engine=new NullEngine({ renderWidth:1280,renderHeight:720 }), scene=new Scene(engine)
    t.after(() => { scene.dispose(); engine.dispose() })
    const root=new TransformNode('capital',scene)
    const camera=scene.activeCamera=new FreeCamera('approach',Vector3.Zero(),scene)
    camera.maxZ=52000
    const streets=new Streets(root,{ material:new StandardMaterial('port',scene) })
    const zones=districts(), plazas=plazaPlan(city), tallest=new Float32Array(wards.length)
    const row=[],lot=[]
    for (let i=0;i<wards.length;i++) {
      const w=wards[i],plaza=plazas.at.get(w)
      if (plaza) tallest[i]=plaza.y-w[4]
      for (let j=w[8];j<w[8]+w[9];j++) {
        if (plaza && retired(plaza,j)) continue
        const a=address(city,j,row)
        tallest[i]=Math.max(tallest[i],building(w,a,lot)[4]+a[4]-w[4])
      }
      const zone=zones.at(w[0],w[4],w[1],w[5],tallest[i])
      // Also support running the helper before applying the optional patch.
      zone.envelope ??= new WardEnvelope()
      zone.envelope.add(w,tallest[i],!!plaza)
      zone.streets.push(i)
    }
    const outward=new Float32Array(walks.length*4)
    finish(sillSteps(city,outward))
    const spans=crossings(streets,walks,theme)
    for (let i=0;i<walks.length;i++) {
      if (walks[i][7]===4) continue
      spans.plan(i,outward)
      const k=i*16,c=walks[i][7]===3 && Math.abs(walks[i][1]-walks[i][4])>280 ? 256 : 164
      zones.at(spans.full[k+12],spans.full[k+13],spans.full[k+14],c,c)
    }
    for (const [a,b] of city.galleries??[]) {
      const { x,z,level,bottom }=section(wards[a],wards[b])
      zones.at(x,level,z,level-bottom,0)
    }
    const bay=stands(theme).find(b=>b.capital)
    let visited=0,bypassed=0,checks=0,drawn=0,views=0
    for (const height of [bay.deck+19,45,135]) for (let i=0;i<16;i++) {
      const eye={ x:bay.x+7,y:apronDatum+height,z:bay.z-12 }
      const covered=bayCover(theme,apronDatum,eye)
      assert(covered)
      root.position.set(-eye.x,-eye.y,-eye.z)
      camera.rotation.set(-.04,i*Math.PI/8,0)
      camera.fov=[.38,.82,1.26][i%3]
      assert(streets.begin(eye,true))
      views++
      for (const zone of zones.visible(eye,streets)) {
        const eligible=zone.streets.length>1
        if (eligible) checks++
        const skip=eligible && zone.envelope.hidden(eye,covered)
        for (const j of zone.streets) {
          const w=wards[j], [x,z,u,v,y,d]=w, h=tallest[j]
          visited++
          const hidden=individual(covered,eye,w,h)
          if (skip) {
            assert(hidden && !plazas.at.has(w))
            bypassed++
          }
          if (!zone.whole && (x-eye.x)**2+(z-eye.z)**2>440**2 &&
              !streets.visible(x,y+(h-d)*.5,z,Math.sqrt(u*u+v*v+((h+d)*.5)**2))) continue
          if (!hidden) drawn++
        }
      }
    }
    assert(bypassed>checks && drawn>0)
    t.diagnostic(JSON.stringify({theme,views,visited,bypassed,checks,drawn}))
  })
}
