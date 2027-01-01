import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import corridors from './fixtures/port-contact.json' with { type:'json' }

// The worker runs the same cases in settlement/port_contact.rs. Here
// check them against the actual indexed static parts, including their
// detail versions, before any draw-time simplification.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return {...next(name,context),importAttributes:{type:'json'}}
      if (/^\.\.?\//.test(name) && !/\.(ts|js)$/.test(name))
        name += existsSync(new URL(name+'.ts',context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name,context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { pitch } = await import('../src/sandbox/port/fabrication.ts')
const { planPort } = await import('../src/sandbox/port/planning.ts')
const { planArctic } = await import('../src/sandbox/port/arcticPlanning.ts')
const { planTerminal } = await import('../src/sandbox/copper/planning.ts')
hooks.deregister()

// A beam can cross a whole flight corridor with all three vertices
// outside it. Clip its face against all six half-spaces of the box.
function intersects(pos, i, j, k, bounds) {
  for (let a=0;a<3;a++) {
    if (Math.min(pos[i+a],pos[j+a],pos[k+a])>bounds[a+3] ||
        Math.max(pos[i+a],pos[j+a],pos[k+a])<bounds[a]) return false
  }
  let face = [i,j,k].map(at=>[pos[at],pos[at+1],pos[at+2]])
  for (let p=0;p<6;p++) {
    const axis = p%3, sign = p<3 ? 1 : -1
    const side = point=>sign*(point[axis]-bounds[p])
    const clipped = []
    let last = face.at(-1), before = side(last)
    for (const point of face) {
      const after = side(point)
      if ((after<0)!==(before<0))
        clipped.push(last.map((value,a)=>value+(point[a]-value)*before/(before-after)))
      if (after>=0) clipped.push(point)
      last = point
      before = after
    }
    if (!clipped.length) return false
    face = clipped
  }
  return true
}

for (const [theme, cases] of corridors) test(theme+' port passages fit the authored geometry', ()=>{
  const {works,yard} = {alpine:planPort,ice:planArctic,badlands:planTerminal}[theme]()
  const boxes = cases.map(([name,[x,z],[dx,dz],[lo,hi],occupied])=>({
    name,occupied,bounds:[x-dx,lo,z-dz,x+dx,hi,z+dz],hits:new Set(),
  }))
  function check(name, {g:{pos,idx}}, poses) {
    const m = new Float32Array(16), points = new Float64Array(pos.length)
    for (const pose of poses) {
      pitch(pose,m,0)
      let left=Infinity, right=-Infinity, north=Infinity, south=-Infinity
      for (let i=0;i<pos.length;i+=3) {
        const x = points[i] = pos[i]*m[0]+pos[i+1]*m[4]+pos[i+2]*m[8]+m[12]
        points[i+1] = pos[i]*m[1]+pos[i+1]*m[5]+pos[i+2]*m[9]+m[13]
        const z = points[i+2] = pos[i]*m[2]+pos[i+1]*m[6]+pos[i+2]*m[10]+m[14]
        left=Math.min(left,x); right=Math.max(right,x)
        north=Math.min(north,z); south=Math.max(south,z)
      }
      for (const {bounds,hits} of boxes) {
        if (left>bounds[3] || right<bounds[0] || north>bounds[5] || south<bounds[2]) continue
        for (let i=0;i<idx.length;i+=3) {
          if (intersects(points,idx[i]*3,idx[i+1]*3,idx[i+2]*3,bounds)) {
            hits.add(name)
            break
          }
        }
      }
    }
  }
  check('apron',works,[[0,0,0]])
  for (const {name,g,poses,tracks,detail} of yard.parts()) {
    if (tracks) continue
    check(name,g,poses)
    if (detail) {
      const close = new Works()
      detail.create(close)
      check(name+' (near)',close,poses)
    }
  }
  const errors = boxes.filter(b=>!!b.hits.size!==b.occupied)
  assert.deepEqual(errors.map(b=>[b.name,[...b.hits]]),[])
})
