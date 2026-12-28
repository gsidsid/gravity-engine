import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { steel, project } from '../scripts/equivalence/ward-cover.mjs'
import { field } from '../src/sandbox/berths/reserve.ts'
import { fall } from '../src/sandbox/land/curve.ts'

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
const { caisson } = await import('../src/sandbox/berths/caisson.ts')
const { finishes } = await import('../src/sandbox/berths/markings.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { streetMotion } = await import('../src/sandbox/view/citySight.ts')
hooks.deregister()

test('only the actual continuous steel backing boxes can be occluders', () => {
  assert.deepEqual(steel('alpine'), [])
  for (const theme of ['ice','badlands']) {
    const boxes = []
    caisson({
      order(name, draw, ...poses) {
        if (name !== 'engine halls' && name !== 'end bearings') return
        const works = new Works()
        const box = works.box.bind(works)
        works.box = (color,[x,y,z],[w,h,d],cut) => {
          if (!cut && h>=90 && Math.max(w,d)>=120) {
            for (const [px,py,pz,yaw] of poses) {
              const sign = yaw === 2 ? -1 : 1
              boxes.push([px+sign*x,180+py+y,pz+sign*z,w,h,d])
            }
          }
          box(color,[x,y,z],[w,h,d],cut)
        }
        draw(works)
      },
      detail() {},
    }, '', field(theme).capital, finishes[theme])
    assert.equal(boxes.length, 4)
    for (const panel of steel(theme)) {
      assert(boxes.some(box => box.every((v,k)=>v===panel[k])))
    }
  }
})

test('no joining adjacent panels, hiding light sources, near clipping, orbital or glass rejection', () => {
  const eye = [0,300,0], wall = [0,300,200,400,400,6]
  const house = [[-50,180,2800],[50,600,3200]]
  const hidden = project(eye,wall)
  assert(hidden(house))
  assert(!hidden([[-50,240,401],[50,300,619]]))
  assert(!hidden([[-50,180,190],[50,600,3200]]))
  assert(!hidden([[-50,180,2800],[50,3900,3200]]))
  assert(!project(eye,wall,{opaque:false}))
  assert(!project(eye,wall,{cameraOffset:6001}))
  assert(!project(eye,wall,{near:100}))
  for (const sign of [-1,1]) {
    const gap = [sign*100.05,300,200,199.9,400,6]
    assert(!project(eye,gap)(house))
  }
})

test('every rejected box crosses one real face for the whole motion interval', () => {
  assert.equal(streetMotion, 6)
  for (const theme of ['ice','badlands']) for (const panel of steel(theme)) {
    const dry = field(theme).capital
    const axis = panel[3]<panel[5] ? 0 : 2, edge = 2-axis
    const sign = Math.sign(panel[axis]-(axis===0 ? dry.x : dry.z))
    const plane = panel[axis]+sign*panel[axis+3]/2
    const eye = [panel[0],248,panel[2]]
    eye[axis] += sign*510
    const hidden = project(eye,panel)
    let misses=0,hits=0
    for (let i=0;i<48;i++) {
      const x = eye[0]+Math.cos(i*Math.PI/24)*6300
      const z = eye[2]+Math.sin(i*Math.PI/24)*6300
      const target = [[x-211,-250,z-211],[x+211,720,z+211]]
      if (!hidden(target)) { misses++; continue }
      hits++
      for (let j=0;j<8;j++) for (let k=0;k<8;k++) {
        const from = eye.map((v,c) => v+((j>>c)&1 ? streetMotion : -streetMotion))
        const to = eye.map((_,c) => target[(k>>c)&1][c])
        const t = (plane-from[axis])/(to[axis]-from[axis])
        assert(t>0 && t<1)
        const across = from[edge]+t*(to[edge]-from[edge])
        const h = from[1]+t*(to[1]-from[1])
        assert(Math.abs(across-panel[edge]) < panel[edge+3]/2)
        for (const offset of [0,6000]) {
          const worst = fall(offset+Math.hypot(510,panel[edge+3]/2))
          assert(h>panel[1]-panel[4]/2 && h<panel[1]+panel[4]/2-worst)
        }
      }
    }
    assert(hits>1 && misses>1)
  }
})
